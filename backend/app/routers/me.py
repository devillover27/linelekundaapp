from fastapi import APIRouter
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from ..models import Notification, PushToken, now
from ..schemas import NotificationOut, PushTokenIn, UserOut, UserPatch
from ..security import CurrentUser, Db

router = APIRouter(prefix="/api/me", tags=["me"])


@router.get("")
def get_me(user: CurrentUser) -> UserOut:
    return user


@router.patch("")
def update_me(body: UserPatch, user: CurrentUser, db: Db) -> UserOut:
    for key, value in body.model_dump(exclude_unset=True).items():
        if value is not None or key == "age":
            setattr(user, key, value)
    db.commit()
    return user


@router.put("/push-token", status_code=204)
def save_push_token(body: PushTokenIn, user: CurrentUser, db: Db) -> None:
    # A shared phone belongs to whoever signed in last.
    db.execute(insert(PushToken).values(token=body.token, user_id=user.id)
               .on_conflict_do_update(index_elements=["token"], set_={"user_id": user.id}))
    db.commit()


@router.delete("/push-token", status_code=204)
def remove_push_token(body: PushTokenIn, user: CurrentUser, db: Db) -> None:
    row = db.get(PushToken, body.token)
    if row and row.user_id == user.id:
        db.delete(row)
        db.commit()


@router.get("/notifications")
def notifications(user: CurrentUser, db: Db) -> list[NotificationOut]:
    return db.scalars(select(Notification).where(Notification.user_id == user.id)
                      .order_by(Notification.created_at.desc()).limit(50)).all()


@router.post("/notifications/read", status_code=204)
def mark_read(user: CurrentUser, db: Db) -> None:
    db.execute(update(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None))
               .values(read_at=now()))
    db.commit()
