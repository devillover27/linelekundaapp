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
    jobs_inline: bool = True
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "Linelekunda <no-reply@example.com>"
    sentry_dsn: str = ""

    otp_ttl_minutes: int = 5
    otp_max_attempts: int = 5
    otp_per_email_hour: int = 5
    otp_per_ip_hour: int = 30
    access_ttl_minutes: int = 15
    refresh_ttl_days: int = 30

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
            if not self.smtp_host:
                raise ValueError("Set SMTP_HOST in production, or nobody can receive a login code")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
