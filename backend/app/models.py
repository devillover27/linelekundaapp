import enum
import uuid
from datetime import UTC, datetime

from sqlalchemy import DateTime, Enum, Float, ForeignKey, Index, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(UTC)


def pk() -> Mapped[uuid.UUID]:
    return mapped_column(primary_key=True, default=uuid.uuid4)


def str_enum(e: type[enum.Enum]) -> Enum:
    return Enum(e, native_enum=False, length=20)


TS = DateTime(timezone=True)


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


class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = pk()
    email: Mapped[str] = mapped_column(String(254), unique=True)
    role: Mapped[Role] = mapped_column(str_enum(Role), default=Role.PATIENT)
    name: Mapped[str] = mapped_column(String(120), default="")
    phone: Mapped[str] = mapped_column(String(20), default="")
    blood_group: Mapped[str] = mapped_column(String(20), default="")
    age: Mapped[int | None]
    gender: Mapped[str] = mapped_column(String(20), default="")
    address: Mapped[str] = mapped_column(Text, default="")
    emergency_name: Mapped[str] = mapped_column(String(120), default="")
    emergency_phone: Mapped[str] = mapped_column(String(20), default="")
    created_at: Mapped[datetime] = mapped_column(TS, default=now)


class OtpCode(Base):
    __tablename__ = "otp_codes"
    id: Mapped[uuid.UUID] = pk()
    email: Mapped[str] = mapped_column(String(254), index=True)
    ip: Mapped[str] = mapped_column(String(64), index=True)
    code_hash: Mapped[str] = mapped_column(String(64))
    attempts: Mapped[int] = mapped_column(default=0)
    expires_at: Mapped[datetime] = mapped_column(TS)
    used_at: Mapped[datetime | None] = mapped_column(TS)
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
    visit_window: Mapped[str] = mapped_column(String(80), default="")
    instructions: Mapped[str] = mapped_column(Text, default="")
    assignee: Mapped[str] = mapped_column(String(160), default="")
    package_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("health_packages.id", ondelete="SET NULL"))
    doctor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("doctors.id"))
    ambulance_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("ambulances.id"))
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
