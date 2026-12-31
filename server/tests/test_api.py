from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def upload(client: TestClient, data: bytes, name: str = "matter.pdf") -> dict:
    response = client.post("/api/chapters", files={"file": (name, data)})
    assert response.status_code == 201, response.text
    return response.json()


def test_the_sample_chapter_is_there_from_the_start(client: TestClient) -> None:
    [chapter] = client.get("/api/chapters").json()
    assert chapter["id"] == "sound"
    pack = client.get("/api/chapters/sound").json()
    assert len(pack["sections"]) == 5
    assert pack["review"]["state"] == "pending"
    assert "warnings" in pack and pack["warnings"] == {}


def test_unchanged_chapters_are_not_sent_twice(client: TestClient) -> None:
    first = client.get("/api/chapters/sound")
    again = client.get("/api/chapters/sound", headers={"If-None-Match": first.headers["etag"]})
    assert again.status_code == 304


def test_the_sample_pdf_opens_the_prepared_chapter(client: TestClient) -> None:
    pdf = Path(__file__).parents[2] / "content" / "sound" / "sound-chapter.pdf"
    assert upload(client, pdf.read_bytes()) == {"chapter": "sound", "job": None, "already": True}


def test_an_uploaded_chapter_opens_without_ai_and_stays_private(client: TestClient, textbook: bytes) -> None:
    added = upload(client, textbook)
    assert added["job"] is None and not added["already"]
    pack = client.get(f"/api/chapters/{added['chapter']}").json()
    assert pack["title"]["en"] == "Matter Around Us"
    assert pack["origin"] == "basic" and not pack["published"]
    assert added["chapter"] not in [c["id"] for c in client.get("/api/chapters").json()]
    assert upload(client, textbook, "again.pdf")["already"] is True


@pytest.mark.parametrize(("data", "status"), [(b"", 422), (b"hello", 422), (b"%PDF-1.4 broken", 422), (b"0" * (16 * 1024 * 1024), 413)])
def test_bad_uploads_get_a_plain_reason(client: TestClient, data: bytes, status: int) -> None:
    response = client.post("/api/chapters", files={"file": ("x.pdf", data)})
    assert response.status_code == status
    assert response.json()["detail"].endswith(".")


def test_too_many_uploads_are_slowed_down(client: TestClient) -> None:
    codes = [client.post("/api/chapters", files={"file": ("x.pdf", b"nope")}).status_code for _ in range(14)]
    assert codes[-1] == 429


def test_students_see_machine_telugu_only_after_approval(client: TestClient, textbook: bytes) -> None:
    chapter = upload(client, textbook)["chapter"]
    lines = [{"standard": "", "simple": "", "te": "పదార్థం అంటే ద్రవ్యరాశి ఉన్నది."}, {"standard": "", "simple": "", "te": "ప్రతిదీ పదార్థమే."}]
    base = f"/api/teacher/chapters/{chapter}"
    client.patch(f"{base}/items/p1", json={"change": {"lines": lines}, "approve": False})

    seen = client.get(f"/api/chapters/{chapter}").json()
    assert seen["held_back"] is True
    assert "పదార్థం" not in str(seen["sections"][0]["blocks"][0])
    assert client.post(f"{base}/publish", json={"published": True}).status_code == 409

    client.post(f"{base}/approve", json={"targets": ["p1"]})
    stories = [s["id"] for s in client.get(base).json()["stories"]]
    assert stories and client.get(f"/api/chapters/{chapter}").json()["stories"] == [], "no child sees an unchecked story"
    client.post(f"{base}/approve", json={"targets": stories})
    assert len(client.get(f"/api/chapters/{chapter}").json()["stories"]) == len(stories)
    seen = client.get(f"/api/chapters/{chapter}").json()
    assert "పదార్థం" in str(seen["sections"][0]["blocks"][0])
    assert client.post(f"{base}/publish", json={"published": True}).json()["published"] is True
    assert chapter in [c["id"] for c in client.get("/api/chapters").json()]


def test_one_correction_reaches_every_reader(client: TestClient, settings: Settings) -> None:
    fixed = {"meaning_te": "సరిచేసిన అర్థం"}
    client.patch("/api/teacher/chapters/sound/items/t.echo", json={"change": fixed})
    pack = client.get("/api/chapters/sound").json()
    assert pack["glossary"]["echo"]["meaning_te"] == "సరిచేసిన అర్థం"
    assert pack["glossary"]["echo"]["en"] == "echo", "other fields stay"
    assert "t.echo" not in pack["audio"], "the old recording no longer matches"

    after_restart = TestClient(create_app(settings))
    assert after_restart.get("/api/chapters/sound").json()["glossary"]["echo"]["meaning_te"] == "సరిచేసిన అర్థం"


