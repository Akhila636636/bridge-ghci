"""Writing with a model, using a stand-in for the service. The real models are not called here."""

import time

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.config import Settings, pick_service
from app.main import create_app
from app.model import ModelError
from app.quality import check_block
from app.schemas import Line, Pack, TextBlock
from app.write import _link

from .conftest import fake_model
from .test_api import upload

QUESTION = {"stem": "What is it?", "options": ["Right one", "Wrong one", "Wrong two", "Wrong three"], "why": "Because."}


def good_replies(body: dict) -> dict:
    shape = body["response_format"]["json_schema"]["name"]
    prompt = body["messages"][1]["content"]
    if isinstance(prompt, list):
        assert prompt[1]["image_url"]["url"].startswith("data:image/webp;base64,")
    if shape == "TitleReply":
        return {"titles": ["శీర్షిక"] * int(prompt.split()[2])}
    if shape == "ParagraphReply":
        term = {"en": "container", "script": "కంటైనర్", "te": "పాత్ర", "roman": "paatra", "meaning_te": "వస్తువులు ఉంచేది", "meaning_en": "It holds things."}
        line = {
            "standard": "A container at 4 degrees holds 1000 kg.",
            "simple": "It is 4 degrees and 1000 kg.",
            "te": "అది 4 degrees దగ్గర 1000 kg ఉంచుతుంది.",
        }
        return {"lines": [line], "gist": "ఒక ముఖ్య విషయం.", "terms": [term]}
    if shape == "QuestionReply":
        paragraph = prompt.split('id="')[1].split('"')[0]
        return {"questions": [{"paragraph": paragraph, "en": QUESTION, "te": QUESTION}] * 4}
    if shape == "ExampleReply":
        paragraph = prompt.split('id="')[1].split('"')[0]
        return {
            "examples": [
                {
                    "paragraph": paragraph,
                    "problem_en": "How far is the container?",
                    "problem_te": "కంటైనర్ ఎంత దూరంలో ఉంది?",
                    "steps_en": ["Distance is speed times time."],
                    "steps_te": ["దూరం = వేగం × సమయం."],
                    "answer": "The container is 343 metres away.",
                }
            ]
        }
    if shape == "StoryReply":
        return {"stories": [{"level": 2, "title": "గంట", "lines": ["గంట గాలి", "గంట చెవి"]}]}
    if shape == "DoubtReply":
        paragraph = prompt.split('id="')[1].split('"')[0]
        one = {"question_en": "Why?", "question_te": "ఎందుకు?", "other_ways": ["enduku"], "answer_te": "అందుకే.", "answer_en": "Because."}
        return {"doubts": [{"paragraph": paragraph, **one}, {"paragraph": "p99", **one}]}
    return {"title_te": "బొమ్మ", "caption_te": "వివరణ", "description_en": "A plate.", "description_te": "ఒక పళ్లెం."}


def finish(client: TestClient, job: dict) -> dict:
    for _ in range(200):
        state = client.get(f"/api/jobs/{job['id']}").json()
        if state["state"] != "working":
            return state
        time.sleep(0.02)
    raise AssertionError("the job did not finish")


def desk(settings: Settings, answer) -> TestClient:
    return TestClient(create_app(settings, fake_model(answer)))


def test_writes_a_whole_pack_and_holds_it_for_the_teacher(settings: Settings, textbook: bytes) -> None:
    client = desk(settings, good_replies)
    added = upload(client, textbook)
    assert finish(client, added["job"])["state"] == "done"

    pack = client.get(f"/api/teacher/chapters/{added['chapter']}").json()
    assert pack["origin"] == "generated" and pack["written_by"] == "test-model through ollama"
    assert all(b["lines"][0]["te"] for s in pack["sections"] for b in s["blocks"] if b["kind"] == "para")
    assert all(len(s["questions"]) == 4 for s in pack["sections"])
    assert all(d["para"] != "p99" for d in pack["doubts"]), "answers without a source are dropped"
    assert pack["glossary"]["container"]["te"] == "పాత్ర"

    student = client.get(f"/api/chapters/{added['chapter']}").json()
    assert student["held_back"] is True
    assert "ముఖ్య" not in str(student["sections"])
    assert not any(s["questions"] for s in student["sections"])


def test_one_bad_paragraph_does_not_lose_the_chapter(settings: Settings, textbook: bytes) -> None:
    broken = {"on": True}

    def sometimes(body: dict) -> dict:
        if (
            broken["on"]
            and "Evaporation happens" in str(body["messages"][1]["content"])
            and body["response_format"]["json_schema"]["name"] == "ParagraphReply"
        ):
            return {"nonsense": 1}
        return good_replies(body)

    client = desk(settings, sometimes)
    added = upload(client, textbook)
    state = finish(client, added["job"])
    assert state["state"] == "done" and "Page 2, paragraph 3" in state["detail"]

    broken["on"] = False
    again = client.post(f"/api/teacher/chapters/{added['chapter']}/write").json()
    assert finish(client, again)["detail"] == ""


