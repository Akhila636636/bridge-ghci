"""The second languages a chapter can be written in. Codes match web/src/lib/language.ts."""

from __future__ import annotations

import re

#: code: (name in English, the block of its own script)
LANGUAGES: dict[str, tuple[str, str]] = {
    "te": ("Telugu", "\u0c00-\u0c7f"),
    "hi": ("Hindi", "\u0900-\u097f"),
    "bn": ("Bengali", "\u0980-\u09ff"),
    "mr": ("Marathi", "\u0900-\u097f"),
    "ta": ("Tamil", "\u0b80-\u0bff"),
    "kn": ("Kannada", "\u0c80-\u0cff"),
    "ml": ("Malayalam", "\u0d00-\u0d7f"),
    "gu": ("Gujarati", "\u0a80-\u0aff"),
    "pa": ("Punjabi", "\u0a00-\u0a7f"),
    "ur": ("Urdu", "\u0600-\u06ff"),
    "or": ("Odia", "\u0b00-\u0b7f"),
    "as": ("Assamese", "\u0980-\u09ff"),
    "ne": ("Nepali", "\u0900-\u097f"),
    "sa": ("Sanskrit", "\u0900-\u097f"),
    "sd": ("Sindhi", "\u0600-\u06ff"),
    "ks": ("Kashmiri", "\u0600-\u06ff"),
    "kok": ("Konkani", "\u0900-\u097f"),
    "mai": ("Maithili", "\u0900-\u097f"),
    "doi": ("Dogri", "\u0900-\u097f"),
    "brx": ("Bodo", "\u0900-\u097f"),
    "mni": ("Manipuri", "\uabc0-\uabff"),
    "sat": ("Santali", "\u1c50-\u1c7f"),
}


def name_of(code: str) -> str:
    return LANGUAGES.get(code, LANGUAGES["te"])[0]


def script_of(code: str) -> re.Pattern[str]:
    return re.compile(f"[{LANGUAGES.get(code, LANGUAGES['te'])[1]}]")
