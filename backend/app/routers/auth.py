import hmac
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Cookie, Header, HTTPException, Request, Response
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from .. import jobs
from ..config import get_settings
from ..models import OtpCode, RefreshToken, Role, User, now
from ..schemas import OtpRequest, OtpVerify, RefreshIn, Tokens, UserOut
from ..security import Db, digest, issue_refresh_token, make_access_token

router = APIRouter(prefix="/api/auth", tags=["auth"])
COOKIE = "ll_refresh"
ClientKind = Annotated[str | None, Header(alias="X-Client")]


def reply(db: Session, user: User, response: Response, client: str | None) -> Tokens:
    raw = issue_refresh_token(db, user)
    db.commit()
    web = client == "web"
    if web:
        s = get_settings()
        response.set_cookie(COOKIE, raw, httponly=True, samesite="strict", secure=s.is_production,
                            path="/api/auth", max_age=s.refresh_ttl_days * 86400)
    return Tokens(access_token=make_access_token(user), refresh_token=None if web else raw,
                  user=UserOut.model_validate(user))


@router.post("/otp/request", status_code=202)
def request_otp(body: OtpRequest, request: Request, db: Db) -> dict[str, str]:
    s = get_settings()
    email, ip = body.email.lower(), request.client.host if request.client else "unknown"
    # One request at a time per email, so parallel calls cannot slip past the limit.
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:e))"), {"e": email})
    since = now() - timedelta(hours=1)
    count = select(func.count()).select_from(OtpCode).where(OtpCode.created_at > since)
    if (db.scalar(count.where(OtpCode.email == email)) >= s.otp_per_email_hour
            or db.scalar(count.where(OtpCode.ip == ip)) >= s.otp_per_ip_hour):
        raise HTTPException(429, "Too many codes requested. Please try again in an hour.")
    code = f"{secrets.randbelow(10**6):06d}"
    db.add(OtpCode(email=email, ip=ip, code_hash=digest(f"{email}:{code}"),
                   expires_at=now() + timedelta(minutes=s.otp_ttl_minutes)))
    db.commit()
    jobs.send_otp_email.delay(email, code)
    return {"detail": "Code sent"}


@router.post("/otp/verify")
def verify_otp(body: OtpVerify, response: Response, db: Db, x_client: ClientKind = None) -> Tokens:
    s, email = get_settings(), body.email.lower()
    otp = db.scalar(select(OtpCode).where(OtpCode.email == email)
                    .order_by(OtpCode.created_at.desc()).limit(1).with_for_update())
    bad = HTTPException(400, "That code is wrong or has expired")
    if not otp or otp.used_at or otp.expires_at < now() or otp.attempts >= s.otp_max_attempts:
        raise bad
    if not hmac.compare_digest(otp.code_hash, digest(f"{email}:{body.code}")):
        otp.attempts += 1
        db.commit()
        raise bad
    otp.used_at = now()
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        user = User(email=email)
        db.add(user)
    user.role = Role.ADMIN if email in s.admin_email_set else Role.PATIENT
    db.flush()
    return reply(db, user, response, x_client)


@router.post("/refresh")
def refresh(body: RefreshIn, response: Response, db: Db, x_client: ClientKind = None,
            ll_refresh: Annotated[str | None, Cookie()] = None) -> Tokens:
    raw = body.refresh_token or ll_refresh
    row = raw and db.scalar(select(RefreshToken).where(RefreshToken.token_hash == digest(raw)).with_for_update())
    if not row or row.revoked_at or row.expires_at < now():
        raise HTTPException(401, "Please sign in again")
    row.revoked_at = now()
    return reply(db, db.get(User, row.user_id), response, x_client)


@router.post("/logout", status_code=204)
def logout(body: RefreshIn, response: Response, db: Db,
           ll_refresh: Annotated[str | None, Cookie()] = None) -> None:
    raw = body.refresh_token or ll_refresh
    row = raw and db.scalar(select(RefreshToken).where(RefreshToken.token_hash == digest(raw)))
    if row and not row.revoked_at:
        row.revoked_at = now()
        db.commit()
    response.delete_cookie(COOKIE, path="/api/auth")
