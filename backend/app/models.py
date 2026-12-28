import enum
import secrets
import uuid
from datetime import UTC, datetime

from sqlalchemy import ARRAY, DateTime, Enum, Float, ForeignKey, Index, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(UTC)


def pk() -> Mapped[uuid.UUID]:
    return mapped_column(primary_key=True, default=uuid.uuid4)


def str_enum(e: type[enum.Enum]) -> Enum:
    return Enum(e, native_enum=False, length=20)


TS = DateTime(timezone=True)
CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # without 0, O, 1, I and L, which look alike


def random_code() -> str:
    return "".join(secrets.choice(CODE_LETTERS) for _ in range(8))


class Role(str, enum.Enum):
    PATIENT = "PATIENT"
    ADMIN = "ADMIN"


class Kind(str, enum.Enum):
    DOCTOR = "DOCTOR"
    AMBULANCE = "AMBULANCE"
    PACKAGE = "PACKAGE"
    PHYSIO = "PHYSIO"
    LAB = "LAB"


class Status(str, enum.Enum):
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    DISPATCHED = "DISPATCHED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class DiscountType(str, enum.Enum):
    PERCENT = "PERCENT"
    FLAT = "FLAT"


class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = pk()
    # Patients are known by their Firebase phone sign-in, admins by their verified email.
    firebase_uid: Mapped[str | None] = mapped_column(String(128), unique=True)
    email: Mapped[str | None] = mapped_column(String(254), unique=True)
    role: Mapped[Role] = mapped_column(str_enum(Role), default=Role.PATIENT)
    name: Mapped[str] = mapped_column(String(120), default="")
    phone: Mapped[str] = mapped_column(String(20), default="")
    blood_group: Mapped[str] = mapped_column(String(20), default="")
    age: Mapped[int | None]
    gender: Mapped[str] = mapped_column(String(20), default="")
    address: Mapped[str] = mapped_column(Text, default="")
    emergency_name: Mapped[str] = mapped_column(String(120), default="")
    emergency_phone: Mapped[str] = mapped_column(String(20), default="")
    # The database default gives codes to patients who joined before this existed.
    referral_code: Mapped[str] = mapped_column(
        String(12), unique=True, default=random_code,
        server_default=text("upper(substr(md5(random()::text), 1, 10))"))
    referred_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    referral_rewarded_at: Mapped[datetime | None] = mapped_column(TS)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id: Mapped[uuid.UUID] = pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(TS)
    revoked_at: Mapped[datetime | None] = mapped_column(TS)


class PushToken(Base):
    __tablename__ = "push_tokens"
    token: Mapped[str] = mapped_column(String(200), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)


class Doctor(Base):
    __tablename__ = "doctors"
    id: Mapped[uuid.UUID] = pk()
    name: Mapped[str] = mapped_column(String(120))
    specialty: Mapped[str] = mapped_column(String(120))
    room: Mapped[str] = mapped_column(String(40), default="")
    active: Mapped[bool] = mapped_column(default=True)


class Ambulance(Base):
    __tablename__ = "ambulances"
    id: Mapped[uuid.UUID] = pk()
    name: Mapped[str] = mapped_column(String(120))
    driver: Mapped[str] = mapped_column(String(120), default="")
    paramedic: Mapped[str] = mapped_column(String(120), default="")
    eta_minutes: Mapped[int] = mapped_column(default=15)
    active: Mapped[bool] = mapped_column(default=True)


