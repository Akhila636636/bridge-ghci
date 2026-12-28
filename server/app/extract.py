"""Turn a PDF or a photo into sections, paragraphs, figures and page numbers.

There is no AI in this file. Every word a student later sees as "Original" is a
word that was on the page, which is what lets Bridge quote a page number.
"""

from __future__ import annotations

import io
import itertools
import logging
import re
import statistics
import threading
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Literal

import pdfplumber
import pypdfium2 as pdfium
from PIL import Image, ImageOps, UnidentifiedImageError

from . import sarvam

#: PDFium is not safe to use from two threads at once.
PDFIUM = threading.Lock()
log = logging.getLogger("bridge")

CAPTION = re.compile(r"^\s*(fig(ure)?|table|chart|diagram)\b[\s.:]*\d*(\.\d+)*", re.IGNORECASE)
ENDS = re.compile(r"[.!?:;”\"')\]]\s*$")
NUMBERED = re.compile(r"^\s*(\d{1,2}(\.\d{1,2})*)[.)]?\s+[A-Z]")


class CannotRead(Exception):
    """Something the person who uploaded the file can act on."""


@dataclass
class Item:
    kind: Literal["heading", "para", "figure"]
    page: int
    text: str = ""
    image: bytes | None = None
    #: Words printed inside a figure or a table, for someone who cannot see it.
    words: list[str] = field(default_factory=list)
    #: A table's cells, row by row, when the figure is a table.
    rows: list[list[str]] = field(default_factory=list)
    top: float = 0
    column: int = 0


@dataclass
class Chapter:
    title: str
    pages: int
    items: list[Item] = field(default_factory=list)


@dataclass
class _Line:
    text: str
    size: float
    bold: bool
    x0: float
    x1: float
    top: float
    bottom: float
    page: int
    column: int = 0


def read_file(data: bytes, max_pages: int) -> Chapter:
    if data[:5] == b"%PDF-" or b"%PDF-" in data[:1024]:
        return read_pdf(data, max_pages)
    return read_photo(data)


# --- PDF -----------------------------------------------------------------


def read_pdf(data: bytes, max_pages: int) -> Chapter:
    try:
        book = pdfplumber.open(io.BytesIO(data))
        count = len(book.pages)
    except Exception as error:
        if "assword" in f"{type(error).__name__} {error!r}":
            raise CannotRead("This PDF is locked with a password. Save a copy without the password and try again.") from error
        raise CannotRead("This PDF is damaged and could not be opened. Download it again and retry.") from error
    with book:
        if count == 0:
            raise CannotRead("This PDF has no pages.")
        if count > max_pages:
            raise CannotRead(f"This PDF has {count} pages. Add one chapter at a time, up to {max_pages} pages.")
        lines: list[_Line] = []
        figures: list[Item] = []
        for number, page in enumerate(book.pages, 1):
            mine = _lines(page, number)
            inside, found = _pictures(page, number, data, mine)
            lines += [line for line in mine if id(line) not in inside]
            figures += found
            page.close()
    if sum(len(line.text) for line in lines) < 60 * count:
        return _scanned(data, count)
    return _build(_drop_repeats(lines, count), figures, count)


def _lines(page: Any, number: int) -> list[_Line]:
    words = page.extract_words(extra_attrs=["size", "fontname"], use_text_flow=False, keep_blank_chars=False, x_tolerance_ratio=0.15)
    if not words:
        return []
    split = _gutter(words, float(page.width))
    out: list[_Line] = []
    for column in (0, 1) if split else (0,):
        mine = [w for w in words if not split or (w["x0"] >= split) == bool(column)]
        mine.sort(key=lambda w: (round(w["bottom"]), w["x0"]))
        row: list[dict[str, Any]] = []
        for word in [*mine, None]:
            if word is not None and row and abs(word["bottom"] - row[-1]["bottom"]) <= max(3.0, row[-1]["size"] * 0.35):
                row.append(word)
                continue
            if row:
                row.sort(key=lambda w: w["x0"])
                out.append(
                    _Line(
                        text=" ".join(w["text"] for w in row),
                        size=round(statistics.median(w["size"] for w in row), 1),
                        bold=sum("bold" in w["fontname"].lower() or "black" in w["fontname"].lower() for w in row) * 2 > len(row),
                        x0=row[0]["x0"],
                        x1=row[-1]["x1"],
                        top=min(w["top"] for w in row),
                        bottom=max(w["bottom"] for w in row),
                        page=number,
                        column=column,
                    )
                )
            row = [word] if word is not None else []
    return out


