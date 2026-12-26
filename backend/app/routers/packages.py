from fastapi import APIRouter
from sqlalchemy import select

from ..models import HealthPackage
from ..schemas import PackageOut
from ..security import CurrentUser, Db

router = APIRouter(prefix="/api/packages", tags=["packages"])


@router.get("")
def list_packages(user: CurrentUser, db: Db) -> list[PackageOut]:
    return db.scalars(select(HealthPackage).where(HealthPackage.active).order_by(HealthPackage.title)).all()
