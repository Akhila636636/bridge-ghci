"""Chapters, open doubts and jobs, in one SQLite file."""

from __future__ import annotations

import sqlite3
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from .schemas import Pack

TABLES = """
CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY, sha TEXT NOT NULL, published INTEGER NOT NULL, edited INTEGER NOT NULL DEFAULT 0,
  pack TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS by_file ON chapters (sha);
CREATE TABLE IF NOT EXISTS doubts (
  id INTEGER PRIMARY KEY, chapter TEXT NOT NULL REFERENCES chapters (id) ON DELETE CASCADE,
  text TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, UNIQUE (chapter, text)
);
CREATE TABLE IF NOT EXISTS class_modes (
  code TEXT PRIMARY KEY, body TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY, chapter TEXT NOT NULL REFERENCES chapters (id) ON DELETE CASCADE,
  state TEXT NOT NULL, step TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0, detail TEXT NOT NULL DEFAULT ''
);
"""


class Store:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._path = path
        self._writing = threading.RLock()
        with self._open() as db:
            db.execute("PRAGMA journal_mode = WAL")
            db.executescript(TABLES)
            db.execute("UPDATE jobs SET state = 'failed', detail = 'The server was restarted.' WHERE state = 'working'")

    @contextmanager
    def _open(self) -> Iterator[sqlite3.Connection]:
        db = sqlite3.connect(self._path, timeout=15)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        try:
            with db:
                yield db
        finally:
            db.close()

    @contextmanager
    def editing(self) -> Iterator[None]:
        """Hold this around read, change and save, so two edits cannot overwrite each other."""
        with self._writing:
            yield

    # Chapters

    def save(self, pack: Pack, edited: bool = False) -> None:
        with self._writing, self._open() as db:
            db.execute(
                "INSERT INTO chapters (id, sha, published, edited, pack) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET "
                "sha = excluded.sha, published = excluded.published, edited = max(edited, excluded.edited), pack = excluded.pack",
                (pack.id, pack.pdf_sha256, pack.published, edited, pack.model_dump_json(by_alias=True)),
            )

    def get(self, chapter: str) -> Pack | None:
        with self._open() as db:
            row = db.execute("SELECT pack FROM chapters WHERE id = ?", (chapter,)).fetchone()
        return Pack.model_validate_json(row["pack"]) if row else None

    def was_edited(self, chapter: str) -> bool:
        with self._open() as db:
            row = db.execute("SELECT edited FROM chapters WHERE id = ?", (chapter,)).fetchone()
        return bool(row and row["edited"])

    def chapters(self, everything: bool = False) -> list[Pack]:
        with self._open() as db:
            rows = db.execute("SELECT pack FROM chapters WHERE published OR ? ORDER BY created, id", (everything,)).fetchall()
        return [Pack.model_validate_json(row["pack"]) for row in rows]

    def by_file(self, sha: str) -> str | None:
        with self._open() as db:
            row = db.execute("SELECT id FROM chapters WHERE sha = ? ORDER BY published DESC LIMIT 1", (sha,)).fetchone()
        return row["id"] if row else None

    def remove(self, chapter: str) -> bool:
        with self._writing, self._open() as db:
            return db.execute("DELETE FROM chapters WHERE id = ?", (chapter,)).rowcount > 0

    # Doubts the chapter could not answer. No name, no device, no time of day.

    def add_class_mode(self, code: str, body: str) -> None:
        with self._open() as db, db:
            db.execute("INSERT INTO class_modes (code, body) VALUES (?, ?)", (code, body))

    def class_mode(self, code: str) -> str | None:
        with self._open() as db:
            row = db.execute("SELECT body FROM class_modes WHERE code = ?", (code,)).fetchone()
        return row["body"] if row else None

    def add_doubt(self, chapter: str, text: str) -> None:
        with self._writing, self._open() as db:
            db.execute(
                "INSERT INTO doubts (chapter, text) VALUES (?, ?) ON CONFLICT (chapter, text) DO UPDATE SET count = count + 1", (chapter, text)
            )

    def doubts(self) -> list[dict[str, Any]]:
        with self._open() as db:
            return [dict(row) for row in db.execute("SELECT * FROM doubts ORDER BY count DESC, id LIMIT 500")]

    def doubt(self, number: int) -> dict[str, Any] | None:
        with self._open() as db:
            row = db.execute("SELECT * FROM doubts WHERE id = ?", (number,)).fetchone()
        return dict(row) if row else None

    def remove_doubt(self, number: int) -> bool:
        with self._writing, self._open() as db:
            return db.execute("DELETE FROM doubts WHERE id = ?", (number,)).rowcount > 0

    # Jobs

    def start_job(self, job: str, chapter: str, total: int) -> None:
        with self._writing, self._open() as db:
            db.execute("INSERT INTO jobs (id, chapter, state, total, step) VALUES (?, ?, 'working', ?, 'Waiting to start')", (job, chapter, total))

    def update_job(self, job: str, **change: str | int) -> None:
        allowed = {"state", "step", "done", "total", "detail"}
        names = [name for name in change if name in allowed]
        with self._writing, self._open() as db:
            db.execute(f"UPDATE jobs SET {', '.join(f'{n} = ?' for n in names)} WHERE id = ?", [*(change[n] for n in names), job])  # noqa: S608 - names come from the set above

    def job(self, job: str) -> dict[str, Any] | None:
        with self._open() as db:
            row = db.execute("SELECT * FROM jobs WHERE id = ?", (job,)).fetchone()
        return dict(row) if row else None

    def working_job(self, chapter: str) -> str | None:
        with self._open() as db:
            row = db.execute("SELECT id FROM jobs WHERE chapter = ? AND state = 'working'", (chapter,)).fetchone()
        return row["id"] if row else None
