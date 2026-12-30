from fastapi.testclient import TestClient
from app import app
from agents import search_runbooks


def test_retrieval():
    assert (
        search_runbooks.invoke({"error_log": "x509 certificate expired tls handshake"})[
            "match"
        ]["id"]
        == "KB-102"
    )


def test_workflow():
    with TestClient(app) as c:
        r = c.post(
            "/api/incidents",
            json={
                "title": "Test incident",
                "service": "Synthetic",
                "log": "CRITICAL: no space left on device; disk full",
            },
        )
        assert r.status_code == 201
        key = r.json()["id"]
        assert (
            c.post(
                f"/api/incidents/{key}/decision", json={"decision": "Approved"}
            ).status_code
            == 409
        )
        data = c.post(f"/api/incidents/{key}/analyze").json()
        assert data["result"]["match"]["id"] == "KB-103"
        assert len(data["result"]["stages"]) == 5
        assert data["status"] == "Awaiting review"
        assert (
            c.post(
                f"/api/incidents/{key}/decision", json={"decision": "Approved"}
            ).json()["status"]
            == "Reviewed"
        )
        assert (
            c.post(
                f"/api/incidents/{key}/decision", json={"decision": "Rejected"}
            ).status_code
            == 409
        )
        assert c.get("/docs").status_code == 200
