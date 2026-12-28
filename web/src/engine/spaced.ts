/** Spaced revision in boxes: a word you remember waits longer each time; a forgotten one starts again. */
export interface Card {
  chapter: string;
  term: string;
  box: number;
  /** Day it should be seen again, as YYYY-MM-DD. */
  due: string;
}

export const GAPS = [0, 1, 3, 7, 16] as const;

export function day(from = new Date(), plus = 0): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + plus);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const review = (card: Card, remembered: boolean, now = new Date()): Card => {
  const box = remembered ? Math.min(GAPS.length - 1, card.box + 1) : 0;
  return { ...card, box, due: day(now, remembered ? GAPS[box]! : 0) };
};

export const due = (cards: Card[], now = new Date()) => cards.filter((c) => c.due <= day(now)).sort((a, b) => a.box - b.box);
