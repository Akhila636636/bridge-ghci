import type { Term } from "./pack";

export type Piece = { text: string; term?: string };

const MARK = /\[\[(\w+)(?:\|([^\]]+))?\]\]/g;

/** Split `Sound is a [[wave]].` into plain text and tappable terms. */
export function pieces(source: string, glossary: Record<string, Term>): Piece[] {
  // "1 087.5 m" must never break across two lines.
  const text = source.replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u202f").replace(/(\d) (?=(?:m|s|Hz)\b)/g, "$1\u00a0");
  const out: Piece[] = [];
  let at = 0;
  for (const match of text.matchAll(MARK)) {
    const [whole, id, shown] = match as unknown as [string, string, string | undefined];
    if (match.index > at) out.push({ text: text.slice(at, match.index) });
    const label = shown ?? glossary[id]?.en.replace(/ \(.*\)$/, "") ?? id;
    out.push(glossary[id] ? { text: label, term: id } : { text: label });
    at = match.index + whole.length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

export const plain = (text: string, glossary: Record<string, Term>) =>
  pieces(text, glossary)
    .map((piece) => piece.text)
    .join("");

/** Terms in the order they first appear. */
export function termsIn(texts: string[]): string[] {
  const found = new Set<string>();
  for (const text of texts) for (const match of text.matchAll(MARK)) found.add(match[1]!);
  return [...found];
}

/** Cut a paragraph into sentences without breaking decimals such as 1.5. */
export function sentences(text: string): string[] {
  return (text.match(/[^.!?]+(?:[.!?](?=\d)[^.!?]*)*[.!?]*["”’)]*\s*/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}