def _gutter(words: list[dict[str, Any]], width: float) -> float | None:
    """Find the empty strip between two columns, if the page has one."""
    if len(words) < 80:
        return None
    middle = list(range(int(width * 0.42), int(width * 0.58), 2))
    crossing = {x: sum(w["x0"] < x < w["x1"] for w in words) for x in middle}
    best = min(crossing, key=lambda x: (crossing[x], abs(x - width / 2)))
    left = sum(w["x1"] <= best for w in words)
    right = sum(w["x0"] >= best for w in words)
    clear = crossing[best] <= len(words) * 0.01
    return float(best) if clear and min(left, right) > len(words) * 0.25 else None


def _drop_repeats(lines: list[_Line], pages: int) -> list[_Line]:
    """Remove running headers, footers and page numbers."""

    def shape(line: _Line) -> tuple[str, int]:
        return re.sub(r"\d+", "#", line.text.strip().lower()), round(line.top / 12)

    seen: dict[tuple[str, int], set[int]] = {}
    for line in lines:
        seen.setdefault(shape(line), set()).add(line.page)
    keep = []
    for line in lines:
        repeated = pages >= 3 and len(seen[shape(line)]) >= max(3, pages // 2)
        if repeated or re.fullmatch(r"\W*(page\s*)?\d{1,4}\W*", line.text.strip(), re.IGNORECASE):
            continue
        keep.append(line)
    return keep


Box = tuple[float, float, float, float]


def _clusters(page: Any) -> list[tuple[Box, int]]:
    """Join the shapes and pictures on a page that touch each other. Returns each group with its number of parts."""
    width, height = float(page.width), float(page.height)
    boxes: list[tuple[Box, int]] = []
    for shape in [*page.images, *page.rects, *page.curves, *page.lines]:
        x0, x1 = sorted((min(max(float(shape["x0"]), 0), width), min(max(float(shape["x1"]), 0), width)))
        top, bottom = sorted((min(max(float(shape["top"]), 0), height), min(max(float(shape["bottom"]), 0), height)))
        if (x1 - x0) * (bottom - top) < width * height * 0.7:  # a page background is not a figure
            boxes.append(((x0, top, x1, bottom), 1))
    if len(boxes) > 6000:
        boxes = [b for b in boxes if (b[0][2] - b[0][0]) + (b[0][3] - b[0][1]) > 6][:6000]
    near = 9.0
    boxes.sort(key=lambda entry: entry[0][1])
    joined = True
    while joined:
        joined = False
        groups: list[tuple[Box, int]] = []
        for box, parts in boxes:
            for i, (other, count) in enumerate(groups):
                if box[0] <= other[2] + near and other[0] <= box[2] + near and box[1] <= other[3] + near and other[1] <= box[3] + near:
                    merged = (min(box[0], other[0]), min(box[1], other[1]), max(box[2], other[2]), max(box[3], other[3]))
                    groups[i] = (merged, count + parts)
                    joined = True
                    break
            else:
                groups.append((box, parts))
        boxes = groups
    return boxes


def _pictures(page: Any, number: int, data: bytes, lines: list[_Line]) -> tuple[set[int], list[Item]]:
    """Cut out drawings, photos and tables. Returns the text lines that belong inside them, and the figures."""
    kept: list[tuple[Box, list[_Line]]] = []
    for (x0, top, x1, bottom), parts in _clusters(page):
        if x1 - x0 < 60 or bottom - top < 36 or (x1 - x0) * (bottom - top) < float(page.width) * float(page.height) * 0.01:
            continue
        inside = [ln for ln in lines if x0 - 4 <= (ln.x0 + ln.x1) / 2 <= x1 + 4 and top - 3 <= (ln.top + ln.bottom) / 2 <= bottom + 3]
        # A tinted box behind a paragraph is not a figure. Its lines are long and few shapes make it.
        prose = sum(len(ln.text) > 48 for ln in inside)
        if prose >= 2 and prose >= len(inside) * 0.4:
            continue
        drawn = any(
            len(c.get("pts") or ()) > 6 and float(c["width"]) > 60
            for c in page.curves
            if x0 - 1 <= float(c["x0"]) <= x1 + 1 and top - 1 <= float(c["top"]) <= bottom + 1
        )
        if parts < 3 and not drawn and not inside and not any(_same(image, (x0, top, x1, bottom)) for image in page.images):
            continue
        kept.append(((x0, top, x1, bottom), inside))
    if not kept:
        return set(), []
    kept = _beside(kept)
    usual = statistics.median(ln.size for ln in lines) if lines else 0
    for (x0, _, x1, bottom), inside in kept:
        # Small words just under a drawing are its labels.
        inside += [
            ln
            for ln in lines
            if ln.size < usual * 0.97
            and 0 <= ln.top - bottom < 18
            and x0 - 20 <= ln.x0
            and ln.x1 <= x1 + 20
            and len(ln.text) < 60
            and not CAPTION.match(ln.text)
        ]
    kept = sorted(kept, key=lambda entry: -(entry[0][2] - entry[0][0]) * (entry[0][3] - entry[0][1]))[:8]
    with PDFIUM:
        document = pdfium.PdfDocument(data)
        try:
            sheet = document[number - 1].render(scale=2).to_pil().convert("RGB")
        finally:
            document.close()
    used: set[int] = set()
    items = []
    for (x0, top, x1, bottom), inside in sorted(kept, key=lambda entry: entry[0][1]):
        edges = [(ln.x0, ln.top, ln.x1, ln.bottom) for ln in inside]
        left, upper = min([x0, *(e[0] for e in edges)]) - 5, min([top, *(e[1] for e in edges)]) - 5
        right, lower = max([x1, *(e[2] for e in edges)]) + 5, max([bottom, *(e[3] for e in edges)]) + 5
        crop = sheet.crop((int(max(0, left) * 2), int(max(0, upper) * 2), int(min(right * 2, sheet.width)), int(min(lower * 2, sheet.height))))
        column = 1 if any(ln.column for ln in lines) and x0 > float(page.width) * 0.42 else 0
        cells = _cells(page, (x0, top, x1, bottom))
        items.append(Item("figure", number, image=_webp(crop), words=[ln.text for ln in inside], rows=cells, top=top, column=column))
        used |= {id(ln) for ln in inside}
    return used, items


def _cells(page: Any, box: Box) -> list[list[str]]:
    """The rows of a ruled table inside a box, or nothing when it is a drawing."""
    x0, top, x1, bottom = box
    area = (max(0, x0 - 2), max(0, top - 2), min(float(page.width), x1 + 2), min(float(page.height), bottom + 2))
    for table in page.crop(area).extract_tables():
        rows = [[" ".join((cell or "").split())[:200] for cell in row] for row in table]
        rows = [row for row in rows if any(row)]
        if len(rows) >= 2 and len(rows[0]) >= 2 and sum(bool(c) for row in rows for c in row) >= len(rows) * len(rows[0]) * 0.6:
            return rows[:60]
    return []


def _beside(found: list[tuple[Box, list[_Line]]]) -> list[tuple[Box, list[_Line]]]:
    """Two drawings side by side, like a high note next to a low one, are one figure."""
    out: list[tuple[Box, list[_Line]]] = []
    for box, inside in sorted(found, key=lambda entry: entry[0][0]):
        for i, (other, words) in enumerate(out):
            shared = min(box[3], other[3]) - max(box[1], other[1])
            if shared > 0.6 * max(box[3] - box[1], other[3] - other[1]) and box[0] - other[2] < 70:
                out[i] = ((min(box[0], other[0]), min(box[1], other[1]), max(box[2], other[2]), max(box[3], other[3])), words + inside)
                break
        else:
            out.append((box, inside))
    return out


def _same(image: dict[str, Any], box: Box) -> bool:
    return abs(float(image["x0"]) - box[0]) < 12 and abs(float(image["top"]) - box[1]) < 12


def _webp(image: Image.Image) -> bytes:
    image.thumbnail((1200, 1200))
    out = io.BytesIO()
    image.save(out, "WEBP", quality=80)
    return out.getvalue()


def _build(lines: list[_Line], figures: list[Item], pages: int) -> Chapter:
    if not lines:
        raise CannotRead("We found no readable text in this file.")
    weight: Counter[float] = Counter()
    for line in lines:
        weight[line.size] += len(line.text)
    body = weight.most_common(1)[0][0]
    gaps = [
        b.top - a.bottom
        for a, b in itertools.pairwise(lines)
        if a.page == b.page and a.column == b.column and a.size == b.size == body and 0 <= b.top - a.bottom < body * 3
    ]
    usual = statistics.median(gaps) if gaps else body * 0.3

    def is_heading(line: _Line) -> bool:
        text = line.text.strip()
        if len(text) > 90 or len(text) < 3 or not re.search(r"[A-Za-z]{3}", text) or CAPTION.match(text) or "=" in text:
            return False
        if line.size >= body * 1.14:
            return True
        return line.bold and len(text) < 70 and not text.endswith((".", ",", ";")) and (NUMBERED.match(text) is not None or text[0].isupper())

    items: list[Item] = []
    sizes: list[float] = []
    current: list[_Line] = []

    def close() -> None:
        if current:
            text = _join([line.text for line in current])
            if re.search(r"[A-Za-z]{2}", text):
                items.append(Item("para", current[0].page, text, top=current[0].top, column=current[0].column))
                sizes.append(current[0].top)
            current.clear()

    previous: _Line | None = None
    heading: _Line | None = None
    for line in lines:
        if is_heading(line):
            near = heading and previous is heading and line.page == heading.page and abs(line.size - heading.size) < 0.6
            if near and items and items[-1].kind == "heading" and heading and line.top - heading.bottom < line.size:
                items[-1].text += " " + line.text.strip()
            else:
                close()
                items.append(Item("heading", line.page, line.text.strip(), top=line.top, column=line.column))
                sizes.append(line.size)
            heading = previous = line
            continue
        moved = previous is not None and (line.page != previous.page or line.column != previous.column)
        new = bool(current) and (
            (moved and ENDS.search(current[-1].text) is not None)
            or (
                not moved
                and previous is not None
                and (
                    line.top - previous.bottom > usual + body * 0.42
                    or (line.x0 - min(entry.x0 for entry in current) > body * 0.9 and ENDS.search(previous.text) is not None)
                    or CAPTION.match(line.text) is not None
                    or abs(line.size - previous.size) > body * 0.12
                )
            )
        )
        if new:
            close()
        current.append(line)
        previous = line
    close()

    title = _title(items, sizes)
    merged = _place_figures(items, figures)
    if not any(item.kind == "para" for item in merged):
        raise CannotRead("We found headings but no paragraphs in this file.")
    return Chapter(title, pages, merged)


def _title(items: list[Item], sizes: list[float]) -> str:
    """The largest heading near the front is the chapter's name, and is not a section."""
    front = [(size, -i) for i, (item, size) in enumerate(zip(items, sizes, strict=False)) if item.kind == "heading" and item.page <= 2]
    if not front:
        return ""
    size, index = max(front)
    others = [s for s, i in front if i != index]
    if others and size < max(others) * 1.12:
        return ""
    return items.pop(-index).text


def _join(parts: list[str]) -> str:
    text = ""
    for part in parts:
        part = part.strip()
        if text.endswith("-") and part[:1].islower():
            text = text[:-1] + part
        else:
            text = f"{text} {part}" if text else part
    for wrong, right in {"ﬁ": "fi", "ﬂ": "fl", "ﬀ": "ff", "ﬃ": "ffi", "ﬄ": "ffl", "\u00ad": "", "\u00a0": " "}.items():
        text = text.replace(wrong, right)
    text = re.sub(r"\(cid:\d+\)", "", text)
    return re.sub(r"\s+", " ", text).strip()


def _place_figures(items: list[Item], figures: list[Item]) -> list[Item]:
    """Give each figure its nearest caption, and put it where it stood on the page."""
    out = list(items)
    for figure in figures:
        captions = [i for i in out if i.kind == "para" and i.page == figure.page and CAPTION.match(i.text) and i.text]
        if captions:
            nearest = min(
                captions, key=lambda i: (i.column != figure.column, abs(i.top - figure.top) if i.top >= figure.top else (figure.top - i.top) * 2)
            )
            figure.text = nearest.text
            out.remove(nearest)
        before = (figure.page, figure.column, figure.top)
        at = next((n for n, item in enumerate(out) if (item.page, item.column, item.top) > before), len(out))
        out.insert(at, figure)
    return out


# --- Photos and scans ----------------------------------------------------


def can_ocr() -> bool:
    import pytesseract

    try:
        pytesseract.get_tesseract_version()
    except (pytesseract.TesseractNotFoundError, OSError):
        return False
    return True


def read_photo(data: bytes) -> Chapter:
    Image.MAX_IMAGE_PIXELS = 60_000_000
    try:
        image: Image.Image = Image.open(io.BytesIO(data))
        image.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError) as error:
        raise CannotRead("Bridge reads PDF, JPG, PNG and WebP files. This file is something else, or it is damaged.") from error
    if sarvam.ready() and (found := _by_sarvam(data, 1)):
        return found
    image = ImageOps.exif_transpose(image).convert("L")
    return _from_pages([image])


