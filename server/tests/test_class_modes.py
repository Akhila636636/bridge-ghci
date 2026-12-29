"""A reading mode shared with a class by a short code, with no account."""

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_a_mode_is_shared_by_code_and_opened_again(settings: Settings) -> None:
    client = TestClient(create_app(settings))
    mode = {"name": "Evening class", "level": "original", "textSize": 1.3, "spacing": True}
    code = client.post("/api/class-modes", json=mode).json()["code"]
    assert len(code) == 6
    assert client.get(f"/api/class-modes/{code.lower()}").json() == mode
    assert client.get("/api/class-modes/NOPE00").status_code == 404


def test_a_mode_with_bad_settings_is_refused(settings: Settings) -> None:
    client = TestClient(create_app(settings))
    bad = {"name": "x", "level": "expert", "textSize": 9, "spacing": True}
    assert client.post("/api/class-modes", json=bad).status_code == 422
