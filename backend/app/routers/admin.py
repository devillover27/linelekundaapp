import uuid
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import AwareDatetime
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from ..models import Ambulance, Coupon, Doctor, HealthPackage, Kind, Role, ServiceRequest, Status, User, now
from ..schemas import (
    AmbulanceIn, AmbulanceOut, AssignIn, CouponIn, CouponOut, DispatchIn, DoctorIn, DoctorOut, PackageIn, PackageOut,
    ReferralOut, RequestIn, RequestOut, RequestPage, Stats, StatusIn, UserOut,
)
from ..offers import reward_referrer
from ..security import CurrentAdmin, Db, current_admin
from ..services import add_notification, audit, build_request, push_after_commit

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(current_admin)])
OPEN = (Status.PENDING, Status.CONFIRMED, Status.DISPATCHED)
IST = ZoneInfo("Asia/Kolkata")


def like(q: str) -> str:
    return "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


def locked(db: Session, request_id: uuid.UUID) -> ServiceRequest:
    req = db.scalar(select(ServiceRequest).where(ServiceRequest.id == request_id).with_for_update())
    if not req:
        raise HTTPException(404, "Request not found")
    return req


def save(db: Session, req: ServiceRequest, conflict: str, title: str, body: str) -> ServiceRequest:
    add_notification(db, req.user_id, title, body)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, conflict) from None
    push_after_commit(db, req.user_id, title, body)
    return req


@router.get("/stats")
def stats(db: Db) -> Stats:
    rows = db.execute(select(ServiceRequest.kind, ServiceRequest.status, func.count())
                      .where(ServiceRequest.status.in_(OPEN))
                      .group_by(ServiceRequest.kind, ServiceRequest.status)).all()

    def total(*kinds: Kind, status: Status | None = None) -> int:
        return sum(n for k, s, n in rows if k in kinds and (status is None or s == status))

    return Stats(active_ambulance=total(Kind.AMBULANCE), doctor_requests=total(Kind.DOCTOR),
                 doctor_unassigned=total(Kind.DOCTOR, status=Status.PENDING),
                 checkup_packages=total(Kind.PACKAGE), home_physio_labs=total(Kind.PHYSIO, Kind.LAB))


@router.get("/requests")
def list_requests(db: Db, kind: Annotated[list[Kind] | None, Query()] = None, open_only: bool = True, q: str = "",
                  limit: Annotated[int, Query(ge=1, le=100)] = 50,
                  offset: Annotated[int, Query(ge=0)] = 0) -> RequestPage:
    where = []
    if kind:
        where.append(ServiceRequest.kind.in_(kind))
    if open_only:
        where.append(ServiceRequest.status.in_(OPEN))
    if q.strip():
        p = like(q.strip())
        where.append(or_(ServiceRequest.code.ilike(p), ServiceRequest.patient_name.ilike(p),
                         ServiceRequest.phone.ilike(p)))
    # Waiting emergencies first, then everything else that waits, newest first.
    urgent = (ServiceRequest.kind == Kind.AMBULANCE) & (ServiceRequest.status == Status.PENDING)
    items = db.scalars(select(ServiceRequest).where(*where)
                       .order_by(urgent.desc(), (ServiceRequest.status == Status.PENDING).desc(),
                                 ServiceRequest.created_at.desc()).limit(limit).offset(offset)).all()
    return RequestPage(items=items, total=db.scalar(select(func.count()).select_from(ServiceRequest).where(*where)))


@router.post("/requests", status_code=201)
def new_patient_entry(body: RequestIn, admin: CurrentAdmin, db: Db) -> RequestOut:
    """Walk-in or phone-in patient, entered by the front desk."""
    try:
        req = build_request(db, body.model_copy(update={"client_id": None}), None)
    except LookupError as e:
        raise HTTPException(404, str(e)) from None
    db.add(req)
    audit(db, admin, "request.create", req.code)
    db.commit()
    return req


@router.get("/requests/{request_id}")
def get_request(request_id: uuid.UUID, db: Db) -> RequestOut:
    req = db.get(ServiceRequest, request_id)
    if not req:
        raise HTTPException(404, "Request not found")
    return req


