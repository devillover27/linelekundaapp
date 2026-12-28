import os
import time
from types import SimpleNamespace

URL = os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://linelekunda:linelekunda@127.0.0.1:55432/linelekunda_test")
assert "test" in URL.rsplit("/", 1)[-1], "Tests wipe the database, so its name must contain 'test'"
os.environ.update(DATABASE_URL=URL, ENV="test", ADMIN_EMAILS="admin@example.com", JOBS_INLINE="true",
                  FIREBASE_PROJECT_ID="test-project")

import jwt  # noqa: E402
import pytest  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import rsa  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import security, seed  # noqa: E402
from app.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    seed.main()
    yield


KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def google_keys(monkeypatch):
    """Stands in for Google's published keys, so tests need no internet."""
    monkeypatch.setattr(security.firebase_keys, "get_signing_key_from_jwt",
                        lambda token: SimpleNamespace(key=KEY.public_key()))


def firebase_token(who: str, key=KEY, **changes) -> str:
    """What Firebase returns after signing in with a phone number (+...) or an email."""
    t = int(time.time())
    claims = {"iss": "https://securetoken.google.com/test-project", "aud": "test-project", "sub": f"uid-{who}",
              "iat": t, "auth_time": t, "exp": t + 3600}
    if who.startswith("+"):
        claims |= {"phone_number": who, "firebase": {"sign_in_provider": "phone"}}
    else:
        claims |= {"email": who, "email_verified": True, "firebase": {"sign_in_provider": "password"}}
    return jwt.encode(claims | changes, key, algorithm="RS256")


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def login(client):
    def go(who: str) -> dict[str, str]:
        r = client.post("/api/auth/firebase", json={"id_token": firebase_token(who)})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}
    return go
