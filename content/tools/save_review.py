"""Move a teacher's corrections of the sample chapter from this computer into the repository.

    python content/tools/save_review.py            # reads data/bridge.db
    python content/tools/build_pack.py --audio     # rebuilds the chapter and its voice clips

The corrections land in content/sound/corrections.json, so a reviewer's work is
visible in the history and survives the next rebuild.
"""

from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIELDS = ("title", "caption", "description", "lines", "gist", "en", "te", "q", "a", "script", "roman", "meaning_te", "meaning_en")


def parts(pack: dict) -> dict[str, dict]:
    """Every part a teacher can change, by the name the teacher's desk uses for it."""
    out = {f"t.{key}": term for key, term in pack["glossary"].items()}
    for section in pack["sections"]:
        out |= {item["id"]: item for item in [*section["blocks"], *section["questions"]]}
    return out | {doubt["id"]: doubt for doubt in pack["doubts"]}


def main() -> None:
    database = Path(os.environ.get("BRIDGE_DATA") or ROOT / "data") / "bridge.db"
    if not database.exists():
        raise SystemExit(f"There is no review to save: {database} does not exist. Check the chapter at /teacher/sound first.")
    with sqlite3.connect(database) as db:
        reviewed = json.loads(db.execute("SELECT pack FROM chapters WHERE id = 'sound'").fetchone()[0])
    before = parts(json.loads((ROOT / "web/public/packs/sound.json").read_text("utf-8")))
    target = ROOT / "content/sound/corrections.json"
    saved = json.loads(target.read_text("utf-8")) if target.exists() else {"changed": {}, "added": [], "approved": []}

    changed = 0
    for name, part in parts(reviewed).items():
        if name not in before:
            continue
        difference = {f: part[f] for f in FIELDS if f in part and part[f] != before[name].get(f)}
        if difference:
            changed += 1
            saved["changed"].setdefault(name, {}).update(difference)
    known = {d["id"] for d in saved["added"]}
    saved["added"] += [d for d in reviewed["doubts"] if d["id"] not in before and d["id"] not in known]
    saved["approved"] = reviewed["review"]["approved"]
    target.write_text(json.dumps(saved, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"{target.relative_to(ROOT)}: {changed} new corrections, {len(saved['added'])} added answers, {len(saved['approved'])} parts approved")


if __name__ == "__main__":
    main()
