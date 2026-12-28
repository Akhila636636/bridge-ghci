"""Typeset the sample chapter as an ordinary textbook PDF.

It exists so that judges can try the upload with a file they are free to share.
"""
from __future__ import annotations

import math
from collections.abc import Callable
from pathlib import Path

from reportlab.graphics.shapes import Circle, Drawing, Line, Polygon, PolyLine, Rect, String
from reportlab.lib.colors import HexColor, black
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table

GREY, PALE = HexColor("#555555"), HexColor("#dddddd")
BODY = ParagraphStyle("body", fontName="Times-Roman", fontSize=11.5, leading=17, spaceAfter=9)
HEAD = ParagraphStyle("head", fontName="Helvetica-Bold", fontSize=17, leading=22, spaceBefore=6, spaceAfter=9)
TITLE = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=30, leading=36, spaceAfter=14)
CAPTION = ParagraphStyle("caption", fontName="Helvetica", fontSize=9.5, leading=13, textColor=GREY, spaceAfter=12)
SMALL = ParagraphStyle("small", fontName="Helvetica", fontSize=8.5, leading=12, textColor=GREY)
WIDTH = 460


def compression() -> Drawing:
    drawing = Drawing(WIDTH, 90)
    for column in range(100):
        x = 40 + column * 4.1
        x += 6 * math.sin(column / 100 * 2 * math.pi * 5)
        for row in range(9):
            drawing.add(Circle(x, 14 + row * 8, 1.1, fillColor=black, strokeColor=None))
    drawing.add(Rect(6, 10, 4, 70, fillColor=GREY, strokeColor=None))
    drawing.add(Rect(18, 10, 4, 70, fillColor=GREY, strokeColor=None))
    return drawing


def sonar() -> Drawing:
    drawing = Drawing(WIDTH, 150)
    drawing.add(Line(0, 125, WIDTH, 125, strokeColor=GREY))
    drawing.add(Polygon([190, 125, 270, 125, 258, 112, 202, 112], fillColor=GREY, strokeColor=None))
    drawing.add(Rect(0, 0, WIDTH, 14, fillColor=PALE, strokeColor=None))
    for x, label in ((215, "sound going down"), (245, "echo coming back")):
        drawing.add(Line(x, 108, x, 18, strokeColor=black, strokeDashArray=[3, 3]))
        drawing.add(String(x + 8 if x > 230 else x - 92, 60, label, fontSize=9, fontName="Helvetica"))
    return drawing


def waves() -> Drawing:
    drawing = Drawing(WIDTH, 100)
    for left, count, height, label in ((0, 5, 32, "high frequency"), (240, 2, 32, "low frequency")):
        points = [(left + i, 55 + height * math.sin(i / 200 * 2 * math.pi * count)) for i in range(201)]
        drawing.add(PolyLine([c for point in points for c in point], strokeColor=black, strokeWidth=1.2))
        drawing.add(String(left + 60, 6, label, fontSize=9, fontName="Helvetica"))
    return drawing


def grid(rows: list[list[str]]) -> Table:
    return Table(rows, colWidths=[150] + [110] * (len(rows[0]) - 1), hAlign="LEFT", style=[
        ("FONT", (0, 0), (-1, -1), "Helvetica", 10), ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 10),
        ("GRID", (0, 0), (-1, -1), 0.5, GREY), ("BACKGROUND", (0, 0), (-1, 0), PALE)])


def number(value: float) -> str:
    return f"{value:,}".replace(",", " ")


def figure(block: dict):
    name = block["figure"]
    if name == "race":
        return grid([["Substance", "Speed (m per s)"], *([d["en"].replace("°", " degrees "), number(d["value"])] for d in block["data"])])
    if name == "ranges":
        return grid([["Animal", "Lowest (Hz)", "Highest (Hz)"],
                     *([d["en"], number(d["low"]), number(d["high"])] for d in block["data"])])
    return {"compression": compression, "sonar": sonar, "wavelab": waves}[name]()


def print_chapter(pack: dict, target: Path, plain: Callable[[str], str]) -> None:
    source = pack["source"]

    def footer(canvas, doc) -> None:
        canvas.setFont("Helvetica", 9)
        canvas.setFillColor(GREY)
        canvas.drawString(25 * mm, 14 * mm, f"{pack['title']['en']}, adapted from Siyavula, {source['licence']}")
        canvas.drawRightString(A4[0] - 25 * mm, 14 * mm, str(doc.page))

    story: list = [Paragraph(pack["title"]["en"], TITLE)]
    for index, section in enumerate(pack["sections"], 1):
        if index > 1:
            story.append(PageBreak())
        story.append(Paragraph(f"{index}. {section['title']['en']}", HEAD))
        for block in section["blocks"]:
            if block["kind"] == "figure":
                story.append(KeepTogether([Spacer(1, 4), figure(block), Spacer(1, 4),
                                           Paragraph(f"Figure: {block['title']['en'].rstrip('?')}. {block['caption']['en']}", CAPTION)]))
            else:
                story.append(Paragraph(plain(block["original"]), BODY))
    story += [Spacer(1, 18), Paragraph(
        f"Source: {source['title']}, by {source['author']}. {source['url']}. Licence {source['licence']}, "
        f"{source['licence_url']}. Changes: {source['changes']}", SMALL)]

    SimpleDocTemplate(str(target), pagesize=A4, leftMargin=25 * mm, rightMargin=25 * mm, topMargin=22 * mm,
                      bottomMargin=24 * mm, title=pack["title"]["en"], author=source["author"], invariant=1).build(
        story, onFirstPage=footer, onLaterPages=footer)



