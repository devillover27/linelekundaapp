import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config import Settings, get_settings

from .conftest import firebase_token

DOCTOR = {"kind": "DOCTOR", "patient_name": "Test Patient", "phone": "9000000001", "reason": "General Fever"}
AMB = {"kind": "AMBULANCE", "patient_name": "Test Patient", "phone": "9000000001", "address": "1 Test Street",
       "emergency_type": "Cardiac"}
SLOT = (datetime.now(UTC) + timedelta(days=2)).replace(minute=0, second=0, microsecond=0).isoformat()


def sign_in(client, who, headers=None, **changes):
    return client.post("/api/auth/firebase", json={"id_token": firebase_token(who, **changes)}, headers=headers)


def test_phone_sign_in_creates_one_patient(client):
    with ThreadPoolExecutor(5) as pool:
        got = list(pool.map(lambda _: sign_in(client, "+919000000001"), range(5)))
    assert {r.status_code for r in got} == {200}
    assert len({r.json()["user"]["id"] for r in got}) == 1
    user = got[0].json()["user"]
    assert (user["role"], user["phone"], user["email"]) == ("PATIENT", "+919000000001", None)


@pytest.mark.parametrize("changes", [
    {"aud": "other-project"},
    {"iss": "https://securetoken.google.com/other-project"},
    {"exp": int(time.time()) - 120},
    {"auth_time": int(time.time()) - 3600},
    {"sub": ""},
    {"key": rsa.generate_private_key(public_exponent=65537, key_size=2048)},
])
def test_bad_firebase_tokens_are_refused(client, changes):
    assert sign_in(client, "+919000000001", **changes).status_code == 401


def test_unsigned_and_malformed_tokens_are_refused(client):
    claims = jwt.decode(firebase_token("+919000000001"), options={"verify_signature": False})
    for token in (jwt.encode(claims, None, algorithm="none"), jwt.encode(claims, "x" * 40, algorithm="HS256"), "junk"):
        assert client.post("/api/auth/firebase", json={"id_token": token}).status_code == 401


def test_only_verified_listed_emails_become_admin(client):
    assert sign_in(client, "admin@example.com", email_verified=False).status_code == 403
    assert sign_in(client, "stranger@example.com").status_code == 403
    assert sign_in(client, "admin@example.com", firebase={"sign_in_provider": "custom"}).status_code == 403
    assert sign_in(client, "Admin@Example.com").json()["user"]["role"] == "ADMIN"


def test_removed_admin_loses_access_on_next_sign_in(client, login, monkeypatch):
    admin = login("admin@example.com")
    monkeypatch.setattr(get_settings(), "admin_emails", "")
    assert sign_in(client, "admin@example.com").status_code == 403
    assert client.get("/api/admin/stats", headers=admin).status_code == 403


def test_refresh_rotates_and_logout_revokes(client):
    first = sign_in(client, "+919000000001").json()["refresh_token"]
    r = client.post("/api/auth/refresh", json={"refresh_token": first})
    assert r.status_code == 200
    assert client.post("/api/auth/refresh", json={"refresh_token": first}).status_code == 401
    second = r.json()["refresh_token"]
    assert client.post("/api/auth/logout", json={"refresh_token": second}).status_code == 204
    assert client.post("/api/auth/refresh", json={"refresh_token": second}).status_code == 401


def test_web_refresh_token_is_only_in_httponly_cookie(client):
    r = sign_in(client, "admin@example.com", headers={"X-Client": "web"})
    assert r.json()["refresh_token"] is None
    assert "HttpOnly" in r.headers["set-cookie"]
    assert client.post("/api/auth/refresh", json={}, headers={"X-Client": "web"}).status_code == 200


def test_every_admin_route_refuses_patients_and_strangers(client, login):
    patient = login("+919000000001")
    paths = [(m.upper(), p) for p, ops in client.get("/openapi.json").json()["paths"].items()
             if p.startswith("/api/admin") for m in ops]
    assert len(paths) >= 15
    for method, path in paths:
        url = path.replace("{request_id}", str(uuid.uuid4())).replace("{row_id}", str(uuid.uuid4()))
        assert client.request(method, url, json={}).status_code == 401, (method, path)
        assert client.request(method, url, json={}, headers=patient).status_code == 403, (method, path)


