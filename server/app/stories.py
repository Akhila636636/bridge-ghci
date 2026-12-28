"""Readings for early readers, drawn from the chapter and held to a word list for each level.

A story may use the words of its level and the levels below, and the chapter's own
science words. Without a model, Bridge drafts simple practice sheets from those
science words. A teacher checks every story before a child sees it.
"""

from __future__ import annotations

import json
import re
import unicodedata

from .config import ROOT
from .schemas import Pack, Story

LEVELS: dict[int, set[str]] = {int(k): set(v) for k, v in json.loads((ROOT / "content" / "glossary" / "levels.json").read_text("utf-8")).items()}
TELUGU = re.compile(r"[\u0c00-\u0c7f]+")
AKSHARA = re.compile(r"^.[\u0c01-\u0c03\u0c3e-\u0c56]*(?:\u0c4d[\u0c15-\u0c39][\u0c01-\u0c03\u0c3e-\u0c56]*)*")
FACES = {1: "🔤", 2: "🍎", 3: "💬", 4: "📖"}


def _bare(word: str) -> str:
    return "".join(c for c in word if unicodedata.category(c)[0] in "LM")


def topic_words(pack: Pack) -> list[str]:
    """The chapter's science words that are a single Telugu word, shortest first."""
    found = [t.te.strip() for t in pack.glossary.values() if TELUGU.fullmatch(t.te.strip())]
    return sorted(dict.fromkeys(found), key=len)


def known(pack: Pack, level: int) -> set[str]:
    words = set().union(*(LEVELS[n] for n in LEVELS if n <= level))
    topic = topic_words(pack)
    words |= {m[0] for w in topic if (m := AKSHARA.match(w))}
    # The science word is shown beside its first letter, so it is allowed from level 1.
    return words | set(topic)


def unknown_words(pack: Pack, story: Story) -> list[str]:
    allowed = known(pack, story.level)
    return [w for line in story.lines for raw in line.split() if (w := _bare(raw)) and w not in allowed]


def drafts(pack: Pack) -> list[Story]:
    """One practice sheet per level, made only from the chapter's words. Needs no model."""
    words = topic_words(pack)[:3]
    if len(words) < 2:
        return []
    first = [m[0] for w in words if (m := AKSHARA.match(w))]
    lines = {
        1: [f"{letter} {word}" for letter, word in zip(first, words, strict=False)],
        2: words,
        3: [f"ఇది {word}." for word in words],
        4: [f"ఈ పాఠంలో {words[0]} ఉంది.", f"{words[1]} కూడా ఉంది.", f"మనం {words[0]} నేర్చుకుందాం."],
    }
    return [Story(id=f"st-g{level}", level=level, title=words[0], face=FACES[level], lines=text, by="glossary") for level, text in lines.items()]
