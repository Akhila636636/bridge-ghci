/** The shape of a prepared chapter. The server checks the same shape in server/app/schemas.py. */

export type Lang = "en" | "te";
export type Both = Record<Lang, string>;
export type Level = "simple" | "standard" | "original";

/** How much Telugu a section shows. 3 = beside, 2 = key idea, 1 = words, 0 = only when asked. */
export type Support = 0 | 1 | 2 | 3;

export interface Term {
  en: string;
  script: string;
  te: string;
  roman: string;
  meaning_te: string;
  meaning_en: string;
}

/** One sentence, written three ways, so both languages can light up together. */
export interface Line {
  standard: string;
  simple: string;
  te: string;
}

export interface TextBlock {
  id: string;
  kind: "para" | "example";
  page: number;
  original: string;
  gist: string;
  lines: Line[];
  equation?: { text: string; spoken: Both };
}

export interface FigureBlock {
  id: string;
  kind: "figure";
  page: number;
  figure: string;
  title: Both;
  caption: Both;
  description: Both;
  brief?: Both;
  tactile?: string;
  rows?: string[][] | null;
  image?: string;
  data?: Record<string, string | number>[];
}

export type Block = TextBlock | FigureBlock;

export interface QuestionText {
  stem: string;
  options: string[];
  why: string;
}

/** `options[0]` is always the right answer. The app shuffles before showing. */
export interface Question {
  id: string;
  tests: string;
  terms: string[];
  en: QuestionText;
  te: QuestionText;
}

export interface Example {
  id: string;
  page: number;
  problem: Both;
  steps: Both[];
  answer: string;
  by: string;
}

export interface Section {
  id: string;
  page: number;
  title: Both;
  blocks: Block[];
  questions: Question[];
  examples?: Example[];
}

export interface Doubt {
  id: string;
  para: string;
  page: number;
  q: Both;
  ask: string[];
  a: Both;
}

/** A few lines of Telugu for an early reader, built on the chapter's topic and checked by a teacher. */
export interface Story {
  id: string;
  level: number;
  title: string;
  face: string;
  lines: string[];
  by?: string;
}

export interface Pack {
  stories?: Story[];
  /** Shown to the reader when the chosen language is not ready for this chapter. Set by the app, never stored. */
  notice?: string;
  schema: number;
  version: number;
  id: string;
  title: Both;
  subject: Both;
  grade: string;
  /** The chapter's second language. Uploaded chapters may be in any; the sample is Telugu. */
  language?: string;
  pages: number;
  origin: "sample" | "generated" | "basic";
  published: boolean;
  written_by: string;
  source: { title: string; author: string; url: string; licence: string; licence_url: string; changes: string };
  review: { state: "pending" | "approved"; approved: string[] };
  glossary: Record<string, Term>;
  sections: Section[];
  doubts: Doubt[];
  audio: Record<string, string>;
  /** Set by the server when AI text is held back until a teacher checks it. */
  held_back?: boolean;
  warnings?: Record<string, string[]>;
}

export interface ChapterSummary {
  id: string;
  title: Both;
  subject: Both;
  grade: string;
  sections: { id: string; title: Both }[];
  origin: Pack["origin"];
  published: boolean;
  review: Pack["review"]["state"];
}

export const isText = (block: Block): block is TextBlock => block.kind !== "figure";

export function summarise(pack: Pack): ChapterSummary {
  return {
    id: pack.id,
    title: pack.title,
    subject: pack.subject,
    grade: pack.grade,
    sections: pack.sections.map(({ id, title }) => ({ id, title })),
    origin: pack.origin,
    published: pack.published,
    review: pack.review.state,
  };
}

export const LEVELS: readonly Level[] = ["simple", "standard", "original"];

/** Levels that a chapter really has. A chapter split without AI has only its own words. */
export function levelsIn(pack: Pack): Level[] {
  const texts = pack.sections.flatMap((s) => s.blocks).filter(isText);
  const has = (key: "simple" | "standard") => texts.some((b) => b.lines.some((l) => l[key]));
  return LEVELS.filter((level) => level === "original" || has(level));
}

export const hasTelugu = (block: TextBlock) => block.lines.some((line) => line.te.trim() !== "");