@router.post("/requests/{request_id}/assign")
def assign(request_id: uuid.UUID, body: AssignIn, admin: CurrentAdmin, db: Db) -> RequestOut:
    req = locked(db, request_id)
    if req.kind == Kind.AMBULANCE:
        raise HTTPException(409, "Use dispatch for ambulance requests")
    if req.status not in (Status.PENDING, Status.CONFIRMED):
        raise HTTPException(409, f"This request is already {req.status.value.lower()}")
    if body.scheduled_at < now():
        raise HTTPException(422, "Choose a time in the future")
    if req.kind == Kind.DOCTOR:
        doctor = body.doctor_id and db.get(Doctor, body.doctor_id)
        if not doctor or not doctor.active:
            raise HTTPException(422, "Choose an available doctor")
        req.doctor_id, req.assignee = doctor.id, doctor.name
    else:
        if not body.assignee:
            raise HTTPException(422, "Enter who will handle this visit")
        req.assignee = body.assignee
    req.scheduled_at, req.status = body.scheduled_at, Status.CONFIRMED
    audit(db, admin, "request.assign", req.code)
    when = f"{body.scheduled_at.astimezone(IST):%d %b %Y, %I:%M %p}"
    return save(db, req, "That doctor is already booked at this time", "Booking confirmed",
                f"{req.title} with {req.assignee} on {when}.")


@router.post("/requests/{request_id}/dispatch")
def dispatch(request_id: uuid.UUID, body: DispatchIn, admin: CurrentAdmin, db: Db) -> RequestOut:
    req = locked(db, request_id)
    if req.kind != Kind.AMBULANCE:
        raise HTTPException(409, "Only ambulance requests can be dispatched")
    if req.status != Status.PENDING:
        raise HTTPException(409, f"This request is already {req.status.value.lower()}")
    unit = db.get(Ambulance, body.ambulance_id)
    if not unit or not unit.active:
        raise HTTPException(422, "Choose an available ambulance unit")
    req.ambulance_id, req.assignee, req.instructions = unit.id, unit.name, body.instructions
    req.status = Status.DISPATCHED
    audit(db, admin, "request.dispatch", req.code)
    return save(db, req, "That unit was just sent to another patient. Choose another.", "Ambulance on the way",
                f"{unit.name} has been dispatched. Estimated arrival: {unit.eta_minutes} minutes.")


@router.post("/requests/{request_id}/status")
def set_status(request_id: uuid.UUID, body: StatusIn, admin: CurrentAdmin, db: Db) -> RequestOut:
    req = locked(db, request_id)
    if req.status not in OPEN:
        raise HTTPException(409, f"This request is already {req.status.value.lower()}")
    if body.status == "COMPLETED" and req.status == Status.PENDING:
        raise HTTPException(409, "Assign this request before completing it")
    req.status = Status(body.status)
    audit(db, admin, f"request.{body.status.lower()}", req.code)
    bonus = reward_referrer(db, req) if req.status == Status.COMPLETED else None
    word = body.status.lower()
    save(db, req, "Could not update this request", f"Booking {word}", f"{req.title} ({req.code}) was {word}.")
    if bonus:
        push_after_commit(db, *bonus)
    return req


@router.get("/doctors")
def doctors(db: Db, at: AwareDatetime | None = None, request_id: uuid.UUID | None = None) -> list[DoctorOut]:
    busy: set[uuid.UUID] = set()
    if at:
        busy = set(db.scalars(select(ServiceRequest.doctor_id).where(
            ServiceRequest.status == Status.CONFIRMED, ServiceRequest.scheduled_at == at,
            ServiceRequest.doctor_id.is_not(None), ServiceRequest.id != (request_id or uuid.UUID(int=0)))))
    out = [DoctorOut.model_validate(d) for d in db.scalars(select(Doctor).order_by(Doctor.name))]
    for d in out:
        d.available = d.active and d.id not in busy
    return out


@router.get("/ambulances")
def ambulances(db: Db) -> list[AmbulanceOut]:
    busy = set(db.scalars(select(ServiceRequest.ambulance_id).where(ServiceRequest.status == Status.DISPATCHED)))
    out = [AmbulanceOut.model_validate(a) for a in db.scalars(select(Ambulance).order_by(Ambulance.eta_minutes))]
    for a in out:
        a.available = a.active and a.id not in busy
    return out


