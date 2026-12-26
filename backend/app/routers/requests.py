import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..models import ServiceRequest, Status
from ..schemas import RequestIn, RequestOut
from ..security import CurrentUser, Db
from ..services import build_request

router = APIRouter(prefix="/api/requests", tags=["requests"])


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
