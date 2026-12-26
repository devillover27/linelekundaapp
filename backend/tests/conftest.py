import os

URL = os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://linelekunda:linelekunda@127.0.0.1:55432/linelekunda_test")
assert "test" in URL.rsplit("/", 1)[-1], "Tests wipe the database, so its name must contain 'test'"
os.environ.update(DATABASE_URL=URL, ENV="test", ADMIN_EMAILS="admin@example.com", JOBS_INLINE="true", SMTP_HOST="")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import jobs, seed  # noqa: E402
from app.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    seed.main()
    yield


@pytest.fixture
def codes(monkeypatch):
    box: dict[str, str] = {}
    monkeypatch.setattr(jobs.send_otp_email, "delay", lambda email, code: box.__setitem__(email, code))
    return box


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def login(client, codes):
    def go(email: str) -> dict[str, str]:
        assert client.post("/api/auth/otp/request", json={"email": email}).status_code == 202
        r = client.post("/api/auth/otp/verify", json={"email": email, "code": codes[email]})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}
    return go