def test_patients_cannot_see_or_cancel_each_others_bookings(client, login):
    one, two = login("+919000000001"), login("+919000000002")
    req = client.post("/api/requests", json=DOCTOR, headers=one).json()
    assert client.get("/api/requests", headers=two).json() == []
    assert client.post(f"/api/requests/{req['id']}/cancel", headers=two).status_code == 404


def test_retry_with_same_client_id_creates_one_booking(client, login):
    me = login("+919000000001")
    body = DOCTOR | {"client_id": str(uuid.uuid4())}
    with ThreadPoolExecutor(5) as pool:
        got = list(pool.map(lambda _: client.post("/api/requests", json=body, headers=me), range(5)))
    assert {r.status_code for r in got} == {201}
    assert len({r.json()["id"] for r in got}) == 1
    assert len(client.get("/api/requests", headers=me).json()) == 1


def test_two_admins_cannot_book_one_doctor_slot_twice(client, login):
    me, admin = login("+919000000001"), login("admin@example.com")
    ids = [client.post("/api/requests", json=DOCTOR, headers=me).json()["id"] for _ in range(4)]
    doc = client.get("/api/admin/doctors", headers=admin).json()[0]["id"]
    body = {"doctor_id": doc, "scheduled_at": SLOT}
    with ThreadPoolExecutor(4) as pool:
        got = list(pool.map(lambda i: client.post(f"/api/admin/requests/{i}/assign", json=body, headers=admin), ids))
    assert sorted(r.status_code for r in got) == [200, 409, 409, 409]
    free = {d["id"]: d["available"] for d in
            client.get("/api/admin/doctors", params={"at": SLOT}, headers=admin).json()}
    assert free[doc] is False and sum(free.values()) == 1
    assert client.get("/api/me/notifications", headers=me).json()[0]["title"] == "Booking confirmed"


def test_one_ambulance_goes_to_one_patient_then_frees_up(client, login):
    me, admin = login("+919000000001"), login("admin@example.com")
    ids = [client.post("/api/requests", json=AMB, headers=me).json()["id"] for _ in range(3)]
    unit = client.get("/api/admin/ambulances", headers=admin).json()[0]["id"]
    send = lambda i: client.post(f"/api/admin/requests/{i}/dispatch", json={"ambulance_id": unit},  # noqa: E731
                                 headers=admin)
    with ThreadPoolExecutor(3) as pool:
        got = dict(zip(ids, pool.map(send, ids), strict=True))
    assert sorted(r.status_code for r in got.values()) == [200, 409, 409]
    won = next(i for i, r in got.items() if r.status_code == 200)
    lost = next(i for i, r in got.items() if r.status_code == 409)
    assert client.post(f"/api/requests/{won}/cancel", headers=me).status_code == 409
    done = client.post(f"/api/admin/requests/{won}/status", json={"status": "COMPLETED"}, headers=admin)
    assert done.status_code == 200
    assert send(lost).status_code == 200


def test_waiting_emergency_is_first_in_queue(client, login):
    me, admin = login("+919000000001"), login("admin@example.com")
    amb = client.post("/api/requests", json=AMB, headers=me).json()
    client.post("/api/requests", json=DOCTOR, headers=me)
    page = client.get("/api/admin/requests", headers=admin).json()
    assert page["total"] == 2 and page["items"][0]["id"] == amb["id"]
    assert client.get("/api/admin/stats", headers=admin).json()["doctor_unassigned"] == 1
    assert client.get("/api/admin/requests", params={"q": "%"}, headers=admin).json()["total"] == 0


@pytest.mark.parametrize("bad", [AMB | {"address": " "}, DOCTOR | {"reason": ""}, DOCTOR | {"phone": "abc"},
                                 {**DOCTOR, "kind": "PACKAGE"}])
def test_incomplete_requests_are_refused(client, login, bad):
    assert client.post("/api/requests", json=bad, headers=login("+919000000001")).status_code == 422


def test_production_refuses_unsafe_settings():
    with pytest.raises(ValueError, match="SECRET_KEY"):
        Settings(_env_file=None, env="production")
