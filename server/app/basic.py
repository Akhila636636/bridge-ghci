"""Build a readable pack from an extracted chapter without any AI.

The student gets the book's own words, the science words with Telugu meanings,
word questions in both languages, and answers to "what is ...?" doubts.
"""

from __future__ import annotations

import base64
import random
import re

from . import stories
from .extract import CAPTION, Chapter, Item
from .glossary import EVERYDAY, mark
from .schemas import Both, Doubt, Equation, FigureBlock, Line, Pack, Question, QuestionText, Section, Source, Term, TextBlock

SENTENCE = re.compile(r"[^.!?]+(?:[.!?](?=\d)[^.!?]*)*[.!?]*[\"”’)]*\s*")


def sentences(text: str) -> list[str]:
    """Must cut exactly where web/src/lib/marks.ts cuts, or Telugu would sit beside the wrong sentence."""
    return [s.strip() for s in SENTENCE.findall(text) if s.strip()] or [text]


def build(chapter: Chapter, chapter_id: str, known: dict[str, Term], name: str, language: str = "te") -> Pack:
    useful = {key: term for key, term in known.items() if key not in EVERYDAY}
    title = chapter.title or _name(name)
    groups = _group(chapter.items, title)

    sections: list[Section] = []
    used: list[str] = []
    first_seen: dict[str, tuple[str, int]] = {}
    paragraph = figure = 0
    for number, (heading, items) in enumerate(groups, 1):
        blocks: list[TextBlock | FigureBlock] = []
        for item in items:
            if item.kind == "figure":
                figure += 1
                blocks.append(
                    FigureBlock(
                        id=f"f{figure}",
                        page=item.page,
                        title=Both(en=_figure_title(item.text, figure)),
                        caption=Both(en=_figure_words(item)),
                        rows=item.rows or None,
                        tactile=tactile_hint(bool(item.rows)),
                        image="data:image/webp;base64," + base64.b64encode(item.image or b"").decode() if item.image else None,
                    )
                )
                continue
            paragraph += 1
            text, words = mark(item.text, useful)
            block_id = f"p{paragraph}"
            for word in words:
                first_seen.setdefault(word, (block_id, item.page))
            used += [w for w in words if w not in used]
            formula = equation_in(item.text)
            blocks.append(
                TextBlock(
                    id=block_id,
                    page=item.page,
                    original=text,
                    lines=[Line() for _ in sentences(text)],
                    equation=Equation(text=formula) if formula else None,
                )
            )
        if blocks:
            sections.append(Section(id=f"s{number}", page=blocks[0].page, title=Both(en=heading), blocks=blocks))

    glossary = {key: known[key] for key in used}
    pack = Pack(
        id=chapter_id,
        title=Both(en=title),
        pages=chapter.pages,
        glossary=glossary,
        sections=sections,
        origin="basic",
        source=Source(title=title, changes="Uploaded on this copy of Bridge. The original text is unchanged."),
    )
    pack.language = language
    _word_questions(pack, known)
    if language == "te":
        pack.stories = stories.drafts(pack)
    pack.doubts = [
        Doubt(
            id=f"w.{key}",
            para=first_seen[key][0],
            page=first_seen[key][1],
            by="glossary",
            q=Both(en=f"What is {_article(term.en)}?", te=f"{term.en} అంటే ఏమిటి?"),
            ask=[f"{term.en} ante enti", f"{term.en} meaning", f"{term.te} అంటే ఏమిటి"],
            a=Both(en=term.meaning_en, te=term.meaning_te),
        )
        for key, term in glossary.items()
    ]
    if language != "te":
        _english_only(pack)
    return pack


def _english_only(pack: Pack) -> None:
    """The word list holds Telugu only. Never show it to a reader of another language."""
    pack.glossary = {key: Term(en=t.en, meaning_en=t.meaning_en) for key, t in pack.glossary.items()}
    for section in pack.sections:
        for question in section.questions:
            question.te = QuestionText(stem="", options=[""] * len(question.en.options), why="")
    for doubt in pack.doubts:
        doubt.q.te = doubt.a.te = ""
        doubt.ask = [f"{doubt.q.en.removeprefix('What is ').rstrip('?')} meaning"]


