import sentry_sdk
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from .config import get_settings
from .routers import admin, auth, banner, me, offers, packages, requests
from .security import Db

settings = get_settings()
if settings.sentry_dsn:
    # Health data: never send request bodies or user details to Sentry.
    sentry_sdk.init(dsn=settings.sentry_dsn, environment=settings.env, send_default_pii=False,
                    max_request_body_size="never", include_local_variables=False)

app = FastAPI(title="Linelekunda API", version="1.0.0",
              docs_url=None if settings.is_production else "/docs", redoc_url=None,
              openapi_url=None if settings.is_production else "/openapi.json",
              generate_unique_id_function=lambda r: r.name)
if settings.env == "development":
    # Only for previewing the mobile app in a browser. Real apps and the dashboard need no CORS.
    app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:8081"], allow_methods=["*"],
                       allow_headers=["*"])
for r in (auth, banner, me, offers, packages, requests, admin):
    app.include_router(r.router)


@app.get("/api/health", tags=["health"])
def health(db: Db) -> dict[str, str]:
    db.execute(text("SELECT 1"))
    return {"status": "ok"}
