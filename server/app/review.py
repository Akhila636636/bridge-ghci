"""What students may see, and what a teacher changes."""

from __future__ import annotations

from .quality import check
from .schemas import Doubt, Line, Pack, Question, TextBlock


def needs_review(pack: Pack) -> set[str]:
    """Everything a machine wrote. The book's own words need no approval."""
    items = {b.id for b in pack.texts() if any(line.standard or line.te for line in b.lines)}
    items |= {f.id for f in pack.figures() if f.description.en or f.description.te}
    items |= {q.id for s in pack.sections for q in s.questions if q.by == "ai"}
    items |= {d.id for d in pack.doubts if d.by == "ai"}
    return items


def settle(pack: Pack) -> Pack:
    """Bring the review state and the warnings up to date after a change."""
    waiting = needs_review(pack)
    approved = [i for i in dict.fromkeys(pack.review.approved) if i in waiting or i.startswith("t.")]
    pack.review.approved = approved
    pack.review.state = "approved" if waiting <= set(approved) else "pending"
    pack.warnings = {key: notes for key, notes in check(pack).items() if key not in approved}
    return pack


def for_students(pack: Pack) -> Pack:
    """A published chapter as it is. Any other chapter without the parts nobody has checked."""
    pack.warnings = {}
    if pack.published:
        return pack
    hidden = needs_review(pack) - set(pack.review.approved)
    if not hidden:
        return pack
    for section in pack.sections:
        for block in section.blocks:
            if block.id not in hidden:
                continue
            if isinstance(block, TextBlock):
                block.lines, block.gist = [Line() for _ in block.lines], ""
            else:
                block.description.en = block.description.te = block.title.te = block.caption.te = ""
        section.questions = [q for q in section.questions if q.id not in hidden]
        section.title.te = section.title.te if pack.review.state == "approved" else ""
    pack.doubts = [d for d in pack.doubts if d.id not in hidden]
    pack.held_back = True
    return pack


class Missing(LookupError):
    pass


def edit(pack: Pack, target: str, change: dict[str, object], approve: bool = True) -> Pack:
    """Change one item. A teacher's own correction counts as approved; a machine translation does not."""
    if target.startswith("t."):
        term = pack.glossary.get(target[2:])
        if term is None:
            raise Missing(target)
        pack.glossary[target[2:]] = term.model_validate({**term.model_dump(), **_only(change, "script", "te", "roman", "meaning_te", "meaning_en")})
    else:
        _replace(pack, target, change)
        for clip in (target, f"{target}.gist"):
            pack.audio.pop(clip, None)
    if target.startswith("t."):
        pack.audio.pop(target, None)
    if approve:
        pack.review.approved.append(target)
    pack.version += 1
    return settle(pack)


def _only(change: dict[str, object], *names: str) -> dict[str, object]:
    return {name: change[name] for name in names if name in change}


def _replace(pack: Pack, target: str, change: dict[str, object]) -> None:
    for section in pack.sections:
        for i, block in enumerate(section.blocks):
            if block.id != target:
                continue
            fields = ("lines", "gist") if isinstance(block, TextBlock) else ("title", "caption", "description")
            section.blocks[i] = type(block).model_validate({**block.model_dump(), **_only(change, *fields)})
            return
        for i, question in enumerate(section.questions):
            if question.id == target:
                section.questions[i] = Question.model_validate({**question.model_dump(), **_only(change, "en", "te")})
                return
    for i, doubt in enumerate(pack.doubts):
        if doubt.id == target:
            pack.doubts[i] = Doubt.model_validate({**doubt.model_dump(), **_only(change, "q", "a")})
            return
    raise Missing(target)
