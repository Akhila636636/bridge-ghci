from __future__ import annotations

import io
import json
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.config import ROOT, Service, Settings
from app.main import create_app
from app.model import Model

PARAGRAPHS = [
    "Matter is anything that has mass and takes up space. Every object around you is made of matter, and matter is made of tiny "
    "particles. In a solid the particles are packed close together, so a solid keeps its shape.",
    "In a liquid the particles can slide past one another. This is why a liquid takes the shape of its container. The density of "
    "water is 1000 kg per cubic metre at 4 degrees Celsius.",
    "Evaporation happens at the surface of a liquid at any temperature below its boiling point. Wet clothes dry because of "
    "evaporation. The rate of evaporation increases when the wind is strong.",
    "Diffusion is the movement of particles from a place where there are many to a place where there are few. Diffusion is faster "
    "in a gas than in a liquid, because the particles of a gas move more freely.",
]


def _wrap(page: canvas.Canvas, text: str, x: float, y: float, width: float, size: float = 11, font: str = "Times-Roman") -> float:
    line = ""
    for word in [*text.split(), None]:
        if word is None or page.stringWidth(f"{line} {word}", font, size) > width:
            page.setFont(font, size)
            page.drawString(x, y, line.strip())
            y -= size * 1.35
            line = ""
        line = f"{line} {word}"
    return y


def picture() -> Image.Image:
    image = Image.new("RGB", (400, 260), "white")
    draw = ImageDraw.Draw(image)
    draw.ellipse((40, 40, 200, 200), outline="black", width=6)
    draw.rectangle((230, 60, 370, 190), fill="grey")
    return image


@pytest.fixture
def textbook() -> bytes:
    """A plain three-page chapter with a title, headings, a running header, page numbers and a figure."""
    out = io.BytesIO()
    page = canvas.Canvas(out, pagesize=A4)
    for number in range(1, 4):
        page.setFont("Helvetica", 9)
        page.drawString(70, 805, "Science for Class 9")
        page.drawCentredString(297, 30, str(number))
        y = 760.0
        if number == 1:
            page.setFont("Helvetica-Bold", 26)
            page.drawString(70, y, "Matter Around Us")
            y -= 50
        page.setFont("Helvetica-Bold", 15)
        page.drawString(70, y, f"{number}. {['What matter is', 'Drying and boiling', 'Mixing'][number - 1]}")
        y -= 28
        for text in {1: PARAGRAPHS[:2], 2: PARAGRAPHS[2:3], 3: PARAGRAPHS[3:]}[number]:
            y = _wrap(page, text, 70, y, 450) - 12
        if number == 2:
            page.drawImage(ImageReader(picture()), 150, y - 190, 260, 170)
            _wrap(page, "Fig. 2.1: Water drying from a plate.", 150, y - 208, 300, 9)
        page.showPage()
    page.save()
    return out.getvalue()


@pytest.fixture
def two_columns() -> bytes:
    out = io.BytesIO()
    page = canvas.Canvas(out, pagesize=A4)
    page.setFont("Helvetica-Bold", 24)
    page.drawString(50, 780, "States of Matter")
    y = 740.0
    for text in PARAGRAPHS[:2]:
        y = _wrap(page, text, 50, y, 230) - 12
    y = 740.0
    for text in PARAGRAPHS[2:]:
        y = _wrap(page, text, 315, y, 230) - 12
    page.save()
    return out.getvalue()


@pytest.fixture
def photo(textbook: bytes) -> bytes:
    import pypdfium2 as pdfium

    page = pdfium.PdfDocument(textbook)[0].render(scale=2.4).to_pil()
    out = io.BytesIO()
    page.rotate(0.4, fillcolor="white").save(out, "JPEG", quality=70)
    return out.getvalue()


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(data=tmp_path, web=tmp_path / "none", packs=ROOT / "web" / "public" / "packs", teacher_pin="", service=None)


@pytest.fixture
def client(settings: Settings) -> TestClient:
    return TestClient(create_app(settings))


def fake_model(answer: Callable[[dict[str, object]], httpx.Response | dict[str, object]]) -> Model:
    """A model service that replies with whatever `answer` returns."""

    def handle(request: httpx.Request) -> httpx.Response:
        if request.method == "GET":
            return httpx.Response(200, json={"data": [{"id": "test-model"}]})
        reply = answer(json.loads(request.content))
        if isinstance(reply, httpx.Response):
            return reply
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reply, ensure_ascii=False)}}]})

    return Model(Service("ollama", "http://model.test/v1", "test-model"), transport=httpx.MockTransport(handle), wait=0)