@router.get("/patients")
def patients(db: Db, q: str = "", limit: Annotated[int, Query(ge=1, le=200)] = 100) -> list[UserOut]:
    stmt = select(User).where(User.role == Role.PATIENT).order_by(User.created_at.desc()).limit(limit)
    if q.strip():
        p = like(q.strip())
        stmt = stmt.where(or_(User.name.ilike(p), User.phone.ilike(p), User.email.ilike(p)))
    return db.scalars(stmt).all()


@router.get("/packages")
def all_packages(db: Db) -> list[PackageOut]:
    return db.scalars(select(HealthPackage).order_by(HealthPackage.title)).all()


def upsert(db: Session, model, row_id: uuid.UUID | None, body, admin: User):
    row = db.get(model, row_id) if row_id else model()
    if not row:
        raise HTTPException(404, "Not found")
    for k, v in body.model_dump().items():
        setattr(row, k, v)
    db.add(row)
    db.flush()
    audit(db, admin, f"{model.__tablename__}.save", str(row.id))
    db.commit()
    return row


@router.post("/packages", status_code=201)
def add_package(body: PackageIn, admin: CurrentAdmin, db: Db) -> PackageOut:
    return upsert(db, HealthPackage, None, body, admin)


@router.put("/packages/{row_id}")
def edit_package(row_id: uuid.UUID, body: PackageIn, admin: CurrentAdmin, db: Db) -> PackageOut:
    return upsert(db, HealthPackage, row_id, body, admin)


@router.get("/coupons")
def coupons(db: Db) -> list[CouponOut]:
    """Coupons made in the dashboard. Personal referral bonuses are left out."""
    used = dict(db.execute(select(ServiceRequest.coupon_id, func.count()).where(
        ServiceRequest.coupon_id.is_not(None), ServiceRequest.status != Status.CANCELLED)
        .group_by(ServiceRequest.coupon_id)).all())
    out = [CouponOut.model_validate(c) for c in
           db.scalars(select(Coupon).where(Coupon.user_id.is_(None)).order_by(Coupon.created_at.desc()))]
    for c in out:
        c.used = used.get(c.id, 0)
    return out


def save_coupon(db: Session, row_id: uuid.UUID | None, body: CouponIn, admin: User) -> Coupon:
    try:
        return upsert(db, Coupon, row_id, body, admin)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Another coupon already uses this code") from None


@router.post("/coupons", status_code=201)
def add_coupon(body: CouponIn, admin: CurrentAdmin, db: Db) -> CouponOut:
    return save_coupon(db, None, body, admin)


@router.put("/coupons/{row_id}")
def edit_coupon(row_id: uuid.UUID, body: CouponIn, admin: CurrentAdmin, db: Db) -> CouponOut:
    row = db.get(Coupon, row_id)
    if row and row.user_id:
        raise HTTPException(409, "A referral bonus cannot be edited")
    return save_coupon(db, row_id, body, admin)


@router.get("/referrals")
def referrals(db: Db, limit: Annotated[int, Query(ge=1, le=200)] = 100) -> list[ReferralOut]:
    friend, referrer = aliased(User), aliased(User)
    rows = db.execute(select(friend, referrer).join(referrer, friend.referred_by == referrer.id)
                      .order_by(friend.created_at.desc()).limit(limit))
    return [ReferralOut(id=f.id, friend_name=f.name, friend_phone=f.phone, referrer_name=r.name,
                        referrer_phone=r.phone, joined_at=f.created_at, rewarded_at=f.referral_rewarded_at)
            for f, r in rows]


@router.post("/doctors", status_code=201)
def add_doctor(body: DoctorIn, admin: CurrentAdmin, db: Db) -> DoctorOut:
    return upsert(db, Doctor, None, body, admin)


@router.put("/doctors/{row_id}")
def edit_doctor(row_id: uuid.UUID, body: DoctorIn, admin: CurrentAdmin, db: Db) -> DoctorOut:
    return upsert(db, Doctor, row_id, body, admin)


@router.post("/ambulances", status_code=201)
def add_ambulance(body: AmbulanceIn, admin: CurrentAdmin, db: Db) -> AmbulanceOut:
    return upsert(db, Ambulance, None, body, admin)


@router.put("/ambulances/{row_id}")
def edit_ambulance(row_id: uuid.UUID, body: AmbulanceIn, admin: CurrentAdmin, db: Db) -> AmbulanceOut:
    return upsert(db, Ambulance, row_id, body, admin)
