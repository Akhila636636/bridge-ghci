"""Turn content/study/study.yaml into the app's reading test and its fixed seating list.

    python content/tools/build_study.py

Everyone gets the questions and the options in the same order. Groups are drawn
in blocks of four with a fixed seed, so the two groups stay the same size even
if some students do not come.
"""

from __future__ import annotations

import json
import random
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def main() -> None:
    study = yaml.safe_load((ROOT / "content/study/study.yaml").read_text("utf-8"))
    draw = random.Random(study["seed"])
    for question in study["questions"]:
        right, options = question["options"][0], question["options"]
        draw.shuffle(options)
        question["answer"] = options.index(right)
    groups: list[str] = []
    while len(groups) < study["seats"]:
        block = ["bridge", "bridge", "english", "english"]
        draw.shuffle(block)
        groups += block
    study["groups"] = groups[: study["seats"]]
    for question in study.get("pre", []):
        right, options = question["options"][0], question["options"]
        draw.shuffle(options)
        question["answer"] = options.index(right)
    out = ROOT / "web/public/study.json"
    out.write_text(json.dumps(study, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"{out.relative_to(ROOT)}: {len(study['questions'])} questions, {study['groups'].count('bridge')} of {len(study['groups'])} seats with Bridge")


if __name__ == "__main__":
    main()
