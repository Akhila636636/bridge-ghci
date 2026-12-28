"""Build the sample chapter: YAML source -> printed PDF -> pack.json (+ audio).

The page number shown with every answer is not typed by hand. It is found by
opening the finished PDF and looking for the paragraph, so it cannot drift.

    python content/tools/build_pack.py            # PDF and pack
    python content/tools/build_pack.py --audio    # also the offline Telugu voice
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pypdfium2 as pdfium
import yaml

sys.path.insert(0, str(Path(__file__).parent))
from print_chapter import print_chapter  # noqa: E402
from save_review import parts  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "content" / "sound"
PACKS = ROOT / "web" / "public" / "packs"
MARK = re.compile(r"\[\[(\w+)(?:\|([^\]]+))?\]\]")


def plain(text: str, glossary: dict) -> str:
    """Drop the [[term]] marks and keep the words a reader sees."""
    return MARK.sub(lambda m: m[2] or glossary[m[1]]["en"].split(" (")[0], text)


def squash(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


def find_pages(pdf: Path) -> list[str]:
    doc = pdfium.PdfDocument(str(pdf))
    return [squash(page.get_textpage().get_text_range()) for page in doc]


def page_of(text: str, pages: list[str]) -> int:
    probe = squash(text)[:60]
    for number, body in enumerate(pages, 1):
        if probe in body:
            return number
    raise SystemExit(f"Not found in the PDF: {text[:70]!r}")


def speak(text: str, target: Path) -> None:
    """Render Telugu with eSpeak NG, the voice many screen readers use."""
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        subprocess.run(["espeak-ng", "-v", "te", "-s", "135", "-w", wav.name, text], check=True)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", wav.name, "-ac", "1", "-c:a", "libmp3lame",
             "-b:a", "24k", "-ar", "16000", str(target)],
            check=True,
        )


def spoken_clips(pack: dict) -> dict[str, str]:
    glossary = pack["glossary"]
    clips: dict[str, str] = {}
    for number, section in enumerate(pack["sections"], 1):
        clips[section["id"]] = f"భాగం {number}. {section['title']['te']}"
        for question in section["questions"]:
            clips[question["id"]] = question["te"]["stem"]
        for block in section["blocks"]:
            if block["kind"] == "figure":
                clips[block["id"]] = block["description"]["te"]
            else:
                clips[block["id"]] = plain(" ".join(line["te"] for line in block["lines"]), glossary)
                clips[f"{block['id']}.gist"] = plain(block["gist"], glossary)
    for doubt in pack["doubts"]:
        clips[doubt["id"]] = doubt["a"]["te"]
    for key, term in glossary.items():
        clips[f"t.{key}"] = f"{term['te']}. {term['meaning_te']}"
    return clips


def apply_corrections(pack: dict) -> dict:
    """Put a teacher's saved corrections on top of the draft. See save_review.py."""
    file = SOURCE / "corrections.json"
    if not file.exists():
        return {"changed": {}, "added": [], "approved": []}
    corrections = json.loads(file.read_text("utf-8"))
    everything = parts(pack)
    for name, change in corrections["changed"].items():
        everything[name].update(change)
    pack["doubts"] += corrections["added"]
    return corrections


def build(audio: bool) -> None:
    pack = yaml.safe_load((SOURCE / "chapter.yaml").read_text("utf-8"))
    pack["doubts"] = yaml.safe_load((SOURCE / "doubts.yaml").read_text("utf-8"))
    glossary = pack["glossary"]

    pdf = SOURCE / "sound-chapter.pdf"
    print_chapter(pack, pdf, lambda text: plain(text, glossary))
    pages = find_pages(pdf)

    where: dict[str, int] = {}
    for section in pack["sections"]:
        for block in section["blocks"]:
            probe = block["title"]["en"].rstrip("?") if block["kind"] == "figure" else plain(block["original"], glossary)
            block["page"] = where[block["id"]] = page_of(probe, pages)
        section["page"] = section["blocks"][0]["page"]
    for doubt in pack["doubts"]:
        doubt["page"] = where[doubt["para"]]

    corrections = apply_corrections(pack)
    pack |= {
        "schema": 1,
        "version": 1,
        "pages": len(pages),
        "origin": "sample",
        "published": True,
        "pdf_sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(),
        "written_by": "Drafted with a generative AI assistant from the source chapter",
        "review": {"state": "pending", "approved": corrections["approved"]},
        "audio": {},
    }

    drafted = {name for name in parts(pack) if not name.startswith("t.")}
    if drafted <= set(corrections["approved"]):
        pack["review"]["state"] = "approved"

    folder = PACKS / pack["id"]
    folder.mkdir(parents=True, exist_ok=True)
    if audio:
        for tool in ("espeak-ng", "ffmpeg"):
            if not shutil.which(tool):
                raise SystemExit(f"{tool} is needed for --audio")
        for old in folder.glob("*.mp3"):
            old.unlink()
        for key, text in spoken_clips(pack).items():
            speak(text, folder / f"{key}.mp3")
    for clip in sorted(folder.glob("*.mp3")):
        # An old recording must not say what a teacher has corrected.
        if audio or clip.stem.removesuffix(".gist") not in corrections["changed"]:
            pack["audio"][clip.stem] = f"packs/{pack['id']}/{clip.name}"

    out = PACKS / f"{pack['id']}.json"
    out.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), "utf-8")
    shutil.copy(pdf, folder / pdf.name)
    print(f"{out.relative_to(ROOT)}: {out.stat().st_size // 1024} KB, {len(pages)} pages, "
          f"{len(pack['audio'])} clips, {sum(f.stat().st_size for f in folder.glob('*.mp3')) // 1024} KB of audio")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audio", action="store_true")
    build(parser.parse_args().audio)
