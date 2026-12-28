"""The checked word list, and finding its words in a chapter."""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from .schemas import Term

MARK = re.compile(r"\[\[(\w+)(?:\|([^\]]+))?\]\]")
#: Science words that are also everyday words. Marking every "work" would confuse more than it helps.
EVERYDAY = {"work", "matter", "power", "base", "motion"}


def slug(text: str) -> str:
    return re.sub(r"\W+", "_", text.lower()).strip("_")[:50]


@lru_cache
def load(path: Path) -> dict[str, Term]:
    terms: dict[str, Term] = {}
    for line in path.read_text("utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        en, script, te, roman, meaning_te, meaning_en = (part.strip() for part in line.split(" | "))
        terms[slug(en)] = Term(en=en, script=script, te=te, roman=roman, meaning_te=meaning_te, meaning_en=meaning_en)
    return terms


def plain(text: str, glossary: dict[str, Term]) -> str:
    def words(match: re.Match[str]) -> str:
        term = glossary.get(match[1])
        return match[2] or (term.en if term else match[1])

    return MARK.sub(words, text)


def mark(text: str, terms: dict[str, Term]) -> tuple[str, list[str]]:
    """Turn the first use of each known word into a [[link]]. Returns the text and the words found."""
    found: list[str] = []
    forms = sorted(((t.en, key) for key, t in terms.items()), key=lambda pair: -len(pair[0]))
    if not forms:
        return text, found
    pattern = re.compile(r"\b(" + "|".join(re.escape(form) for form, _ in forms) + r")(e?s)?\b", re.IGNORECASE)
    by_form = {form.lower(): key for form, key in forms}

    def link(match: re.Match[str]) -> str:
        key = by_form[match[1].lower()]
        if key in found:
            return match[0]
        found.append(key)
        return f"[[{key}|{match[0]}]]"

    return pattern.sub(link, text), found
