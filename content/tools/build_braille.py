"""Braille files (BRF) for the sample chapter.

Telugu cells come from the liblouis table in braille/telugu.cti (Bharati Braille,
(c) National Institute for Visually Handicapped, LGPL 2.1 or later). English is
uncontracted (grade 1). Nobody who reads braille has checked the output yet.
"""

from __future__ import annotations

import json
import re
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
#: North American braille ASCII, indexed by the dots as bits (dot 1 = 1, dot 6 = 32).
ASCII = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)="


def cells(dots: str) -> str:
    """'5-1235' is two cells: dot 5, then dots 1 2 3 5."""
    return "".join(ASCII[sum(1 << (int(d) - 1) for d in cell if d != "0")] for cell in dots.split("-"))


def telugu_table() -> dict[str, str]:
    table = {}
    for line in (Path(__file__).parent / "braille/telugu.cti").read_text("utf-8").splitlines():
        parts = line.split()
        if len(parts) >= 3 and parts[0] in ("letter", "always", "sign", "litdigit") and parts[1].startswith("\\x0C"):
            table[chr(int(parts[1][2:6], 16))] = cells(parts[2])
    return table


LETTERS = "1 12 14 145 15 124 1245 125 24 245 13 123 134 1345 135 1234 12345 1235 234 2345 136 1236 2456 1346 13456 1356".split()
ENGLISH = {chr(ord("a") + i): cells(d) for i, d in enumerate(LETTERS)}
MARKS = {".": "256", ",": "2", "?": "236", "!": "235", ":": "25", ";": "23", "-": "36", "'": "3", "(": "5-126", ")": "5-345",
         "=": "5-2356", "+": "5-235", "×": "5-236", "÷": "5-34", "/": "456-34", "%": "46-356", '"': "356", "°": "45-245", "’": "3"}
NUMBER, CAPITAL = cells("3456"), cells("6")


def translate(text: str, telugu: dict[str, str]) -> str:
    out, number = [], False
    for char in text.replace("\u202f", " ").replace("\u00a0", " "):
        if char.isdigit() and char.isascii():
            out.append(("" if number else NUMBER) + ENGLISH["abcdefghij"[(int(char) - 1) % 10]])
            number = True
            continue
        number = number and char in ".,"
        if char.isascii() and char.isalpha():
            out.append((CAPITAL if char.isupper() else "") + ENGLISH[char.lower()])
        elif char in telugu:
            out.append(telugu[char])
        elif char in MARKS:
            out.append(cells(MARKS[char]))
        elif char.isspace():
            out.append(" ")
    return "".join(out)


def brf(paragraphs: list[str], telugu: dict[str, str]) -> str:
    """40 cells by 25 lines, the usual embosser page."""
    lines = [line for p in paragraphs for line in textwrap.wrap(translate(p, telugu), 40, initial_indent="  ", break_on_hyphens=False)]
    return "\r\n\f".join("\r\n".join(lines[i : i + 25]) for i in range(0, len(lines), 25)) + "\r\n"


def main() -> None:
    pack = json.loads((ROOT / "web/public/packs/sound.json").read_text("utf-8"))
    mark = re.compile(r"\[\[(\w+)(?:\|([^\]]+))?\]\]")
    plain = lambda t: mark.sub(lambda m: m[2] or pack["glossary"][m[1]]["en"].split(" (")[0], t)
    telugu = telugu_table()
    for lang in ("en", "te"):
        text = []
        for section in pack["sections"]:
            text.append(section["title"][lang])
            for b in section["blocks"]:
                if b["kind"] == "figure":
                    text.append(f"{b['title'][lang]}. {b['description'][lang]}")
                else:
                    text.append(plain(b["original"] if lang == "en" else " ".join(line["te"] for line in b["lines"])))
        target = ROOT / f"web/public/packs/sound/sound.{lang}.brf"
        target.write_bytes(brf(text, telugu).encode("ascii"))
        print(target.name, target.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
