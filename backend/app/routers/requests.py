import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..models import ServiceRequest, Status
from ..schemas import RequestIn, RequestOut
from ..security import CurrentUser, Db
from ..offers import CouponError, use_coupon
from ..services import add_notification, build_request, push_after_commit

router = APIRouter(prefix="/api/requests", tags=["requests"])
NOT_APPLIED = "Coupon not applied"


@router.get("")
def my_requests(user: CurrentUser, db: Db) -> list[RequestOut]:
    return db.scalars(select(ServiceRequest).where(ServiceRequest.user_id == user.id)
                      .order_by(ServiceRequest.created_at.desc()).limit(200)).all()


@router.post("", status_code=201)
def create_request(body: RequestIn, user: CurrentUser, db: Db) -> RequestOut:
    def existing() -> ServiceRequest | None:
        return body.client_id and db.scalar(select(ServiceRequest).where(
            ServiceRequest.client_id == body.client_id, ServiceRequest.user_id == user.id))

    if found := existing():
        return found
    user_id = user.id
    try:
        req = build_request(db, body, user)
    except LookupError as e:
        raise HTTPException(404, str(e)) from None
    refused = ""
    if body.coupon_code:
        try:
            use_coupon(db, req, body.coupon_code, user)
        except CouponError as e:
            # It may have waited offline while the coupon ran out. Care matters more: book it anyway and say why.
            refused = f"{body.coupon_code} was not applied to {req.title} ({req.code}). {e}"
            add_notification(db, user_id, NOT_APPLIED, refused)
    db.add(req)
    # First booking fills in an empty profile.
    user.name = user.name or body.patient_name
    user.phone = user.phone or body.phone
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        found = body.client_id and db.scalar(select(ServiceRequest).where(
            ServiceRequest.client_id == body.client_id, ServiceRequest.user_id == user_id))
        if found:
            return found
        raise HTTPException(409, "Could not save this request. Please try again.") from None
    if refused:
        push_after_commit(db, user_id, NOT_APPLIED, refused)
    return req


@router.post("/{request_id}/cancel")
def cancel_request(request_id: uuid.UUID, user: CurrentUser, db: Db) -> RequestOut:
    req = db.scalar(select(ServiceRequest).where(ServiceRequest.id == request_id, ServiceRequest.user_id == user.id)
                    .with_for_update())
    if not req:
        raise HTTPException(404, "Booking not found")
    if req.status not in (Status.PENDING, Status.CONFIRMED):
        raise HTTPException(409, "This booking can no longer be cancelled in the app. Please call us.")
    req.status = Status.CANCELLED
    db.commit()
    return req
