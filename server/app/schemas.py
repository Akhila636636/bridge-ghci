"""The learning pack. web/src/lib/pack.ts describes the same shape for the app."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Id = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_.-]{1,60}$")]
Short = Annotated[str, StringConstraints(max_length=400, strip_whitespace=True)]
Long = Annotated[str, StringConstraints(max_length=6000, strip_whitespace=True)]
Maker = Literal["ai", "glossary", "teacher"]


class Model(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Both(Model):
    en: Long = ""
    te: Long = ""


class Term(Model):
    en: Short
    script: Short = ""
    te: Short = ""
    roman: Short = ""
    meaning_te: Short = ""
    meaning_en: Short = ""


class Line(Model):
    """One sentence in standard English, simple English and Telugu."""

    standard: Long = ""
    simple: Long = ""
    te: Long = ""


class Equation(Model):
    text: Short
    spoken: Both = Both()


class TextBlock(Model):
    id: Id
    kind: Literal["para", "example"] = "para"
    page: int
    original: Long
    gist: Long = ""
    lines: list[Line] = []
    equation: Equation | None = None


class FigureBlock(Model):
    id: Id
    kind: Literal["figure"] = "figure"
    page: int
    figure: str = "image"
    title: Both = Both()
    caption: Both = Both()
    description: Both = Both()
    #: One sentence, for a quick listen. `description` is the full account.
    brief: Both = Both()
    #: How a teacher could make this figure to be felt by hand.
    tactile: Short = ""
    rows: list[list[Short]] | None = None
    image: str | None = None
    data: list[dict[str, str | int | float]] | None = None


Block = Annotated[TextBlock | FigureBlock, Field(discriminator="kind")]


class QuestionText(Model):
    stem: Long
    options: list[Short] = Field(min_length=2, max_length=5)
    why: Long = ""


class Question(Model):
    id: Id
    tests: Id
    terms: list[Id] = []
    en: QuestionText
    te: QuestionText
    by: Maker = "ai"

    @model_validator(mode="after")
    def same_options(self) -> Question:
        if self.te.stem and len(self.en.options) != len(self.te.options):
            raise ValueError("Both languages need the same number of options")
        if len(set(self.en.options)) != len(self.en.options):
            raise ValueError("Two options are the same")
        return self


class Example(Model):
    """A worked example: the working in both languages, and the answer written the way an exam wants it."""

    id: Id
    page: int
    problem: Both = Both()
    steps: list[Both] = Field(default=[], max_length=8)
    answer: Short = ""
    by: Maker = "ai"


class Section(Model):
    id: Id
    page: int
    title: Both
    blocks: list[Block]
    questions: list[Question] = []
    examples: list[Example] = []


class Doubt(Model):
    id: Id
    para: Id
    page: int
    q: Both
    ask: list[Short] = []
    a: Both
    by: Maker = "ai"


class Story(Model):
    """A few lines of Telugu for an early reader, built on this chapter's topic."""

    id: Id
    level: int = Field(ge=1, le=4)
    title: Short
    face: Short = ""
    lines: list[Short] = Field(min_length=1, max_length=6)
    by: Maker = "ai"


class Source(Model):
    title: Short = ""
    author: Short = ""
    url: Short = ""
    licence: Short = ""
    licence_url: Short = ""
    changes: Long = ""


class Review(Model):
    state: Literal["pending", "approved"] = "pending"
    approved: list[Id] = []


class Pack(Model):
    schema_: int = Field(default=1, alias="schema")
    version: int = 1
    id: Id
    title: Both
    subject: Both = Both()
    grade: Short = ""
    #: The second language. The fields named `te` hold it, whichever it is.
    language: Short = "te"
    pages: int = 1
    origin: Literal["sample", "generated", "basic"] = "basic"
    published: bool = False
    pdf_sha256: str = ""
    written_by: Short = ""
    source: Source = Source()
    review: Review = Review()
    glossary: dict[str, Term] = {}
    sections: list[Section]
    doubts: list[Doubt] = []
    stories: list[Story] = []
    audio: dict[str, str] = {}
    held_back: bool = False
    warnings: dict[str, list[str]] = {}

    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    def texts(self) -> list[TextBlock]:
        return [b for s in self.sections for b in s.blocks if isinstance(b, TextBlock)]

    def figures(self) -> list[FigureBlock]:
        return [b for s in self.sections for b in s.blocks if isinstance(b, FigureBlock)]

    def section_of(self, block: str) -> Section | None:
        return next((s for s in self.sections if any(b.id == block for b in s.blocks)), None)


class SectionName(Model):
    id: str
    title: Both


class Summary(Model):
    id: str
    title: Both
    subject: Both
    grade: str
    language: str = "te"
    sections: list[SectionName]
    origin: str
    published: bool
    review: str

    @classmethod
    def of(cls, pack: Pack) -> Summary:
        return cls(
            id=pack.id,
            title=pack.title,
            subject=pack.subject,
            grade=pack.grade,
            language=pack.language,
            origin=pack.origin,
            sections=[SectionName(id=s.id, title=s.title) for s in pack.sections],
            published=pack.published,
            review=pack.review.state,
        )
