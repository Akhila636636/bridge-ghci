"""Checks on AI writing that need no AI.

They cannot tell a teacher that a translation is good. They can tell her where
to look first: a number that went missing, Telugu that is mostly English, a
"simple" sentence that is longer than the original.
"""

from __future__ import annotations

import re

from .glossary import plain
from .schemas import Doubt, Pack, Question, TextBlock

NUMBER = re.compile(r"\d+(?:[ ,\u202f]\d{3})*(?:\.\d+)?")
TELUGU = re.compile(r"[\u0c00-\u0c7f]")
OTHER_INDIC = re.compile(r"[\u0900-\u0bff\u0c80-\u0dff]")


def numbers(text: str) -> set[str]:
    return {re.sub(r"[ ,\u202f]", "", n) for n in NUMBER.findall(text)}


def telugu_share(text: str) -> float:
    letters = [c for c in text if c.isalpha()]
    return sum(bool(TELUGU.match(c)) for c in letters) / len(letters) if letters else 0.0


def check_block(block: TextBlock, pack: Pack) -> list[str]:
    notes: list[str] = []
    if not any(line.standard or line.te for line in block.lines):
        return notes
    original = plain(block.original, pack.glossary)
    standard = plain(" ".join(line.standard for line in block.lines), pack.glossary)
    simple = plain(" ".join(line.simple for line in block.lines), pack.glossary)
    telugu = plain(" ".join(line.te for line in block.lines), pack.glossary)

    wanted = numbers(standard or original)
    for name, text in (("simple English", simple), ("Telugu", telugu)):
        if text and (lost := wanted - numbers(text)):
            notes.append(f"The {name} leaves out {', '.join(sorted(lost))}.")
    for name, text in (("standard English", standard), ("simple English", simple), ("Telugu", telugu)):
        if text and (extra := numbers(text) - numbers(original)):
            notes.append(f"The {name} has {', '.join(sorted(extra))}, which is not in the book.")
    if telugu and telugu_share(telugu) < 0.35:
        notes.append("The Telugu is mostly English words.")
    if OTHER_INDIC.search(telugu):
        notes.append("The Telugu has letters from another script.")
    if any(line.standard and not line.te for line in block.lines):
        notes.append("A sentence has no Telugu.")
    if simple and max((len(s.split()) for s in re.split(r"[.!?]\s", simple)), default=0) > 22:
        notes.append("A simple sentence is still long.")
    return notes


def check_question(question: Question) -> list[str]:
    notes = []
    if question.te.stem and numbers(question.en.stem) != numbers(question.te.stem):
        notes.append("The numbers differ between the English and the Telugu question.")
    if question.by == "ai" and not question.te.stem:
        notes.append("There is no Telugu version, so a wrong answer cannot be explained.")
    longest = max(question.en.options, key=len)
    if longest == question.en.options[0] and len(longest) > 1.8 * sorted(map(len, question.en.options))[-2]:
        notes.append("The right answer is much longer than the others, which gives it away.")
    return notes


def check_doubt(doubt: Doubt, pack: Pack) -> list[str]:
    section = pack.section_of(doubt.para)
    if section is None:
        return ["The paragraph behind this answer is missing."]
    source = plain(" ".join(b.original for b in section.blocks if isinstance(b, TextBlock)), pack.glossary)
    # "Two ways" and "÷ 2" are ordinary explaining, not facts to look up.
    extra = numbers(f"{doubt.a.en} {doubt.a.te}") - numbers(source) - {"1", "2"}
    return [f"The answer has {', '.join(sorted(extra))}, which is not in this section."] if extra else []


def check(pack: Pack) -> dict[str, list[str]]:
    found = {b.id: check_block(b, pack) for b in pack.texts()}
    found |= {q.id: check_question(q) for s in pack.sections for q in s.questions}
    found |= {d.id: check_doubt(d, pack) for d in pack.doubts}
    return {key: notes for key, notes in found.items() if notes}
