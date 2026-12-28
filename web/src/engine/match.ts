import { pieces } from "../lib/marks";
import { type Doubt, isText, type Pack, type Term } from "../lib/pack";
import { FILLER, LEXICON } from "./lexicon";

/**
 * Finds the approved answer to a student's doubt. It runs on the device, so it
 * works offline, and it can only ever return something a teacher could check
 * beforehand. It never writes an answer.
 *
 * Doubts arrive in Telugu script, in Telugu typed with English letters, in
 * English, or in a mix. Words are first mapped to shared concepts, so that
 * "echo ante enti", "ప్రతిధ్వని అంటే ఏమిటి" and "what is an echo" look alike.
 * Rare concepts weigh more than common ones. Letter groups then help with
 * spelling differences and small speech recognition mistakes.
 */

export type Answer =
  | { kind: "answer"; doubt: Doubt; score: number }
  | { kind: "choose"; doubts: Doubt[]; score: number }
  | { kind: "passage"; para: string; page: number; text: string; score: number }
  | { kind: "none"; score: number };

export const SURE = 0.6;
/** Enough to ask "did you mean one of these?". Stricter when the doubt has words the chapter never uses. */
export const UNSURE = 0.24;
export const UNSURE_WITH_STRANGERS = 0.4;
/** How far ahead of the runner-up the best answer must be. */
const CLEAR = 0.05;

const JOINERS = /[\u200b-\u200d]/g;

export function normalise(text: string): string {
  return text
    .normalize("NFC")
    .replace(JOINERS, "")
    .toLowerCase()
    .replace(/(\d)[\s,](?=\d{3}\b)/g, "$1")
    .replace(/(\d)\.(?=\d)/g, "$1_")
    .replace(/[^\p{L}\p{M}\p{N}_]+/gu, " ")
    .replace(/_/g, ".")
    .trim();
}

type Vocabulary = { exact: Map<string, string>; prefix: [string, string][]; phrases: [string, string][] };

function vocabulary(glossary: Record<string, Term>): Vocabulary {
  const exact = new Map<string, string>();
  const prefix: [string, string][] = [];
  const phrases: [string, string][] = [];
  const add = (form: string, concept: string) => {
    const key = normalise(form);
    if (!key) return;
    if (key.includes(" ")) phrases.push([key, concept]);
    else if (!exact.has(key)) exact.set(key, concept);
    // Telugu adds endings to a word (పిచ్‌కు, ధ్వనిని), and English adds plurals (echoes).
    if (key.length >= 4 && !key.includes(" ") && (concept.startsWith("#") || /[\u0c00-\u0c7f]/.test(key))) prefix.push([key, concept]);
  };
  for (const [id, term] of Object.entries(glossary)) {
    for (const form of [term.en.replace(/ \(.*\)$/, ""), `${term.en.replace(/ \(.*\)$/, "")}s`, term.script, term.te, term.roman]) add(form, `#${id}`);
  }
  for (const [concept, ...forms] of LEXICON) {
    for (const form of forms) {
      if (form.startsWith("~")) prefix.push([normalise(form.slice(1)), concept!]);
      else add(form, concept!);
    }
  }
  prefix.sort((a, b) => b[0].length - a[0].length);
  phrases.sort((a, b) => b[0].length - a[0].length);
  return { exact, prefix, phrases };
}

function concepts(text: string, vocab: Vocabulary): string[] {
  let rest = ` ${normalise(text)} `;
  const found: string[] = [];
  for (const [phrase, concept] of vocab.phrases) {
    if (rest.includes(` ${phrase} `)) {
      found.push(concept);
      rest = rest.replace(` ${phrase} `, " ");
    }
  }
  for (const word of rest.split(" ")) {
    if (!word) continue;
    const concept = vocab.exact.get(word) ?? vocab.prefix.find(([stem]) => word.startsWith(stem))?.[1];
    if (concept) found.push(concept);
    else if (!FILLER.has(word)) found.push(word);
  }
  return [...new Set(found)];
}

function trigrams(text: string): Set<string> {
  const padded = ` ${normalise(text)} `;
  const out = new Set<string>();
  for (let i = 0; i + 3 <= padded.length; i++) out.add(padded.slice(i, i + 3));
  return out;
}

function overlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const item of a) if (b.has(item)) shared++;
  return (2 * shared) / (a.size + b.size);
}

type Phrasing = { concepts: string[]; grams: Set<string> };
type Entry<T> = { item: T; phrasings: Phrasing[] };

export class Matcher {
  private readonly vocab: Vocabulary;
  private readonly weights = new Map<string, number>();
  private readonly unknown: number;
  private readonly doubts: Entry<Doubt>[];
  private readonly passages: Entry<{ para: string; page: number; text: string }>[];

