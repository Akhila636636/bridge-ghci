"""The Bridge server: add chapters, write packs, let teachers check them, and serve the app."""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import secrets
import sqlite3
import time
from collections import defaultdict, deque
from collections.abc import AsyncIterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, FastAPI, File, Form, Header, HTTPException, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ValidationError
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from . import basic, extract, glossary, review, sarvam, write
from .config import Settings
from .languages import LANGUAGES
from .model import Model, ModelError
from .schemas import Both, Doubt, Pack, Summary, Term, TextBlock
from .store import Store

log = logging.getLogger("bridge")

HEADERS = {
    "Content-Security-Policy": (
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; "
        "connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    ),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "microphone=(self), camera=(), geolocation=()",
}


class SafeHeaders:
    """Adds the security headers to every answer. Plain ASGI, so a reader who leaves early costs nothing."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"].startswith("/api/docs"):
            return await self.app(scope, receive, send)

        async def with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for name, value in HEADERS.items():
                    headers.setdefault(name, value)
            await send(message)

        await self.app(scope, receive, with_headers)


class Limiter:
    """Counts requests per address in memory. Enough for one school server."""

    def __init__(self) -> None:
        self._seen: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    def check(self, what: str, who: str, most: int, seconds: int = 3600) -> None:
        now = time.monotonic()
        times = self._seen[(what, who)]
        while times and times[0] < now - seconds:
            times.popleft()
        if len(times) >= most:
            raise HTTPException(429, "That was a lot of requests. Wait a little and try again.")
        times.append(now)
        if len(self._seen) > 5000:
            self._seen = defaultdict(deque, {k: v for k, v in self._seen.items() if v and v[-1] > now - 3600})


class ClassModeIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    level: Literal["simple", "standard", "original"]
    textSize: float = Field(ge=1, le=1.7)
    spacing: bool


class DoubtIn(BaseModel):
    chapter: str = Field(max_length=60)
    text: str = Field(min_length=2, max_length=300)


class EditIn(BaseModel):
    change: dict[str, Any]
    approve: bool = True


class ApproveIn(BaseModel):
    targets: list[str] = Field(max_length=2000)


class PublishIn(BaseModel):
    published: bool


class AnswerIn(BaseModel):
    para: str = Field(max_length=60)
    q_en: str = Field(default="", max_length=400)
    q_te: str = Field(default="", max_length=400)
    a_en: str = Field(default="", max_length=1500)
    a_te: str = Field(default="", max_length=1500)


def create_app(settings: Settings | None = None, model: Model | None = None) -> FastAPI:
    settings = settings or Settings()
    store = Store(settings.data / "bridge.db")
    writer = model or (Model(settings.service) if settings.service else None)
    words = glossary.load(settings.glossary)
    limiter = Limiter()
    jobs = ThreadPoolExecutor(max_workers=1, thread_name_prefix="writer")
    # A checked chapter teaches Bridge its words, so the next chapter on the same topic already knows them.
    words = {**words, **_load_samples(store, settings.packs)}

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        jobs.shutdown(wait=False, cancel_futures=True)

    app = FastAPI(title="Bridge", version="1.0.0", lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)
    app.add_middleware(GZipMiddleware, minimum_size=1000)

    app.add_middleware(SafeHeaders)

    @app.exception_handler(RequestValidationError)
    async def bad_request(_: Request, __: RequestValidationError) -> JSONResponse:
        return JSONResponse({"detail": "Something in that request was not right."}, 422)

    def visitor(request: Request) -> str:
        return request.client.host if request.client else "unknown"

    def teacher(request: Request, x_teacher_pin: Annotated[str, Header()] = "") -> None:
        if not settings.teacher_pin:
            return
        if not hmac.compare_digest(x_teacher_pin.encode(), settings.teacher_pin.encode()):
            limiter.check("pin", visitor(request), 10, 600)
            raise HTTPException(401, "That PIN is not right.")

    def pack_or_404(chapter: str) -> Pack:
        pack = store.get(chapter)
        if pack is None:
            raise HTTPException(404, "We could not find that chapter.")
        return pack

    def begin_writing(pack: Pack) -> dict[str, Any] | None:
        if writer is None or not writer.ready():
            return None
        if running := store.working_job(pack.id):
            return store.job(running)
        job = secrets.token_urlsafe(9)
        store.start_job(job, pack.id, write.steps_in(pack))
        jobs.submit(run_job, job, pack.id)
        return store.job(job)

    def run_job(job: str, chapter: str) -> None:
        assert writer is not None  # noqa: S101 - jobs are only queued when there is a writer
        try:
            pack = store.get(chapter)
            if pack is None:
                return

            def save(current: Pack) -> None:
                # A teacher may approve or correct things while the rest is still being written.
                with store.editing():
                    if latest := store.get(chapter):
                        _keep_teacher_changes(current, latest)
                        store.save(review.settle(current))

            failed = write.write_pack(pack, writer, save, lambda step, done, total: store.update_job(job, step=step, done=done, total=total))
            detail = (
                "" if not failed else f"{len(failed)} parts could not be written: {', '.join(failed[:4])}. Press “Write with AI” to try those again."
            )
            store.update_job(job, state="done", detail=detail)
        except ModelError as error:
            store.update_job(job, state="failed", detail=str(error))
        except Exception:
            log.exception("Writing %s failed", chapter)
            store.update_job(job, state="failed", detail="Something went wrong on the server. The finished parts are saved.")

    # --- Anyone ---------------------------------------------------------

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict[str, Any]:
        ready = writer is not None and writer.ready()
        return {
            "ai": {"ready": ready, "model": writer.service.model if writer else "", "where": writer.service.name if writer else ""},
            "ocr": extract.can_ocr() or sarvam.ready(),
            "teacher_pin": bool(settings.teacher_pin),
        }

    @api.get("/chapters")
    def chapters() -> list[Summary]:
        return [Summary.of(pack) for pack in store.chapters()]

    @api.get("/chapters/{chapter}")
    def chapter(chapter: str, request: Request) -> Response:
        body = review.for_students(pack_or_404(chapter)).model_dump_json(by_alias=True)
        tag = f'"{hashlib.sha256(body.encode()).hexdigest()[:20]}"'
        if request.headers.get("if-none-match") == tag:
            return Response(status_code=304, headers={"ETag": tag})
        return Response(body, media_type="application/json", headers={"ETag": tag, "Cache-Control": "no-cache"})

    @api.post("/chapters", status_code=201)
    async def add(request: Request, file: Annotated[UploadFile, File()], language: Annotated[str, Form()] = "te") -> dict[str, Any]:
        if language not in LANGUAGES:
            raise HTTPException(422, "Bridge does not offer that language.")
        limiter.check("upload", visitor(request), settings.uploads_per_hour)
        most = settings.max_upload_mb * 1024 * 1024
        data = await file.read(most + 1)
        if len(data) > most:
            raise HTTPException(413, f"This file is larger than {settings.max_upload_mb} MB. Add one chapter at a time.")
        if not data:
            raise HTTPException(422, "This file is empty.")
        # The same book in another language is another chapter.
        sha = hashlib.sha256(data if language == "te" else data + b"|" + language.encode()).hexdigest()
        if known := store.by_file(sha):
            return {"chapter": known, "job": None, "already": True}
        try:
            found = await run_in_threadpool(extract.read_file, data, settings.max_pages)
        except extract.CannotRead as error:
            raise HTTPException(422, str(error)) from error
        except Exception as error:
            log.exception("Could not read an uploaded file")
            raise HTTPException(422, "Bridge could not read this file. Try saving it again as a PDF.") from error
        pack = basic.build(found, secrets.token_urlsafe(9).replace("-", "x").replace("_", "y"), words, file.filename or "", language)
        pack.pdf_sha256 = sha
        store.save(review.settle(pack))
        return {"chapter": pack.id, "job": await run_in_threadpool(begin_writing, pack), "already": False}

    @api.get("/jobs/{job}")
    def job(job: str) -> dict[str, Any]:
        found = store.job(job)
        if found is None:
            raise HTTPException(404, "We could not find that job.")
        return found

    @api.post("/class-modes", status_code=201)
    def share_mode(mode: ClassModeIn, request: Request) -> dict[str, str]:
        """A reading mode for a class: a short code anyone can open. It holds only the name and the settings."""
        limiter.check("class-mode", visitor(request), settings.doubts_per_hour)
        body = mode.model_dump_json()
        for _ in range(5):
            code = secrets.token_hex(3).upper()
            try:
                store.add_class_mode(code, body)
                return {"code": code}
            except sqlite3.IntegrityError:
                continue
        raise HTTPException(503, "No code was free. Try again.")

    @api.get("/class-modes/{code}")
    def open_mode(code: str) -> dict[str, Any]:
        body = store.class_mode(code.upper())
        if body is None:
            raise HTTPException(404, "There is no mode with that code.")
        found: dict[str, Any] = json.loads(body)
        return found

    @api.post("/doubts", status_code=201)
    def leave_doubt(doubt: DoubtIn, request: Request) -> dict[str, bool]:
        limiter.check("doubt", visitor(request), settings.doubts_per_hour)
        pack_or_404(doubt.chapter)
        store.add_doubt(doubt.chapter, " ".join(doubt.text.split()))
        return {"kept": True}

    # --- The teacher ----------------------------------------------------

    desk = APIRouter(prefix="/api/teacher", dependencies=[Depends(teacher)])

    @desk.get("/chapters")
    def all_chapters() -> list[Summary]:
        return [Summary.of(pack) for pack in store.chapters(everything=True)]

    @desk.get("/chapters/{chapter}")
    def whole_chapter(chapter: str) -> Pack:
        return review.settle(pack_or_404(chapter))

    @desk.post("/chapters/{chapter}/write")
    def write_again(chapter: str) -> dict[str, Any]:
        started = begin_writing(pack_or_404(chapter))
        if started is None:
            raise HTTPException(503, "No writing model is running. Start Ollama, or add a key in the settings, then try again.")
        return started

    @desk.patch("/chapters/{chapter}/items/{target}")
    def change_item(chapter: str, target: str, body: EditIn) -> Pack:
        with store.editing():
            pack = pack_or_404(chapter)
            try:
                review.edit(pack, target, body.change, body.approve)
            except review.Missing as error:
                raise HTTPException(404, "That part of the chapter is no longer there.") from error
            except ValidationError as error:
                raise HTTPException(422, "That change does not fit. Check that nothing is empty or too long.") from error
            store.save(pack, edited=True)
        return pack

    @desk.post("/chapters/{chapter}/approve")
    def approve(chapter: str, body: ApproveIn) -> Pack:
        with store.editing():
            pack = pack_or_404(chapter)
            pack.review.approved += [t for t in body.targets if t in review.needs_review(pack)]
            store.save(review.settle(pack), edited=True)
        return pack

    @desk.post("/chapters/{chapter}/publish")
    def publish(chapter: str, body: PublishIn) -> Pack:
        with store.editing():
            pack = review.settle(pack_or_404(chapter))
            if body.published and pack.review.state != "approved":
                raise HTTPException(409, "Approve every part first. Students should only see what a teacher has checked.")
            pack.published = body.published
            store.save(pack, edited=True)
        return pack

    @desk.delete("/chapters/{chapter}")
    def remove(chapter: str) -> dict[str, bool]:
        if pack_or_404(chapter).origin == "sample":
            raise HTTPException(409, "The sample chapter stays, so there is always something to open.")
        return {"removed": store.remove(chapter)}

    @desk.get("/doubts")
    def open_doubts() -> list[dict[str, Any]]:
        return store.doubts()

    @desk.post("/doubts/{number}/answer")
    def answer(number: int, body: AnswerIn) -> Pack:
        found = store.doubt(number)
        if found is None:
            raise HTTPException(404, "Someone has already answered that doubt.")
        if not (body.a_en.strip() or body.a_te.strip()):
            raise HTTPException(422, "Write an answer in English, in Telugu, or in both.")
        with store.editing():
            pack = pack_or_404(found["chapter"])
            block = next((b for b in pack.texts() if b.id == body.para), None)
            if not isinstance(block, TextBlock):
                raise HTTPException(422, "Choose the paragraph that holds the answer.")
            pack.doubts.append(
                Doubt(
                    id=f"u{number}",
                    para=block.id,
                    page=block.page,
                    by="teacher",
                    ask=[found["text"]],
                    q=Both(en=body.q_en or found["text"], te=body.q_te or found["text"]),
                    a=Both(en=body.a_en or body.a_te, te=body.a_te),
                )
            )
            pack.version += 1
            store.save(review.settle(pack), edited=True)
            store.remove_doubt(number)
        return pack

    @desk.delete("/doubts/{number}")
    def dismiss(number: int) -> dict[str, bool]:
        return {"removed": store.remove_doubt(number)}

    app.include_router(api)
    app.include_router(desk)

    @app.api_route("/api/{rest:path}", methods=["GET", "POST", "PATCH", "DELETE"], include_in_schema=False)
    def no_such_api(rest: str) -> None:
        raise HTTPException(404, "There is nothing at this address.")

    _serve_web(app, settings.web)
    return app


def _keep_teacher_changes(current: Pack, latest: Pack) -> None:
    current.review.approved = list(dict.fromkeys([*latest.review.approved, *current.review.approved]))
    current.published = latest.published
    done = {b.id: b for b in latest.texts() if b.id in latest.review.approved}
    for section in current.sections:
        section.blocks = [done.get(b.id, b) for b in section.blocks]
    kept = {s.id: s for s in latest.stories if s.id in latest.review.approved}
    current.stories = [kept.get(s.id, s) for s in current.stories]
    have = {d.id for d in current.doubts}
    current.doubts += [d for d in latest.doubts if d.by == "teacher" and d.id not in have]


def _load_samples(store: Store, folder: Path) -> dict[str, Term]:
    """Put the prepared chapters in the library, without undoing a teacher's corrections. Returns their words."""
    words: dict[str, Term] = {}
    for file in sorted(folder.glob("*.json")):
        try:
            pack = Pack.model_validate_json(file.read_text("utf-8"))
        except (OSError, ValidationError):
            log.exception("Skipped %s", file.name)
            continue
        words |= pack.glossary
        if not store.was_edited(pack.id):
            store.save(review.settle(pack))
    return words


def _serve_web(app: FastAPI, web: Path) -> None:
    index = web / "index.html"
    if not index.is_file():

        @app.get("/", include_in_schema=False)
        def not_built() -> JSONResponse:
            return JSONResponse({"detail": "The app has not been built. Run `npm run build` in web/, or use `make run`."}, 503)

        return

    app.mount("/assets", StaticFiles(directory=web / "assets"), name="assets")
    root = web.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def page(path: str) -> FileResponse:
        file = (root / path).resolve()
        if path and file.is_file() and file.is_relative_to(root):
            cache = "no-cache" if file.suffix in {".html", ".js", ".json", ".webmanifest"} else "public, max-age=86400"
            return FileResponse(file, headers={"Cache-Control": cache})
        # A missing file is a 404. Any other address belongs to the app's own pages.
        if "." in path.rsplit("/", 1)[-1]:
            raise HTTPException(404, "There is nothing at this address.")
        return FileResponse(index, headers={"Cache-Control": "no-cache"})
