import logging
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import jobs
from .models import AuditLog, HealthPackage, Kind, Notification, PushToken, ServiceRequest, User, now
from .schemas import RequestIn

log = logging.getLogger("uvicorn.error")


def new_code(kind: Kind) -> str:
    prefix = "LL-AMB" if kind == Kind.AMBULANCE else "LL-BKG"
    return f"{prefix}-{now():%y%m%d}{secrets.randbelow(10**7):07d}"


def build_request(db: Session, data: RequestIn, user: User | None) -> ServiceRequest:
    title = {
        Kind.DOCTOR: "Doctor Consultation",
        Kind.AMBULANCE: f"Emergency Ambulance ({data.emergency_type or 'General'})",
        Kind.PHYSIO: "Home Physiotherapy Session",
        Kind.LAB: "Home Lab Sample Pickup",
    }.get(data.kind)
    if data.kind == Kind.PACKAGE:
        package = db.get(HealthPackage, data.package_id)
        if not package or not package.active:
            raise LookupError("This health package is no longer available")
        title = package.title
    else:
        data = data.model_copy(update={"package_id": None})
    return ServiceRequest(**data.model_dump(), title=title, code=new_code(data.kind),
                          user_id=user.id if user else None)


def audit(db: Session, actor: User, action: str, target: str) -> None:
    db.add(AuditLog(actor_id=actor.id, action=action, target=target))


def add_notification(db: Session, req: ServiceRequest, title: str, body: str) -> None:
    if req.user_id:
        db.add(Notification(user_id=req.user_id, title=title, body=body))


def push_after_commit(db: Session, req: ServiceRequest, title: str, body: str) -> None:
    """Best effort: a push problem must never undo or fail a confirmed booking."""
    if not req.user_id:
        return
    try:
        tokens = list(db.scalars(select(PushToken.token).where(PushToken.user_id == req.user_id)))
        if tokens:
            jobs.send_push.delay(tokens, title, body)
    except Exception:
        log.exception("Push notification failed for %s", req.code)
