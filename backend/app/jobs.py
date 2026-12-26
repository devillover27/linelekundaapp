"""Background jobs. Run by Celery, or inside the API process when JOBS_INLINE=true."""
import logging
import smtplib
from email.message import EmailMessage

import httpx
from celery import Celery

from .config import get_settings

log = logging.getLogger("uvicorn.error")
settings = get_settings()
celery = Celery("linelekunda", broker=settings.redis_url)
celery.conf.update(task_always_eager=settings.jobs_inline, task_ignore_result=True,
                   broker_connection_retry_on_startup=True)


@celery.task(autoretry_for=(OSError, smtplib.SMTPException), retry_backoff=True, max_retries=3)
def send_otp_email(email: str, code: str) -> None:
    if not settings.smtp_host:
        # Production cannot start without SMTP_HOST, so this only prints in development.
        log.warning("DEV login code for %s: %s", email, code)
        return
    msg = EmailMessage()
    msg["Subject"] = f"{code} is your Linelekunda login code"
    msg["From"], msg["To"] = settings.smtp_from, email
    msg.set_content(f"Your login code is {code}. It expires in {settings.otp_ttl_minutes} minutes.\n\n"
                    "If you did not ask for it, ignore this email. Never share this code.")
    if settings.smtp_port == 465:
        server = smtplib.SMTP_SSL(settings.smtp_host, 465, timeout=15)
    else:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15)
    with server:
        if settings.smtp_port != 465:
            server.starttls()
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(msg)


@celery.task(autoretry_for=(httpx.HTTPError,), retry_backoff=True, max_retries=3)
def send_push(tokens: list[str], title: str, body: str) -> None:
    messages = [{"to": t, "title": title, "body": body, "sound": "default"} for t in tokens]
    httpx.post("https://exp.host/--/api/v2/push/send", json=messages, timeout=10).raise_for_status()
