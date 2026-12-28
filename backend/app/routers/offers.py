from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select

from ..config import get_settings
from ..models import Coupon, User, now
from ..offers import CouponError, accept_referral, can_enter_code, find_coupon, times_used
from ..schemas import CouponCheck, CouponCheckIn, MyCoupon, MyReferral, ReferralIn
from ..security import CurrentUser, Db

router = APIRouter(prefix="/api", tags=["offers"])


@router.post("/coupons/check")
def check_coupon(body: CouponCheckIn, user: CurrentUser, db: Db) -> CouponCheck:
    """Only a preview. The coupon is checked again, and taken, when the booking is made."""
    try:
        return find_coupon(db, body.code, body.kind, user)
    except CouponError as e:
        raise HTTPException(409, str(e)) from None


@router.get("/me/coupons")
def my_coupons(user: CurrentUser, db: Db) -> list[MyCoupon]:
    out = []
    for c in db.scalars(select(Coupon).where(Coupon.user_id == user.id, Coupon.active)
                        .order_by(Coupon.created_at.desc()).limit(100)):
        item = MyCoupon.model_validate(c)
        if times_used(db, c) >= c.per_user_limit:
            item.state = "USED"
        elif c.ends_at and c.ends_at < now():
            item.state = "EXPIRED"
        out.append(item)
    return out


@router.get("/me/referral")
def my_referral(user: CurrentUser, db: Db) -> MyReferral:
    s = get_settings()
    joined, rewarded = db.execute(select(func.count(), func.count(User.referral_rewarded_at))
                                  .where(User.referred_by == user.id)).one()
    return MyReferral(code=user.referral_code, bonus_referrer=s.referral_bonus_referrer,
                      bonus_friend=s.referral_bonus_friend, joined=joined, rewarded=rewarded,
                      can_enter_code=can_enter_code(db, user))


@router.post("/me/referral")
def enter_referral_code(body: ReferralIn, user: CurrentUser, db: Db) -> CouponCheck:
    coupon = accept_referral(db, user.id, body.code)
    db.commit()
    return coupon