class HealthPackage(Base):
    __tablename__ = "health_packages"
    id: Mapped[uuid.UUID] = pk()
    title: Mapped[str] = mapped_column(String(160))
    subtitle: Mapped[str] = mapped_column(String(200), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    badge: Mapped[str] = mapped_column(String(40), default="")
    tone: Mapped[str] = mapped_column(String(10), default="blue")
    active: Mapped[bool] = mapped_column(default=True)


class Coupon(Base):
    __tablename__ = "coupons"
    id: Mapped[uuid.UUID] = pk()
    code: Mapped[str] = mapped_column(String(20), unique=True)
    description: Mapped[str] = mapped_column(String(200), default="")
    discount_type: Mapped[DiscountType] = mapped_column(str_enum(DiscountType))
    value: Mapped[int]
    max_discount: Mapped[int | None]
    kinds: Mapped[list[str]] = mapped_column(ARRAY(String(20)))
    starts_at: Mapped[datetime | None] = mapped_column(TS)
    ends_at: Mapped[datetime | None] = mapped_column(TS)
    max_uses: Mapped[int | None]
    per_user_limit: Mapped[int] = mapped_column(default=1)
    # Set for a bonus that only one patient may use. Empty for coupons made in the dashboard.
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)

    @property
    def discount(self) -> str:
        if self.discount_type == DiscountType.FLAT:
            return f"₹{self.value} off"
        return f"{self.value}% off" + (f", up to ₹{self.max_discount}" if self.max_discount else "")


class Banner(Base):
    """The card at the top of the app's home page. There is only one, with id 1."""
    __tablename__ = "banners"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    tag: Mapped[str] = mapped_column(String(40))
    note: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(80))
    body: Mapped[str] = mapped_column(String(300))
    active: Mapped[bool]


class ServiceRequest(Base):
    __tablename__ = "service_requests"
    id: Mapped[uuid.UUID] = pk()
    code: Mapped[str] = mapped_column(String(30), unique=True)
    # Made on the phone, so a retried upload never creates a second booking.
    client_id: Mapped[uuid.UUID | None] = mapped_column(unique=True)
    kind: Mapped[Kind] = mapped_column(str_enum(Kind), index=True)
    status: Mapped[Status] = mapped_column(str_enum(Status), default=Status.PENDING, index=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    patient_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(200))
    reason: Mapped[str] = mapped_column(String(200), default="")
    symptoms: Mapped[str] = mapped_column(Text, default="")
    emergency_type: Mapped[str] = mapped_column(String(40), default="")
    address: Mapped[str] = mapped_column(Text, default="")
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    # What the patient asked for. scheduled_at is what staff confirmed. Old bookings only have visit_window.
    preferred_at: Mapped[datetime | None] = mapped_column(TS)
    visit_window: Mapped[str] = mapped_column(String(80), default="")
    instructions: Mapped[str] = mapped_column(Text, default="")
    assignee: Mapped[str] = mapped_column(String(160), default="")
    package_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("health_packages.id", ondelete="SET NULL"))
    doctor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("doctors.id"))
    ambulance_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("ambulances.id"))
    coupon_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("coupons.id", ondelete="SET NULL"), index=True)
    # Copied from the coupon, so editing it later never changes a discount already promised.
    coupon_code: Mapped[str] = mapped_column(String(20), default="", server_default="")
    discount: Mapped[str] = mapped_column(String(80), default="", server_default="")
    scheduled_at: Mapped[datetime | None] = mapped_column(TS)
    created_at: Mapped[datetime] = mapped_column(TS, default=now, index=True)
    updated_at: Mapped[datetime] = mapped_column(TS, default=now, onupdate=now)

    doctor: Mapped[Doctor | None] = relationship()
    ambulance: Mapped[Ambulance | None] = relationship()

    # The database itself refuses double bookings, even if two admins click together.
    __table_args__ = (
        Index("uq_doctor_slot", "doctor_id", "scheduled_at", unique=True,
              postgresql_where=text("status = 'CONFIRMED' AND doctor_id IS NOT NULL")),
        Index("uq_ambulance_active", "ambulance_id", unique=True,
              postgresql_where=text("status = 'DISPATCHED'")),
    )


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[uuid.UUID] = pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    body: Mapped[str] = mapped_column(Text)
    read_at: Mapped[datetime | None] = mapped_column(TS)
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[uuid.UUID] = pk()
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    action: Mapped[str] = mapped_column(String(80))
    target: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(TS, default=now)
