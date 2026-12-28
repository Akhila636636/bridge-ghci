"""Settings, read once from the environment. Nothing here is required."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Service:
    """A model service that speaks the OpenAI chat format."""

    name: str
    url: str
    model: str
    key: str = ""


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


def pick_service() -> Service | None:
    """Choose who writes the learning packs.

    BRIDGE_AI can be `off`, `ollama`, `gemini`, `groq`, `sarvam`, `custom` or `auto`.
    With `auto`, a key in the environment wins, and otherwise a local Ollama is tried.
    """
    choice = _env("BRIDGE_AI", "auto").lower()
    model = _env("BRIDGE_AI_MODEL")
    hosted = {
        "gemini": ("GEMINI_API_KEY", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-3.5-flash"),
        "groq": ("GROQ_API_KEY", "https://api.groq.com/openai/v1", ""),
        "sarvam": ("SARVAM_API_KEY", "https://api.sarvam.ai/v2", "sarvam-105b"),
    }
    if choice == "off":
        return None
    for name, (variable, url, default) in hosted.items():
        key = _env(variable)
        if key and (model or default) and choice in (name, "auto"):
            return Service(name, url, model or default, key)
    if choice == "custom" and _env("BRIDGE_AI_URL") and model:
        return Service("custom", _env("BRIDGE_AI_URL").rstrip("/"), model, _env("BRIDGE_AI_KEY"))
    if choice in ("auto", "ollama"):
        return Service("ollama", _env("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/") + "/v1", model or "gemma4:e4b")
    return None


@dataclass(frozen=True)
class Settings:
    data: Path = field(default_factory=lambda: Path(_env("BRIDGE_DATA") or ROOT / "data"))
    web: Path = field(default_factory=lambda: Path(_env("BRIDGE_WEB") or ROOT / "web" / "dist"))
    packs: Path = field(default_factory=lambda: Path(_env("BRIDGE_PACKS") or ROOT / "web" / "public" / "packs"))
    glossary: Path = ROOT / "content" / "glossary" / "science.txt"
    teacher_pin: str = field(default_factory=lambda: _env("BRIDGE_TEACHER_PIN"))
    service: Service | None = field(default_factory=pick_service)
    max_upload_mb: int = 15
    max_pages: int = 40
    uploads_per_hour: int = 12
    doubts_per_hour: int = 40
