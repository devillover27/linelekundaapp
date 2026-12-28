"""Coupons and referral bonuses. There is no billing here: staff take the discount off the bill at the clinic."""
import uuid
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .models import Coupon, DiscountType, Kind, Role, ServiceRequest, Status, User, now, random_code
from .services import add_notification

COUPON_KINDS = [Kind.DOCTOR.value, Kind.PACKAGE.value, Kind.PHYSIO.value, Kind.LAB.value]


class CouponError(Exception):
    """The message is shown to the patient."""


def times_used(db: Session, coupon: Coupon, user: User | None = None) -> int:
    # Cancelled bookings do not count, so cancelling frees the coupon again.
    stmt = select(func.count()).select_from(ServiceRequest).where(
        ServiceRequest.coupon_id == coupon.id, ServiceRequest.status != Status.CANCELLED)
    return db.scalar(stmt.where(ServiceRequest.user_id == user.id) if user else stmt)


def find_coupon(db: Session, code: str, kind: Kind, user: User, lock: bool = False) -> Coupon:
    stmt = select(Coupon).where(Coupon.code == code)
    # Locked while booking, so two bookings at once cannot both take the last use.
    coupon = db.scalar(stmt.with_for_update() if lock else stmt)
    if not coupon or not coupon.active or coupon.user_id not in (None, user.id):
        raise CouponError("This coupon code is not valid.")
    if coupon.starts_at and coupon.starts_at > now():
        raise CouponError("This coupon cannot be used yet.")
    if coupon.ends_at and coupon.ends_at < now():
        raise CouponError("This coupon has expired.")
    if kind.value not in coupon.kinds:
        raise CouponError("This coupon is not for this service.")
    if times_used(db, coupon, user) >= coupon.per_user_limit:
        raise CouponError("You have already used this coupon.")
    if coupon.max_uses is not None and times_used(db, coupon) >= coupon.max_uses:
        raise CouponError("This coupon has been fully used.")
    return coupon


def use_coupon(db: Session, req: ServiceRequest, code: str, user: User) -> None:
    coupon = find_coupon(db, code, req.kind, user, lock=True)
    req.coupon_id, req.coupon_code, req.discount = coupon.id, coupon.code, coupon.discount


def give_bonus(db: Session, user_id: uuid.UUID, rupees: int, prefix: str, description: str) -> Coupon:
    coupon = Coupon(code=f"{prefix}-{random_code()}", description=description, discount_type=DiscountType.FLAT,
                    value=rupees, kinds=COUPON_KINDS, max_uses=1, per_user_limit=1, user_id=user_id,
                    ends_at=now() + timedelta(days=get_settings().referral_coupon_days))
    db.add(coupon)
    return coupon


def has_completed_visit(db: Session, user: User) -> bool:
    return db.scalar(select(ServiceRequest.id).where(
        ServiceRequest.user_id == user.id, ServiceRequest.status == Status.COMPLETED,
        ServiceRequest.kind != Kind.AMBULANCE).limit(1)) is not None


def can_enter_code(db: Session, user: User) -> bool:
    joined_recently = now() - user.created_at <= timedelta(days=get_settings().referral_window_days)
    return (user.role == Role.PATIENT and not user.referred_by and joined_recently
            and not has_completed_visit(db, user))


def lock_user(db: Session, user_id: uuid.UUID) -> User | None:
    return db.scalar(select(User).where(User.id == user_id).with_for_update()
                     .execution_options(populate_existing=True))


def accept_referral(db: Session, user_id: uuid.UUID, code: str) -> Coupon:
    user = lock_user(db, user_id)
    if not can_enter_code(db, user):
        raise HTTPException(409, "A friend's code can only be entered once, soon after joining and before your "
                                 "first completed booking.")
    referrer = db.scalar(select(User).where(User.referral_code == code, User.role == Role.PATIENT))
    if not referrer:
        raise HTTPException(404, "This referral code is not valid.")
    if referrer.id == user.id:
        raise HTTPException(409, "You cannot use your own code.")
    if referrer.referred_by == user.id:
        raise HTTPException(409, "This friend joined with your code, so you cannot use theirs.")
    user.referred_by = referrer.id
    return give_bonus(db, user.id, get_settings().referral_bonus_friend, "WELCOME", "Welcome bonus from your friend")


def reward_referrer(db: Session, req: ServiceRequest) -> tuple[uuid.UUID, str, str] | None:
    """On a friend's first completed visit. Returns the push message to send once this is saved."""
    if not req.user_id or req.kind == Kind.AMBULANCE:
        return None
    friend = lock_user(db, req.user_id)
    if not friend or not friend.referred_by or friend.referral_rewarded_at:
        return None
    friend.referral_rewarded_at = now()
    coupon = give_bonus(db, friend.referred_by, get_settings().referral_bonus_referrer, "THANKS",
                        "Thank you for inviting a friend")
    message = (friend.referred_by, "You earned a bonus",
               f"Thank you for inviting a friend. Use {coupon.code} for {coupon.discount} on your next booking.")
    add_notification(db, *message)
    return message
