import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from pypdf import PdfReader, PdfWriter

from app import basic, extract
from app.config import Settings
from app.glossary import load, plain
from app.schemas import FigureBlock, TextBlock

from .conftest import PARAGRAPHS


def build(data: bytes) -> basic.Pack:
    return basic.build(extract.read_file(data, 40), "test", load(Settings().glossary), "my_chapter.pdf")


def test_finds_title_sections_paragraphs_and_pages(textbook: bytes) -> None:
    pack = build(textbook)
    assert pack.title.en == "Matter Around Us"
    assert [s.title.en for s in pack.sections] == ["What matter is", "Drying and boiling", "Mixing"]
    assert [plain(b.original, pack.glossary) for b in pack.texts()] == PARAGRAPHS
    assert [b.page for b in pack.texts()] == [1, 1, 2, 3]


def test_drops_headers_and_page_numbers(textbook: bytes) -> None:
    text = " ".join(b.original for b in build(textbook).texts())
    assert "Science for Class 9" not in text


def test_keeps_the_figure_with_its_caption(textbook: bytes) -> None:
    [figure] = build(textbook).figures()
    assert isinstance(figure, FigureBlock)
    assert figure.page == 2
    assert figure.title.en == "Water drying from a plate"
    assert figure.image and figure.image.startswith("data:image/webp;base64,")


def test_reads_two_columns_in_order(two_columns: bytes) -> None:
    pack = build(two_columns)
    assert [plain(b.original, pack.glossary) for b in pack.texts()] == PARAGRAPHS


def test_marks_science_words_once_and_not_everyday_words(textbook: bytes) -> None:
    pack = build(textbook)
    text = " ".join(b.original for b in pack.texts())
    assert "[[evaporation|" in text.lower()
    assert "matter" not in pack.glossary
    third = pack.texts()[2]
    assert third.original.lower().count("[[evaporation") == 1


def test_makes_questions_in_both_languages_without_ai(textbook: bytes) -> None:
    pack = build(textbook)
    questions = [q for s in pack.sections for q in s.questions]
    assert questions
    for question in questions:
        assert question.by == "glossary"
        assert len(question.en.options) == len(question.te.options) == 4
        assert len(set(question.en.options)) == 4
    assert questions == [q for s in build(textbook).sections for q in s.questions], "the same file gives the same questions"


def test_sentences_match_the_app() -> None:
    assert basic.sentences("It is 1.5 m deep. Is it? Yes!") == ["It is 1.5 m deep.", "Is it?", "Yes!"]


@pytest.mark.skipif(not extract.can_ocr(), reason="Tesseract is not installed")
def test_reads_a_photo(photo: bytes) -> None:
    pack = build(photo)
    text = " ".join(b.original for b in pack.texts())
    assert "particles are packed close together" in " ".join(plain(text, pack.glossary).split())
    assert all(isinstance(b, TextBlock) for s in pack.sections for b in s.blocks)


@pytest.mark.skipif(not extract.can_ocr(), reason="Tesseract is not installed")
def test_reads_a_scanned_pdf(photo: bytes) -> None:
    out = io.BytesIO()
    Image.open(io.BytesIO(photo)).save(out, "PDF")
    assert build(out.getvalue()).texts()


def locked(data: bytes) -> bytes:
    writer = PdfWriter(clone_from=PdfReader(io.BytesIO(data)))
    writer.encrypt("secret")
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def test_says_what_is_wrong_with_a_bad_file(textbook: bytes) -> None:
    blank = io.BytesIO()
    Image.new("RGB", (800, 1000), "white").save(blank, "PNG")
    cases = {
        b"%PDF-1.7 this is not really a pdf": "damaged",
        b"PK\x03\x04 a zip file": "PDF, JPG, PNG and WebP",
        textbook[: len(textbook) // 3]: "damaged",
        locked(textbook): "password",
    }
    if extract.can_ocr():
        cases[blank.getvalue()] = "could not find printed English text"
    for data, words in cases.items():
        with pytest.raises(extract.CannotRead, match=words):
            extract.read_file(data, 40)


def test_refuses_a_whole_book(textbook: bytes) -> None:
    with pytest.raises(extract.CannotRead, match="up to 2 pages"):
        extract.read_file(textbook, 2)


def test_cuts_out_drawings_and_tables_with_their_words() -> None:
    pdf = Path(__file__).parents[2] / "content" / "sound" / "sound-chapter.pdf"
    chapter = extract.read_file(pdf.read_bytes(), 40)
    figures = [i for i in chapter.items if i.kind == "figure"]
    assert len(figures) == 5 and all(f.image for f in figures)
    assert "Aluminium 6 420" in figures[1].words, "a table's rows stay readable"
    assert figures[3].words == ["high frequency low frequency"], "two drawings side by side are one figure"
    prose = " ".join(i.text for i in chapter.items if i.kind != "figure")
    assert "Aluminium" not in prose and "sound going down" not in prose
    headings = [i.text for i in chapter.items if i.kind == "heading"]
    names = [h.split(". ")[1] for h in headings]
    assert names == ["What is sound?", "How fast is sound?", "Echoes and sonar", "Pitch and loudness", "Sounds we cannot hear"]


def test_a_new_chapter_knows_the_words_of_a_prepared_one(client: TestClient) -> None:
    pdf = (Path(__file__).parents[2] / "content" / "sound" / "sound-chapter.pdf").read_bytes() + b"\n% another copy\n"
    chapter = client.post("/api/chapters", files={"file": ("c.pdf", pdf)}).json()["chapter"]
    pack = client.get(f"/api/chapters/{chapter}").json()
    assert pack["glossary"]["echo"]["te"] == "ప్రతిధ్వని"
    assert all(s["questions"] for s in pack["sections"])