def test_a_dead_service_is_reported_in_plain_words(settings: Settings, textbook: bytes) -> None:
    client = desk(settings, lambda _: httpx.Response(401))
    added = upload(client, textbook)
    state = finish(client, added["job"])
    assert state["state"] == "failed" and "did not accept the key" in state["detail"]
    assert client.get(f"/api/chapters/{added['chapter']}").status_code == 200, "the chapter is still readable"


class Shape(BaseModel):
    word: str


def test_retries_when_busy_then_succeeds() -> None:
    replies = iter([httpx.Response(429, headers={"retry-after": "0"}), httpx.Response(503), {"word": "ok"}])
    assert fake_model(lambda _: next(replies)).ask("s", "p", Shape).word == "ok"


def test_repairs_one_bad_reply_and_gives_up_after_two() -> None:
    replies = iter([{"wrong": 1}, {"word": "ok"}])
    assert fake_model(lambda _: next(replies)).ask("s", "p", Shape).word == "ok"
    with pytest.raises(ModelError):
        fake_model(lambda _: {"wrong": 1}).ask("s", "p", Shape)


def test_falls_back_when_a_service_has_no_schema_support() -> None:
    kinds = []

    def picky(body: dict) -> httpx.Response | dict:
        kinds.append(body["response_format"]["type"])
        return httpx.Response(400) if kinds[-1] == "json_schema" else {"word": "ok"}

    assert fake_model(picky).ask("s", "p", Shape).word == "ok"
    assert kinds == ["json_schema", "json_object"]


def test_reads_json_out_of_a_chatty_reply() -> None:
    text = '<think>hmm {"word": "no"}</think>Here it is:\n```json\n{"word": "ok"}\n```'
    reply = httpx.Response(200, json={"choices": [{"message": {"content": text}}]})
    assert fake_model(lambda _: reply).ask("s", "p", Shape).word == "ok"


def test_warns_about_lost_numbers_and_missing_telugu(client: TestClient) -> None:
    pack = Pack.model_validate(client.get("/api/chapters/sound").json())
    block = TextBlock(
        id="x", page=1, original="It is 300 m away.", lines=[Line(standard="It is 300 m away.", simple="It is far.", te="It is 400 m away.")]
    )
    notes = " ".join(check_block(block, pack))
    assert "simple English leaves out 300" in notes
    assert "Telugu has 400, which is not in the book" in notes
    assert "mostly English" in notes


def test_the_sample_chapter_passes_its_own_checks(client: TestClient) -> None:
    pack = client.get("/api/teacher/chapters/sound").json()
    assert pack["warnings"] == {}


def test_links_words_inside_telugu(client: TestClient) -> None:
    pack = Pack.model_validate(client.get("/api/chapters/sound").json())
    assert _link("దీన్ని compression అంటారు. compression లో", pack.glossary) == "దీన్ని [[compression|compression]] అంటారు. compression లో"


def test_picks_a_service_from_the_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("GEMINI_API_KEY", "GROQ_API_KEY", "SARVAM_API_KEY", "BRIDGE_AI", "BRIDGE_AI_MODEL"):
        monkeypatch.delenv(name, raising=False)
    assert (local := pick_service()) and local.name == "ollama"
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    assert (hosted := pick_service()) and hosted.name == "gemini" and hosted.key == "k"
    monkeypatch.setenv("BRIDGE_AI", "off")
    assert pick_service() is None


def test_worked_examples_and_stories_stay_hidden_until_a_teacher_approves(settings: Settings, textbook: bytes) -> None:
    client = desk(settings, good_replies)
    added = upload(client, textbook)
    assert finish(client, added["job"])["state"] == "done"
    chapter = added["chapter"]

    teacher = client.get(f"/api/teacher/chapters/{chapter}").json()
    examples = [e["id"] for s in teacher["sections"] for e in s["examples"]]
    stories = [s["id"] for s in teacher["stories"]]
    assert len(examples) == len(teacher["sections"]) and stories
    assert all(s["examples"] == [] for s in client.get(f"/api/chapters/{chapter}").json()["sections"])
    assert client.get(f"/api/chapters/{chapter}").json()["stories"] == []

    client.post(f"/api/teacher/chapters/{chapter}/approve", json={"targets": [*examples, *stories]})
    student = client.get(f"/api/chapters/{chapter}").json()
    assert all(len(s["examples"]) == 1 for s in student["sections"])
    assert [s["id"] for s in student["stories"]] == stories