def _by_sarvam(data: bytes, count: int) -> Chapter | None:
    """Sarvam Vision's reading of the page, or nothing so that Tesseract gets its turn."""
    try:
        return from_markdown(sarvam.parse(data), count)
    except (sarvam.SarvamError, CannotRead):
        log.warning("Sarvam Vision could not read the page", exc_info=True)
        return None


def from_markdown(text: str, pages: int) -> Chapter:
    """Headings, paragraphs and tables, kept separate."""
    items: list[Item] = []
    for part in re.split(r"(<table.*?</table>)|\n\s*\n", text, flags=re.S):
        part = (part or "").strip()
        if not part or part.startswith("!["):
            continue
        if part.startswith("<table"):
            if rows := sarvam.table_rows(part):
                items.append(Item("figure", 1, rows=rows, words=[", ".join(row) for row in rows]))
        elif part.startswith("#"):
            first, _, rest = part.partition("\n")
            items.append(Item("heading", 1, first.lstrip("# ").strip()))
            if rest.strip():
                items.append(Item("para", 1, _join(rest.split("\n"))))
        elif len(re.findall(r"[A-Za-z]{2,}", part)) >= 4:
            items.append(Item("para", 1, _join(part.split("\n"))))
    if not any(item.kind == "para" for item in items):
        raise CannotRead("We could not find a full paragraph on this page.")
    title = items.pop(0).text if items[0].kind == "heading" else ""
    return Chapter(title, pages, items)


