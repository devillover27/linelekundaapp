import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import update

from app.db import SessionLocal
from app.models import User

from .test_api import AMB, DOCTOR, SLOT

ALL = ["DOCTOR", "PACKAGE", "PHYSIO", "LAB"]
HEALTH10 = {"code": "health10", "discount_type": "PERCENT", "value": 10, "max_discount": 200, "kinds": ALL}
LAB = {"kind": "LAB", "patient_name": "Test Patient", "phone": "9000000001", "address": "1 Test Street"}


def days(n):
    return (datetime.now(UTC) + timedelta(days=n)).isoformat()


@pytest.fixture
def admin(login):
    return login("admin@example.com")


@pytest.fixture
def one(login):
    return login("+919000000001")


@pytest.fixture
def two(login):
    return login("+919000000002")


@pytest.fixture
def coupon(client, admin):
    def go(**changes):
        r = client.post("/api/admin/coupons", json=HEALTH10 | changes, headers=admin)
        assert r.status_code == 201, r.text
        return r.json()
    return go


def book(client, who, code="", body=DOCTOR):
    r = client.post("/api/requests", json=body | {"coupon_code": code}, headers=who)
    assert r.status_code == 201, r.text
    return r.json()


def finish(client, admin, req, at=SLOT):
    doc = client.get("/api/admin/doctors", headers=admin).json()[0]["id"]
    client.post(f"/api/admin/requests/{req['id']}/assign", json={"doctor_id": doc, "scheduled_at": at}, headers=admin)
    return client.post(f"/api/admin/requests/{req['id']}/status", json={"status": "COMPLETED"}, headers=admin)


def check(client, who, code="HEALTH10", kind="DOCTOR"):
    return client.post("/api/coupons/check", json={"code": code, "kind": kind}, headers=who)


def test_coupon_shows_on_booking_and_later_edits_do_not_change_it(client, admin, one, coupon):
    c = coupon()
    assert check(client, one, " Health10 ").json()["discount"] == "10% off, up to ₹200"
    req = book(client, one, "health10")
    assert (req["coupon_code"], req["discount"]) == ("HEALTH10", "10% off, up to ₹200")
    r = client.put(f"/api/admin/coupons/{c['id']}", json=HEALTH10 | {"value": 5}, headers=admin)
    assert r.json()["discount"] == "5% off, up to ₹200"
    seen = client.get(f"/api/admin/requests/{req['id']}", headers=admin).json()
    assert seen["discount"] == "10% off, up to ₹200"
    assert client.get("/api/admin/coupons", headers=admin).json()[0]["used"] == 1


@pytest.mark.parametrize(("changes", "why"), [
    ({"ends_at": days(-1)}, "expired"),
    ({"starts_at": days(1)}, "yet"),
    ({"active": False}, "not valid"),
    ({"kinds": ["LAB"]}, "not for this service"),
    ({"code": "OTHER"}, "not valid"),
])
def test_refused_coupon_still_books_and_tells_the_patient(client, one, coupon, changes, why):
    coupon(**changes)
    r = check(client, one)
    assert r.status_code == 409 and why in r.json()["detail"]
    req = book(client, one, "HEALTH10")
    assert (req["coupon_code"], req["discount"]) == ("", "")
    note = client.get("/api/me/notifications", headers=one).json()[0]
    assert note["title"] == "Coupon not applied" and why in note["body"]


def test_ambulance_never_takes_a_coupon(client, one, coupon):
    coupon()
    assert check(client, one, kind="AMBULANCE").status_code == 409
    assert book(client, one, "HEALTH10", AMB)["coupon_code"] == ""


def test_per_patient_limit_and_cancel_frees_the_coupon(client, one, two, coupon):
    coupon()
    first = book(client, one, "HEALTH10")
    assert "already used" in check(client, one).json()["detail"]
    assert book(client, one, "HEALTH10")["coupon_code"] == ""
    assert check(client, two).status_code == 200
    client.post(f"/api/requests/{first['id']}/cancel", headers=one)
    assert check(client, one).status_code == 200


def test_last_use_goes_to_only_one_of_many_bookings_at_once(client, login, coupon):
    coupon(max_uses=1)
    people = [login(f"+91900000001{i}") for i in range(5)]
    with ThreadPoolExecutor(5) as pool:
        got = list(pool.map(lambda p: book(client, p, "HEALTH10"), people))
    assert sorted(r["coupon_code"] for r in got) == ["", "", "", "", "HEALTH10"]


def test_retried_booking_keeps_its_coupon_without_a_false_warning(client, one, coupon):
    coupon()
    body = DOCTOR | {"client_id": str(uuid.uuid4())}
    with ThreadPoolExecutor(5) as pool:
        got = list(pool.map(lambda _: book(client, one, "HEALTH10", body), range(5)))
    assert len({r["id"] for r in got}) == 1 and {r["coupon_code"] for r in got} == {"HEALTH10"}
    assert client.get("/api/me/notifications", headers=one).json() == []


