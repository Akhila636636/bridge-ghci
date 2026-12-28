"""Translate the sample chapter into every language Bridge offers, with Sarvam Translate.

    set SARVAM_API_KEY=your-key
    python content/tools/translate_packs.py                 # every language, missing ones only
    python content/tools/translate_packs.py hi bn           # some languages
    python content/tools/translate_packs.py --force ta      # redo one
    python content/tools/translate_packs.py --dry-run       # count the work, no network

Output: web/public/packs/sound/<code>.json, the same overlay shape as the Hindi one.
Every line is a machine translation. Each language is unchecked until a native
speaker has read it, so the app shows it as machine-written.

Sarvam's text endpoint takes up to 2000 characters a call. The rate limit on the
pay-as-you-go plan is 60 calls a minute, so this runs about one call a second.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "web/public/packs/sound.json"
OUT = ROOT / "web/public/packs/sound"
URL = "https://api.sarvam.ai/translate"
MODEL = "sarvam-translate:v1"
LIMIT = 1900  # under the 2000 characters the endpoint accepts
GAP = 1.1  # seconds between calls, to stay under 60 a minute

# The same codes as web/src/lib/language.ts. Sarvam's code for each one.
LANGUAGES = {
    "hi": "hi-IN", "bn": "bn-IN", "mr": "mr-IN", "ta": "ta-IN", "kn": "kn-IN", "ml": "ml-IN", "gu": "gu-IN",
    "pa": "pa-IN", "ur": "ur-IN", "or": "od-IN", "as": "as-IN", "ne": "ne-IN", "sa": "sa-IN", "sd": "sd-IN",
    "ks": "ks-IN", "kok": "kok-IN", "mai": "mai-IN", "doi": "doi-IN", "brx": "brx-IN", "mni": "mni-IN", "sat": "sat-IN",
}
SENTENCE = re.compile(r"(?<=[.!?])\s+")


def chunks(text: str) -> list[str]:
    """Sentences packed up to the limit, so a call never cuts a sentence in half."""
    out, current = [], ""
    for sentence in SENTENCE.split(text.strip()):
        if len(sentence) > LIMIT:
            sentence = sentence[:LIMIT]
        if current and len(current) + 1 + len(sentence) > LIMIT:
            out.append(current)
            current = sentence
        else:
            current = f"{current} {sentence}".strip()
    if current:
        out.append(current)
    return out


class Translator:
    def __init__(self, key: str, client: httpx.Client | None = None) -> None:
        self.calls = 0
        self.http = client or httpx.Client(timeout=60)
        self.key = key

    def __call__(self, text: str, target: str) -> str:
        if not text.strip():
            return ""
        pieces = []
        for part in chunks(text):
            for attempt in range(4):
                time.sleep(GAP)
                self.calls += 1
                response = self.http.post(
                    URL,
                    headers={"api-subscription-key": self.key, "Content-Type": "application/json"},
                    json={
                        "input": part,
                        "source_language_code": "en-IN",
                        "target_language_code": target,
                        "model": MODEL,
                        "mode": "formal",
                        "numerals_format": "international",
                    },
                )
                if response.status_code in (429, 503) and attempt < 3:
                    time.sleep(10 * (attempt + 1))
                    continue
                if response.is_error:
                    raise SystemExit(f"Sarvam answered {response.status_code} for {target}: {response.text[:200]}")
                pieces.append(response.json()["translated_text"])
                break
        return " ".join(pieces)


def overlay(pack: dict, t) -> dict:
    """The same shape as the Hindi overlay: the translation fills the Telugu slot."""
    glossary = {}
    for key, term in pack["glossary"].items():
        glossary[key] = {"script": "", "te": t(term["en"]), "roman": "", "meaning_te": t(term.get("meaning_en", ""))}
    blocks = {}
    for section in pack["sections"]:
        for block in section["blocks"]:
            if block["kind"] == "figure":
                blocks[block["id"]] = {
                    "title": t(block["title"]["en"]),
                    "caption": t(block["caption"]["en"]),
                    "description": t(block["description"]["en"]),
                    "brief": t(block.get("brief", {}).get("en", "")),
                }
            else:
                blocks[block["id"]] = {"gist": t(block.get("gist", "")), "lines": [t(line["standard"]) for line in block["lines"]]}
    return {
        "title": t(pack["title"]["en"]),
        "subject": t(pack.get("subject", {}).get("en", "")),
        "sections": {s["id"]: t(s["title"]["en"]) for s in pack["sections"]},
        "blocks": blocks,
        "questions": {q["id"]: {"stem": t(q["en"]["stem"]), "options": [t(o) for o in q["en"]["options"]], "why": t(q["en"].get("why", ""))} for s in pack["sections"] for q in s["questions"]},
        "doubts": {d["id"]: {"q": t(d["q"]["en"]), "a": t(d["a"]["en"])} for d in pack["doubts"]},
        "glossary": glossary,
    }


def strings(pack: dict) -> int:
    count = 1 + len(pack["sections"]) + len(pack["glossary"]) + len(pack["doubts"]) * 2
    for section in pack["sections"]:
        count += sum(len(q["en"]["options"]) + 2 for q in section["questions"])
        for block in section["blocks"]:
            count += len(block["lines"]) if block["kind"] != "figure" else 4
    return count


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("codes", nargs="*", help="language codes such as hi bn; default all")
    parser.add_argument("--force", action="store_true", help="translate again even if a file exists")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    wanted = args.codes or list(LANGUAGES)
    unknown = [c for c in wanted if c not in LANGUAGES]
    if unknown:
        raise SystemExit(f"Not a language Bridge offers: {', '.join(unknown)}")
    pack = json.loads(PACK.read_text("utf-8"))
    todo = [c for c in wanted if args.force or not (OUT / f"{c}.json").exists()]
    per = strings(pack)
    print(f"{len(todo)} language(s), about {per} strings each, roughly {per * len(todo) // 60 + 1} minutes at 60 calls a minute")
    if args.dry_run or not todo:
        return
    key = os.environ.get("SARVAM_API_KEY", "").strip()
    if not key:
        sys.exit("Set SARVAM_API_KEY first.")
    OUT.mkdir(parents=True, exist_ok=True)
    translator = Translator(key)
    for code in todo:
        target = LANGUAGES[code]
        print(f"{code} ({target}) ...", flush=True)
        data = overlay(pack, lambda text, target=target: translator(text, target))
        (OUT / f"{code}.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), "utf-8")
    print(f"Done. {translator.calls} calls. Each file is a machine translation: ask a native speaker to check it.")


if __name__ == "__main__":
    main()
