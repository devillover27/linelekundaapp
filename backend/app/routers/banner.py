from fastapi import APIRouter
from sqlalchemy.dialects.postgresql import insert

from ..models import Banner
from ..schemas import BannerIn, BannerOut
from ..security import CurrentAdmin, CurrentUser, Db
from ..services import audit

router = APIRouter(prefix="/api", tags=["banner"])


@router.get("/banner")
def get_banner(user: CurrentUser, db: Db) -> BannerOut:
    return db.get(Banner, 1) or BannerOut(**BannerIn().model_dump())


@router.put("/admin/banner")
def save_banner(body: BannerIn, admin: CurrentAdmin, db: Db) -> BannerOut:
    values = body.model_dump()
    db.execute(insert(Banner).values(id=1, **values).on_conflict_do_update(index_elements=["id"], set_=values))
    audit(db, admin, "banner.save", "1")
    db.commit()
    return db.get(Banner, 1)
