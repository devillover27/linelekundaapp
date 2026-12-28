"""Background jobs. Run by Celery, or inside the API process when JOBS_INLINE=true."""
import httpx
from celery import Celery

from .config import get_settings

settings = get_settings()
celery = Celery("linelekunda", broker=settings.redis_url)
celery.conf.update(task_always_eager=settings.jobs_inline, task_ignore_result=True,
                   broker_connection_retry_on_startup=True)


@celery.task(autoretry_for=(httpx.HTTPError,), retry_backoff=True, max_retries=3)
def send_push(tokens: list[str], title: str, body: str) -> None:
    messages = [{"to": t, "title": title, "body": body, "sound": "default"} for t in tokens]
    httpx.post("https://exp.host/--/api/v2/push/send", json=messages, timeout=10).raise_for_status()
