NEW = {"tag": "NEW YEAR", "note": "Till 5 Jan", "title": "Free sugar test", "body": "At our clinic.", "active": True}


def test_admin_changes_the_banner_patients_see(client, login):
    me, admin = login("+919000000001"), login("admin@example.com")
    assert client.get("/api/banner", headers=me).json()["title"] == "Direct Clinic & Home Care"
    for body in (NEW, NEW | {"title": "Changed again", "body": "", "active": False}):
        assert client.put("/api/admin/banner", json=body, headers=admin).status_code == 200
        assert client.get("/api/banner", headers=me).json() == body


def test_banner_refuses_patients_and_bad_text(client, login):
    me, admin = login("+919000000001"), login("admin@example.com")
    assert client.put("/api/admin/banner", json=NEW, headers=me).status_code == 403
    for bad in ({"title": " "}, {"title": "x" * 81}, {"body": "x" * 301}):
        assert client.put("/api/admin/banner", json=NEW | bad, headers=admin).status_code == 422