def test_corrections_cannot_break_a_chapter(client: TestClient) -> None:
    base = "/api/teacher/chapters/sound/items"
    broken = {"en": {"stem": "?", "options": ["one"], "why": ""}}
    assert client.patch(f"{base}/q1", json={"change": broken}).status_code == 422
    assert client.patch(f"{base}/nothing", json={"change": {}}).status_code == 404
    assert client.patch(f"{base}/p1", json={"change": {"id": "../../x", "original": "changed"}}).status_code == 200
    first = client.get("/api/chapters/sound").json()["sections"][0]["blocks"][0]
    assert first["id"] == "p1" and first["original"].startswith("Have you ever")


def test_an_unanswered_doubt_comes_back_as_an_answer(client: TestClient) -> None:
    for _ in range(3):
        assert client.post("/api/doubts", json={"chapter": "sound", "text": "  reverberation   ante enti "}).status_code == 201
    [doubt] = client.get("/api/teacher/doubts").json()
    assert doubt["text"] == "reverberation ante enti" and doubt["count"] == 3
    assert set(doubt) == {"id", "chapter", "text", "count"}, "nothing about the student is kept"

    answer = {"para": "p7", "a_en": "Many echoes running together.", "a_te": "చాలా echoes కలిసిపోవడం."}
    assert client.post(f"/api/teacher/doubts/{doubt['id']}/answer", json=answer).status_code == 200
    added = client.get("/api/chapters/sound").json()["doubts"][-1]
    assert added["a"]["te"] == "చాలా echoes కలిసిపోవడం." and added["page"] == 3 and added["by"] == "teacher"
    assert client.get("/api/teacher/doubts").json() == []


def test_the_desk_is_locked_when_a_pin_is_set(settings: Settings) -> None:
    locked = TestClient(create_app(Settings(data=settings.data, web=settings.web, packs=settings.packs, teacher_pin="4821", service=None)))
    assert locked.get("/api/teacher/chapters").status_code == 401
    assert locked.get("/api/teacher/chapters", headers={"X-Teacher-Pin": "4821"}).status_code == 200
    codes = [locked.get("/api/teacher/chapters", headers={"X-Teacher-Pin": str(n)}).status_code for n in range(12)]
    assert codes[-1] == 429


def test_the_sample_cannot_be_deleted(client: TestClient, textbook: bytes) -> None:
    assert client.request("DELETE", "/api/teacher/chapters/sound").status_code == 409
    chapter = upload(client, textbook)["chapter"]
    assert client.request("DELETE", f"/api/teacher/chapters/{chapter}").json() == {"removed": True}
    assert client.get(f"/api/chapters/{chapter}").status_code == 404


def test_pages_are_served_safely(settings: Settings, tmp_path: Path) -> None:
    web = tmp_path / "web"
    (web / "assets").mkdir(parents=True)
    (web / "index.html").write_text("<p>app</p>")
    (tmp_path / "secret.txt").write_text("secret")
    site = TestClient(create_app(Settings(data=settings.data, web=web, packs=settings.packs, service=None)))
    assert site.get("/read/sound").text == "<p>app</p>"
    assert "frame-ancestors 'none'" in site.get("/").headers["content-security-policy"]
    assert site.get("/missing.js").status_code == 404
    assert "secret" not in site.get("/..%2Fsecret.txt").text
    assert site.get("/api/nothing").status_code == 404


def test_a_chapter_can_be_uploaded_for_another_language(client: TestClient, textbook: bytes) -> None:
    telugu = upload(client, textbook)
    response = client.post("/api/chapters", files={"file": ("matter.pdf", textbook)}, data={"language": "kn"})
    assert response.status_code == 201, response.text
    kannada = response.json()
    assert kannada["chapter"] != telugu["chapter"]
    pack = client.get(f"/api/chapters/{kannada['chapter']}").json()
    assert pack["language"] == "kn"
    # No Telugu reaches a reader who asked for Kannada.
    assert not any("\u0c00" <= c <= "\u0c7f" for c in client.get(f"/api/chapters/{kannada['chapter']}").text)


def test_a_language_bridge_does_not_offer_is_refused(client: TestClient, textbook: bytes) -> None:
    response = client.post("/api/chapters", files={"file": ("matter.pdf", textbook)}, data={"language": "xx"})
    assert response.status_code == 422
