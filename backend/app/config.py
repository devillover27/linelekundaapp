from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: str = "development"
    database_url: str = "postgresql+psycopg://linelekunda:linelekunda@127.0.0.1:55432/linelekunda"
    redis_url: str = "redis://localhost:56379/0"
    secret_key: str = "dev-only-secret-change-me-dev-only-secret"
    admin_emails: str = ""
    firebase_project_id: str = "linelekunda-app"
    jobs_inline: bool = True
    sentry_dsn: str = ""

    access_ttl_minutes: int = 15
    refresh_ttl_days: int = 30

    # Refer & Earn, in rupees. Changes apply to new bonuses only.
    referral_bonus_referrer: int = 100
    referral_bonus_friend: int = 50
    referral_coupon_days: int = 90
    referral_window_days: int = 7

    @property
    def is_production(self) -> bool:
        return self.env == "production"

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @model_validator(mode="after")
    def refuse_unsafe_production(self):
        if self.is_production:
            if self.secret_key.startswith("dev-only") or len(self.secret_key) < 32:
                raise ValueError("Set a strong SECRET_KEY in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
