from datetime import datetime

import pytest

WHO = {"patient_name": "Test Patient", "phone": "9000000001"}
LAB = WHO | {"kind": "LAB", "address": "1 Test Street"}


@pytest.mark.parametrize("kind", ["DOCTOR", "PACKAGE", "PHYSIO", "LAB"])
def test_staff_see_the_time_the_patient_asked_for(client, login, kind):
    me, admin = login("+919000000001"), login("admin@example.com")
    want = "2030-01-05T10:30:00+05:30"
    body = LAB | {"kind": kind, "reason": "Fever", "preferred_at": want}
    if kind == "PACKAGE":
        body["package_id"] = client.get("/api/packages", headers=me).json()[0]["id"]
    made = client.post("/api/requests", json=body, headers=me).json()
    seen = client.get(f"/api/admin/requests/{made['id']}", headers=admin).json()
    assert datetime.fromisoformat(seen["preferred_at"]) == datetime.fromisoformat(want)
    assert seen["scheduled_at"] is None


def test_preferred_time_is_optional_but_needs_a_time_zone(client, login):
    me = login("+919000000001")
    assert client.post("/api/requests", json=LAB, headers=me).json()["preferred_at"] is None
    bad = client.post("/api/requests", json=LAB | {"preferred_at": "2030-01-05T10:30:00"}, headers=me)
    assert bad.status_code == 422