def _scanned(data: bytes, count: int) -> Chapter:
    if sarvam.ready() and count <= 20 and (found := _by_sarvam(data, count)):
        return found
    if not can_ocr():
        raise CannotRead("This PDF is made of pictures of pages. Reading those needs Tesseract, which is not installed here.")
    if count > 15:
        raise CannotRead("This PDF is made of pictures of pages. Add up to 15 such pages at a time.")
    with PDFIUM:
        document = pdfium.PdfDocument(data)
        try:
            pages = [page.render(scale=2.6).to_pil().convert("L") for page in document]
        finally:
            document.close()
    return _from_pages(pages)


def _from_pages(pages: list[Image.Image]) -> Chapter:
    import pytesseract

    if not can_ocr():
        raise CannotRead("Reading a photo needs Tesseract, which is not installed here. A PDF will work.")
    lines: list[_Line] = []
    for number, page in enumerate(pages, 1):
        page.thumbnail((2600, 3400))
        page = ImageOps.autocontrast(page)
        try:
            table = pytesseract.image_to_data(page, lang="eng", output_type=pytesseract.Output.DICT, timeout=60)
        except RuntimeError as error:
            raise CannotRead("Reading this photo took too long. Try a clearer or smaller photo.") from error
        rows: dict[tuple[int, int, int], list[int]] = {}
        for i, word in enumerate(table["text"]):
            if word.strip() and float(table["conf"][i]) > 35:
                rows.setdefault((table["block_num"][i], table["par_num"][i], table["line_num"][i]), []).append(i)
        block = None
        for (b, p, _), row in rows.items():
            tops = [table["top"][i] for i in row]
            ends = [table["top"][i] + table["height"][i] for i in row]
            height = statistics.median(table["height"][i] for i in row)
            # Tesseract already knows where paragraphs end, so say so with a gap.
            shift = 0 if block in (None, (b, p)) else 1
            block = (b, p)
            lines.append(
                _Line(
                    " ".join(table["text"][i] for i in row),
                    float(height),
                    False,
                    float(table["left"][row[0]]),
                    float(table["left"][row[-1]] + table["width"][row[-1]]),
                    float(min(tops)) + shift * 1e-3,
                    float(max(ends)),
                    number,
                    b * 100 + p,
                )
            )
    if sum(len(line.text) for line in lines) < 40:
        raise CannotRead("We could not find printed English text in this photo. Take it straight on, in good light, and fill the frame.")
    return _group_ocr(lines, len(pages))


def _group_ocr(lines: list[_Line], pages: int) -> Chapter:
    body = statistics.median(line.size for line in lines if len(line.text) > 25) if any(len(line.text) > 25 for line in lines) else 20.0
    items: list[Item] = []
    group: list[_Line] = []
    for line in [*lines, None]:
        if line is not None and group and (line.page, line.column) == (group[-1].page, group[-1].column):
            group.append(line)
            continue
        if group:
            text = _join([entry.text for entry in group])
            big = statistics.median(entry.size for entry in group) > body * 1.25
            if big and len(text) < 90:
                items.append(Item("heading", group[0].page, text))
            elif len(re.findall(r"[A-Za-z]{2,}", text)) >= 4:
                items.append(Item("para", group[0].page, text))
        group = [line] if line is not None else []
    if not any(item.kind == "para" for item in items):
        raise CannotRead("We could not find a full paragraph in this photo. Try a sharper photo of the whole page.")
    title = items.pop(0).text if items[0].kind == "heading" else ""
    return Chapter(title, pages, items)
