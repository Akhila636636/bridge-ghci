"""Optional: read photos and scanned pages with Sarvam Vision instead of Tesseract.

Switched on by SARVAM_API_KEY. The photographed or scanned page is then sent to
Sarvam; set BRIDGE_OCR=local to keep pages on this computer. https://docs.sarvam.ai (Document AI, Parse).
"""

from __future__ import annotations

import io
import os
import time
import zipfile
from html.parser import HTMLParser

import httpx

BASE = "https://api.sarvam.ai/doc-ai/v1/job"


class SarvamError(Exception):
    pass


def ready() -> bool:
    return os.environ.get("BRIDGE_OCR", "").lower() in ("", "sarvam") and bool(os.environ.get("SARVAM_API_KEY"))


def parse(data: bytes, transport: httpx.BaseTransport | None = None, wait: float = 3.0, tries: int = 60) -> str:
    """The page as Markdown, with tables as HTML."""
    if b"%PDF-" in data[:1024]:
        kind = ("page.pdf", "application/pdf")
    else:
        kind = ("page.png", "image/png") if data[:4] == b"\x89PNG" else ("page.jpg", "image/jpeg")
    key = {"api-subscription-key": os.environ.get("SARVAM_API_KEY", "")}
    try:
        with httpx.Client(transport=transport, timeout=60) as client:
            form = {"language": "en-IN", "output_format": "md"}
            job = client.post(f"{BASE}/parse", headers=key, files={"file": (kind[0], data, kind[1])}, data=form)
            job_id = job.raise_for_status().json()["job_id"]
            for _ in range(tries):
                state = client.get(f"{BASE}/{job_id}/status", headers=key).raise_for_status().json()["status"]
                if state in ("completed", "partially_completed"):
                    break
                if state in ("failed", "rejected"):
                    raise SarvamError(state)
                time.sleep(wait)
            else:
                raise SarvamError("too slow")
            link = client.get(f"{BASE}/{job_id}/download-url", headers=key).raise_for_status().json()["url"]
            packed = client.get(link).raise_for_status().content
        with zipfile.ZipFile(io.BytesIO(packed)) as archive:
            names = sorted(n for n in archive.namelist() if n.endswith(".md"))
            return "\n\n".join(archive.read(n).decode("utf-8") for n in names)
    except (httpx.HTTPError, KeyError, ValueError, zipfile.BadZipFile) as error:
        raise SarvamError(str(error)) from error


class _Table(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.rows: list[list[str]] = []
        self._cell = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "tr":
            self.rows.append([])
        elif tag in ("td", "th") and self.rows:
            self.rows[-1].append("")
            self._cell = True

    def handle_endtag(self, tag: str) -> None:
        if tag in ("td", "th"):
            self._cell = False

    def handle_data(self, data: str) -> None:
        if self._cell:
            self.rows[-1][-1] += data.strip()


def table_rows(html: str) -> list[list[str]]:
    reader = _Table()
    reader.feed(html)
    return [row for row in reader.rows if row]
