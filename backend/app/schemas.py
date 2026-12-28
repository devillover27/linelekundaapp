import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints, model_validator

from .models import DiscountType, Kind, Role, Status

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9][0-9 \-]{7,17}$")]
OptPhone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^(\+?[0-9][0-9 \-]{7,17})?$")]
Long = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]


CouponCode = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, max_length=40)]
CouponKind = Literal[Kind.DOCTOR, Kind.PACKAGE, Kind.PHYSIO, Kind.LAB]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class FirebaseLogin(BaseModel):
    id_token: Annotated[str, StringConstraints(min_length=1, max_length=8192)]


class RefreshIn(BaseModel):
    refresh_token: str | None = None


class UserOut(Out):
    id: uuid.UUID
    email: str | None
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


class BannerIn(BaseModel):
    """The defaults are shown until an admin saves something else."""
    tag: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)] = "LINELEKUNDA CARE"
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)] = "24/7 Support"
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)] = (
        "Direct Clinic & Home Care")
    body: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] = (
        "Request a doctor visit, lab pickup or ambulance. Our care team confirms and assigns your visit directly.")
    active: bool = True


class BannerOut(Out):
    tag: str
    note: str
    title: str
    body: str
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
    # A past time is accepted, because a booking made offline can arrive late.
    preferred_at: AwareDatetime | None = None
    visit_window: Annotated[str, StringConstraints(max_length=80)] = ""
    package_id: uuid.UUID | None = None
    coupon_code: CouponCode = ""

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
    preferred_at: datetime | None
    visit_window: str
    instructions: str
    assignee: str
    doctor_id: uuid.UUID | None
    ambulance_id: uuid.UUID | None
    coupon_code: str
    discount: str
    scheduled_at: datetime | None
    created_at: datetime


class CouponCheckIn(BaseModel):
    code: Annotated[CouponCode, Field(min_length=1)]
    kind: Kind


class CouponCheck(Out):
    code: str
    description: str
    discount: str


class CouponIn(BaseModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9-]{3,20}$")]
    description: Short = ""
    discount_type: DiscountType
    value: Annotated[int, Field(ge=1, le=100_000)]
    max_discount: Annotated[int, Field(ge=1, le=100_000)] | None = None
    kinds: Annotated[list[CouponKind], Field(min_length=1, max_length=4)]
    starts_at: AwareDatetime | None = None
    ends_at: AwareDatetime | None = None
    max_uses: Annotated[int, Field(ge=1, le=1_000_000)] | None = None
    per_user_limit: Annotated[int, Field(ge=1, le=1000)] = 1
    active: bool = True

    @model_validator(mode="after")
    def sensible(self):
        if self.discount_type == DiscountType.PERCENT and self.value > 100:
            raise ValueError("A percentage cannot be more than 100")
        if self.discount_type == DiscountType.FLAT:
            self.max_discount = None
        if self.starts_at and self.ends_at and self.ends_at <= self.starts_at:
            raise ValueError("The end date must be after the start date")
        return self


class CouponOut(Out):
    id: uuid.UUID
    code: str
    description: str
    discount: str
    discount_type: DiscountType
    value: int
    max_discount: int | None
    kinds: list[Kind]
    starts_at: datetime | None
    ends_at: datetime | None
    max_uses: int | None
    per_user_limit: int
    active: bool
    used: int = 0


class MyCoupon(CouponCheck):
    ends_at: datetime | None
    state: Literal["READY", "USED", "EXPIRED"] = "READY"


class ReferralIn(BaseModel):
    code: Annotated[CouponCode, Field(min_length=1)]


class MyReferral(BaseModel):
    code: str
    bonus_referrer: int
    bonus_friend: int
    joined: int
    rewarded: int
    can_enter_code: bool


class ReferralOut(BaseModel):
    id: uuid.UUID
    friend_name: str
    friend_phone: str
    referrer_name: str
    referrer_phone: str
    joined_at: datetime
    rewarded_at: datetime | None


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
