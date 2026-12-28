from typing import Annotated

from fastapi import APIRouter, Cookie, Header, HTTPException, Response
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import RefreshToken, Role, User, now
from ..schemas import FirebaseLogin, RefreshIn, Tokens, UserOut
from ..security import Db, digest, issue_refresh_token, make_access_token, verify_firebase_token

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


@router.post("/firebase")
def firebase_login(body: FirebaseLogin, response: Response, db: Db, x_client: ClientKind = None) -> Tokens:
    """Swap a fresh Firebase sign-in for our own session. Patients use their phone, admins a verified email."""
    claims = verify_firebase_token(body.id_token)
    provider = claims.get("firebase", {}).get("sign_in_provider")
    if provider == "phone" and claims.get("phone_number"):
        user = patient_for(db, claims["sub"], claims["phone_number"])
    elif provider == "password" and claims.get("email"):
        user = admin_for(db, claims["email"].lower(), claims.get("email_verified") is True)
    else:
        raise HTTPException(403, "This way of signing in is not supported")
    return reply(db, user, response, x_client)


def patient_for(db: Session, uid: str, phone: str) -> User:
    # One sign-in at a time per person, so parallel first sign-ins cannot collide.
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:u))"), {"u": uid})
    user = db.scalar(select(User).where(User.firebase_uid == uid))
    if not user:
        user = User(firebase_uid=uid, phone=phone)
        db.add(user)
        db.flush()
    return user


def admin_for(db: Session, email: str, verified: bool) -> User:
    # Anyone can register any email with Firebase, so an unverified one proves nothing.
    if not verified:
        raise HTTPException(403, "Please verify your email address first")
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:e))"), {"e": email})
    user = db.scalar(select(User).where(User.email == email))
    if email not in get_settings().admin_email_set:
        if user and user.role == Role.ADMIN:
            user.role = Role.PATIENT
            db.commit()
        raise HTTPException(403, "This email does not have admin access")
    if not user:
        user = User(email=email)
        db.add(user)
    user.role = Role.ADMIN
    db.flush()
    return user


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