  constructor(pack: Pack) {
    this.vocab = vocabulary(pack.glossary);
    const phrase = (text: string): Phrasing => ({ concepts: concepts(text, this.vocab), grams: trigrams(text) });

    this.doubts = pack.doubts.map((doubt) => ({ item: doubt, phrasings: [doubt.q.en, doubt.q.te, ...doubt.ask].map(phrase) }));
    this.passages = pack.sections
      .flatMap((section) => section.blocks)
      .filter(isText)
      .map((block) => {
        const text = pieces(block.original, pack.glossary).map((p) => p.text).join("");
        return { item: { para: block.id, page: block.page, text }, phrasings: [phrase(text)] };
      });

    const groups = [...this.doubts, ...this.passages].map((entry) => new Set(entry.phrasings.flatMap((p) => p.concepts)));
    for (const group of groups) for (const concept of group) this.weights.set(concept, (this.weights.get(concept) ?? 0) + 1);
    const total = groups.length + 1;
    for (const [concept, count] of this.weights) {
      const rarity = Math.log(1 + total / count);
      // Question words help to pick between answers but never carry a match alone.
      this.weights.set(concept, concept.startsWith("?") ? rarity * 0.35 : rarity);
    }
    // A word the chapter never uses is strong evidence that the doubt is about something else.
    this.unknown = Math.log(1 + total);
  }

  private weight(concept: string): number {
    return this.weights.get(concept) ?? this.unknown;
  }

  private closeness(asked: Phrasing, known: Phrasing): number {
    const set = new Set(known.concepts);
    const sum = (list: string[]) => list.reduce((total, c) => total + this.weight(c), 0);
    const shared = sum(asked.concepts.filter((c) => set.has(c)));
    const both = sum(asked.concepts) + sum(known.concepts);
    const meaning = both === 0 ? 0 : (2 * shared) / both;
    const score = 0.8 * meaning + 0.2 * overlap(asked.grams, known.grams);
    // "How does sonar work" must not match "How does a tuning fork work".
    const offTopic = asked.concepts.some((c) => c.startsWith("#") && !set.has(c));
    return offTopic ? score * 0.7 : score;
  }

  find(text: string): Answer {
    const asked: Phrasing = { concepts: concepts(text, this.vocab), grams: trigrams(text) };
    const content = asked.concepts.filter((c) => !c.startsWith("?"));
    const strangers = content.filter((c) => !this.weights.has(c)).length;
    const topics = content.filter((c) => c.startsWith("#"));
    const known = content.length - strangers;
    if (known === 0 || (topics.length === 0 && (known === 1 ? strangers > 0 : strangers > known))) return { kind: "none", score: 0 };

    const ranked = this.doubts
      .map((entry) => ({ doubt: entry.item, score: Math.max(...entry.phrasings.map((p) => this.closeness(asked, p))) }))
      .sort((a, b) => b.score - a.score);
    const [best, second] = ranked;
    if (best && best.score >= SURE && (!second || best.score - second.score >= CLEAR || best.score >= 0.85)) {
      return { kind: "answer", doubt: best.doubt, score: best.score };
    }
    const direct = this.passage(asked);
    if (direct && (!best || best.score < 0.45)) return direct;
    const floor = strangers >= known ? UNSURE_WITH_STRANGERS : UNSURE;
    if (best && best.score >= floor) {
      const near = ranked.slice(0, 3).filter((r) => r.score >= Math.max(0.2, best.score - 0.25));
      return { kind: "choose", doubts: near.map((r) => r.doubt), score: best.score };
    }
    return this.aboutTopic(ranked, topics) ?? { kind: "none", score: best?.score ?? 0 };
  }

  /** The doubt names something from the chapter but is worded in a new way: offer the nearest answers on it. */
  private aboutTopic(ranked: { doubt: Doubt; score: number }[], topics: string[]): Answer | null {
    if (topics.length === 0) return null;
    const near = ranked
      .filter(({ doubt, score }) => {
        const entry = this.doubts.find((d) => d.item === doubt)!;
        return score >= 0.12 && entry.phrasings.some((p) => p.concepts.some((c) => topics.includes(c)));
      })
      .slice(0, 3);
    return near.length ? { kind: "choose", doubts: near.map((r) => r.doubt), score: near[0]!.score } : null;
  }

  /** With no prepared answer, point to the paragraph that covers most of what was asked. */
  private passage(asked: Phrasing): Answer | null {
    const content = asked.concepts.filter((c) => !c.startsWith("?"));
    const total = content.reduce((sum, c) => sum + this.weight(c), 0);
    let best: { item: { para: string; page: number; text: string }; score: number } | null = null;
    for (const { item, phrasings } of this.passages) {
      const set = new Set(phrasings[0]!.concepts);
      const score = content.filter((c) => set.has(c)).reduce((sum, c) => sum + this.weight(c), 0) / total;
      if (!best || score > best.score) best = { item, score };
    }
    return best && best.score >= 0.7 ? { kind: "passage", ...best.item, score: best.score } : null;
  }
}