@pytest.mark.parametrize("bad", [{"value": 101}, {"value": 0}, {"kinds": []}, {"kinds": ["AMBULANCE"]},
                                 {"code": "A B"}, {"starts_at": days(2), "ends_at": days(1)}])
def test_senseless_coupons_are_refused(client, admin, bad):
    assert client.post("/api/admin/coupons", json=HEALTH10 | bad, headers=admin).status_code == 422


def test_two_coupons_cannot_share_a_code(client, admin, coupon):
    coupon()
    assert client.post("/api/admin/coupons", json=HEALTH10, headers=admin).status_code == 409
    other = coupon(code="OTHER")
    assert client.put(f"/api/admin/coupons/{other['id']}", json=HEALTH10, headers=admin).status_code == 409


def my_code(client, who):
    return client.get("/api/me/referral", headers=who).json()["code"]


def enter(client, who, code):
    return client.post("/api/me/referral", json={"code": code}, headers=who)


def test_referral_gives_each_side_one_bonus(client, admin, one, two):
    r = enter(client, two, my_code(client, one).lower())
    assert r.status_code == 200 and r.json()["discount"] == "₹50 off"
    assert enter(client, two, my_code(client, one)).status_code == 409
    assert client.get("/api/me/coupons", headers=one).json() == []

    # The welcome bonus belongs to the friend alone.
    welcome = r.json()["code"]
    assert check(client, one, welcome).status_code == 409
    first = book(client, two, welcome)
    assert first["discount"] == "₹50 off"
    assert client.get("/api/me/coupons", headers=two).json()[0]["state"] == "USED"

    second = book(client, two)
    assert finish(client, admin, first).status_code == 200
    assert finish(client, admin, second, days(3)).status_code == 200
    mine = client.get("/api/me/coupons", headers=one).json()
    assert [(c["discount"], c["state"]) for c in mine] == [("₹100 off", "READY")]
    assert mine[0]["code"] in client.get("/api/me/notifications", headers=one).json()[0]["body"]
    me = client.get("/api/me/referral", headers=one).json()
    assert (me["joined"], me["rewarded"]) == (1, 1)
    listed = client.get("/api/admin/referrals", headers=admin).json()
    assert len(listed) == 1 and listed[0]["rewarded_at"] and listed[0]["referrer_phone"] == "+919000000001"
    assert client.get("/api/admin/coupons", headers=admin).json() == []


def test_finishing_two_bookings_at_once_gives_one_bonus(client, admin, one, two):
    enter(client, two, my_code(client, one))
    ids = [book(client, two, body=LAB)["id"] for _ in range(4)]
    for i in ids:
        client.post(f"/api/admin/requests/{i}/assign", json={"assignee": "Team", "scheduled_at": SLOT}, headers=admin)
    with ThreadPoolExecutor(4) as pool:
        got = list(pool.map(lambda i: client.post(f"/api/admin/requests/{i}/status", json={"status": "COMPLETED"},
                                                  headers=admin).status_code, ids))
    assert got == [200] * 4
    assert len(client.get("/api/me/coupons", headers=one).json()) == 1


def test_entering_a_code_twice_at_once_gives_one_bonus(client, one, two):
    code = my_code(client, one)
    with ThreadPoolExecutor(4) as pool:
        got = sorted(pool.map(lambda _: enter(client, two, code).status_code, range(4)))
    assert got == [200, 409, 409, 409]
    assert len(client.get("/api/me/coupons", headers=two).json()) == 1


def test_referral_rules(client, admin, one, two, login):
    assert enter(client, one, my_code(client, one)).status_code == 409
    assert enter(client, one, "NOTACODE").status_code == 404
    assert enter(client, one, my_code(client, admin)).status_code == 404
    assert enter(client, two, my_code(client, one)).status_code == 200
    assert enter(client, one, my_code(client, two)).status_code == 409  # not in a circle

    three = login("+919000000003")
    finish(client, admin, book(client, three))
    assert client.get("/api/me/referral", headers=three).json()["can_enter_code"] is False
    assert enter(client, three, my_code(client, one)).status_code == 409

    old = login("+919000000004")
    with SessionLocal() as db:
        db.execute(update(User).where(User.phone == "+919000000004")
                   .values(created_at=datetime.now(UTC) - timedelta(days=8)))
        db.commit()
    assert enter(client, old, my_code(client, one)).status_code == 409


def test_ambulance_or_cancelled_bookings_earn_nothing(client, admin, one, two):
    enter(client, two, my_code(client, one))
    amb = book(client, two, body=AMB)
    unit = client.get("/api/admin/ambulances", headers=admin).json()[0]["id"]
    client.post(f"/api/admin/requests/{amb['id']}/dispatch", json={"ambulance_id": unit}, headers=admin)
    done = client.post(f"/api/admin/requests/{amb['id']}/status", json={"status": "COMPLETED"}, headers=admin)
    assert done.status_code == 200
    client.post(f"/api/requests/{book(client, two)['id']}/cancel", headers=two)
    assert client.get("/api/me/coupons", headers=one).json() == []