#: "speed = distance ÷ time", "E = mc²", "x^2 + 2x = 0"
FORMULA = re.compile(r"(?<![\w=])([A-Za-z0-9()²³^√π]{1,14}\s*=\s*[A-Za-z0-9()²³^√π.]{1,14}(?:\s*[-+×÷*/]\s*[A-Za-z0-9()²³^√π.]{1,14}){0,6})")


def equation_in(text: str) -> str:
    """The first formula in a paragraph. The app turns it into words."""
    found = FORMULA.search(text)
    return found[1].strip().rstrip(".") if found else ""


def tactile_hint(table: bool) -> str:
    if table:
        return "Make a braille or raised-line copy of the table. Keep one row per line and run a finger guide between columns."
    return "Trace the main shapes with glue or wool on card. Keep only three or four parts, and label each with a different texture."


def _figure_words(item: Item) -> str:
    """The caption, and the words printed in the picture, so a screen reader has them too."""
    inside = "; ".join(item.words)
    return f"{item.text} In the picture: {inside}.".strip() if 0 < len(inside) < 600 else item.text


def _group(items: list[Item], title: str) -> list[tuple[str, list[Item]]]:
    groups: list[tuple[str, list[Item]]] = []
    for item in items:
        if item.kind == "heading":
            groups.append((re.sub(r"^\s*[\d.]+[.)]?\s*", "", item.text) or item.text, []))
        else:
            if not groups:
                groups.append((title, []))
            groups[-1][1].append(item)
    # A heading with nothing under it, or one lone line, joins the next part.
    kept: list[tuple[str, list[Item]]] = []
    for heading, body in groups:
        if not body:
            continue
        if kept and sum(len(i.text) for i in body) < 140 and len(body) < 2:
            kept[-1][1].extend(body)
        else:
            kept.append((heading, body))
    # Without headings, a long chapter is still easier in pieces.
    if len(kept) == 1 and len(kept[0][1]) > 8:
        heading, body = kept[0]
        kept = [(heading if i == 0 else f"{heading}, part {i // 5 + 1}", body[i : i + 5]) for i in range(0, len(body), 5)]
    return kept


def _word_questions(pack: Pack, known: dict[str, Term]) -> None:
    """ "Which word means this?" in both languages, from the word list."""
    count = 0
    asked: set[str] = set()
    for section in pack.sections:
        here = [b for b in section.blocks if isinstance(b, TextBlock)]
        for block in here:
            for key in re.findall(r"\[\[(\w+)", block.original):
                if key in asked or len(section.questions) >= 4 or not known[key].meaning_en:
                    continue
                asked.add(key)
                term = known[key]
                order = random.Random(key)  # noqa: S311 - the same chapter should always give the same questions
                near = [k for k in pack.glossary if k != key and known[k].te != term.te]
                far = [k for k in known if k not in near and k != key and known[k].te != term.te]
                order.shuffle(near)
                order.shuffle(far)
                others = [known[k] for k in (near + far)[:3]]
                count += 1
                section.questions.append(
                    Question(
                        id=f"q{count}",
                        tests=block.id,
                        terms=[key],
                        by="glossary",
                        en=QuestionText(
                            stem=f"Which word means this? “{term.meaning_en}”",
                            options=[term.en, *(o.en for o in others)],
                            why=f"{term.en[0].upper()}{term.en[1:]}: {term.meaning_en}",
                        ),
                        te=QuestionText(
                            stem=f"ఈ అర్థం ఉన్న పదం ఏది? “{term.meaning_te}”",
                            options=[_telugu(term), *(_telugu(o) for o in others)],
                            why=f"{_telugu(term)}: {term.meaning_te}",
                        ),
                    )
                )


def _telugu(term: Term) -> str:
    return term.te if term.te == term.script else f"{term.te} ({term.en})"


def _article(word: str) -> str:
    plain = word in {"matter", "gravity", "heat", "friction"} or word.endswith(("tion", "sis", "ity", "ance", "gen", "ure", "ria", "gy", "tia"))
    return word if plain or word.isupper() else f"{'an' if word[0].lower() in 'aeiou' else 'a'} {word}"


def _figure_title(caption: str, number: int) -> str:
    text = CAPTION.sub("", caption).strip(" .:")
    return text.split(". ")[0][:90] if text else f"Figure {number}"


def _name(filename: str) -> str:
    stem = re.sub(r"\.[A-Za-z0-9]{2,5}$", "", filename)
    return re.sub(r"[_\-\s]+", " ", stem).strip()[:80].capitalize() or "My chapter"
