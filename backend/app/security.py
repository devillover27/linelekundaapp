import hashlib
import hmac
import secrets
import uuid
from datetime import timedelta
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .models import RefreshToken, Role, User, now

bearer = HTTPBearer(auto_error=False)
Db = Annotated[Session, Depends(get_db)]


def digest(value: str) -> str:
    return hmac.new(get_settings().secret_key.encode(), value.encode(), hashlib.sha256).hexdigest()


def make_access_token(user: User) -> str:
    s = get_settings()
    claims = {"sub": str(user.id), "typ": "access", "exp": now() + timedelta(minutes=s.access_ttl_minutes)}
    return jwt.encode(claims, s.secret_key, algorithm="HS256")


def issue_refresh_token(db: Session, user: User) -> str:
    raw = secrets.token_urlsafe(48)
    db.add(RefreshToken(user_id=user.id, token_hash=digest(raw),
                        expires_at=now() + timedelta(days=get_settings().refresh_ttl_days)))
    return raw


def current_user(db: Db, cred: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> User:
    fail = HTTPException(401, "Please sign in again")
    if not cred:
        raise fail
    try:
        claims = jwt.decode(cred.credentials, get_settings().secret_key, algorithms=["HS256"],
                            options={"require": ["exp", "sub"]})
        user = db.get(User, uuid.UUID(claims["sub"])) if claims.get("typ") == "access" else None
    except (jwt.PyJWTError, ValueError):
        raise fail from None
    if not user:
        raise fail
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def current_admin(user: CurrentUser) -> User:
    if user.role != Role.ADMIN:
        raise HTTPException(403, "Admin access only")
    return user


CurrentAdmin = Annotated[User, Depends(current_admin)]
