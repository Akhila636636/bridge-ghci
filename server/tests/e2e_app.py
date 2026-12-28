"""The real server on a fresh folder, for the browser tests. No AI, and room for many uploads."""

import tempfile
from pathlib import Path

from fastapi import FastAPI

from app.config import Settings
from app.main import create_app


def create() -> FastAPI:
    data = Path(tempfile.mkdtemp(prefix="bridge-e2e-"))
    return create_app(Settings(data=data, service=None, teacher_pin="", uploads_per_hour=1000, doubts_per_hour=1000))
