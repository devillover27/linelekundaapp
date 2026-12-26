import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

from .models import Kind, Role, Status

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9][0-9 \-]{7,17}$")]
OptPhone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^(\+?[0-9][0-9 \-]{7,17})?$")]
Long = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class OtpRequest(BaseModel):
    email: EmailStr


class OtpVerify(BaseModel):
    email: EmailStr
    code: Annotated[str, StringConstraints(pattern=r"^\d{6}$")]


class RefreshIn(BaseModel):
    refresh_token: str | None = None


class UserOut(Out):
    id: uuid.UUID
    email: str
    role: Role
    name: str
    phone: str
    blood_group: str
    age: int | None
    gender: str
    address: str
    emergency_name: str
    emergency_phone: str


class Tokens(BaseModel):
    access_token: str
    refresh_token: str | None = Field(None, description="Absent for web, which gets an HttpOnly cookie")
    user: UserOut


class UserPatch(BaseModel):
    name: Name | None = None
    phone: OptPhone | None = None
    blood_group: Annotated[str, StringConstraints(max_length=20)] | None = None
    age: Annotated[int, Field(ge=0, le=130)] | None = None
    gender: Annotated[str, StringConstraints(max_length=20)] | None = None
    address: Long | None = None
    emergency_name: Annotated[str, StringConstraints(max_length=120)] | None = None
    emergency_phone: OptPhone | None = None


class PushTokenIn(BaseModel):
    token: Annotated[str, StringConstraints(pattern=r"^Expo(nent)?PushToken\[.+\]$", max_length=200)]


class NotificationOut(Out):
    id: uuid.UUID
    title: str
    body: str
    read_at: datetime | None
    created_at: datetime


class PackageIn(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)]
    subtitle: Short = ""
    description: Long = ""
    badge: Annotated[str, StringConstraints(max_length=40)] = ""
    tone: Literal["blue", "green"] = "blue"
    active: bool = True


class PackageOut(Out):
    id: uuid.UUID
    title: str
    subtitle: str
    description: str
    badge: str
    tone: str
    active: bool


class RequestIn(BaseModel):
    client_id: uuid.UUID | None = None
    kind: Kind
    patient_name: Name
    phone: Phone
    reason: Short = ""
    symptoms: Long = ""
    emergency_type: Annotated[str, StringConstraints(max_length=40)] = ""
    address: Long = ""
    latitude: Annotated[float, Field(ge=-90, le=90)] | None = None
    longitude: Annotated[float, Field(ge=-180, le=180)] | None = None
    visit_window: Annotated[str, StringConstraints(max_length=80)] = ""
    package_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def needs(self):
        if self.kind in (Kind.AMBULANCE, Kind.PHYSIO, Kind.LAB) and not self.address:
            raise ValueError("Address is required for this service")
        if self.kind == Kind.DOCTOR and not self.reason:
            raise ValueError("Reason for consultation is required")
        if self.kind == Kind.PACKAGE and not self.package_id:
            raise ValueError("Choose a health package")
        return self


class RequestOut(Out):
    id: uuid.UUID
    client_id: uuid.UUID | None
    user_id: uuid.UUID | None
    code: str
    kind: Kind
    status: Status
    patient_name: str
    phone: str
    title: str
    reason: str
    symptoms: str
    emergency_type: str
    address: str
    latitude: float | None
    longitude: float | None
    visit_window: str
    instructions: str
    assignee: str
    doctor_id: uuid.UUID | None
    ambulance_id: uuid.UUID | None
    scheduled_at: datetime | None
    created_at: datetime


class RequestPage(BaseModel):
    items: list[RequestOut]
    total: int


class AssignIn(BaseModel):
    doctor_id: uuid.UUID | None = None
    assignee: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] = ""
    scheduled_at: AwareDatetime


class DispatchIn(BaseModel):
    ambulance_id: uuid.UUID
    instructions: Long = ""


class StatusIn(BaseModel):
    status: Literal["COMPLETED", "CANCELLED"]


class DoctorIn(BaseModel):
    name: Name
    specialty: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    room: Annotated[str, StringConstraints(max_length=40)] = ""
    active: bool = True


class DoctorOut(Out):
    id: uuid.UUID
    name: str
    specialty: str
    room: str
    active: bool
    available: bool = True


class AmbulanceIn(BaseModel):
    name: Name
    driver: Annotated[str, StringConstraints(max_length=120)] = ""
    paramedic: Annotated[str, StringConstraints(max_length=120)] = ""
    eta_minutes: Annotated[int, Field(ge=1, le=240)] = 15
    active: bool = True


class AmbulanceOut(Out):
    id: uuid.UUID
    name: str
    driver: str
    paramedic: str
    eta_minutes: int
    active: bool
    available: bool = True


class Stats(BaseModel):
    active_ambulance: int
    doctor_requests: int
    doctor_unassigned: int
    checkup_packages: int
    home_physio_labs: int
