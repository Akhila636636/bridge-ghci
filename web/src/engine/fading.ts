import type { Support } from "../lib/pack";

/**
 * What one check question told us about the student.
 *
 * - `english`:  right in English.
 * - `language`: wrong in English, right in Telugu. She knows the science.
 * - `concept`:  wrong in both. The idea itself needs another look.
 */
export type Outcome = "english" | "language" | "concept";

export type Move = "less" | "same" | "more";

/** Share of a section's questions that must be right in English before Telugu steps back. */
export const READY = 0.75;

/**
 * Decide how much Telugu the next section starts with.
 *
 * The rule is deliberately small enough to explain to a student or a teacher:
 * three of four right in English takes one step away, half or more wrong in
 * both languages puts one step back, and anything else stays put. Opening the
 * full Telugu for most paragraphs counts as still needing it.
 */
export function decide(outcomes: Outcome[], peekedShare = 0): Move {
  if (outcomes.length === 0) return "same";
  const share = (kind: Outcome) => outcomes.filter((o) => o === kind).length / outcomes.length;
  if (share("concept") >= 0.5) return "more";
  if (share("english") >= READY && peekedShare <= 0.5) return "less";
  return "same";
}

export function step(current: Support, move: Move): Support {
  const next = current + (move === "less" ? -1 : move === "more" ? 1 : 0);
  return Math.min(3, Math.max(0, next)) as Support;
}

/** Share of answered questions that were right in English on the first try. */
export function independence(outcomes: Outcome[]): number {
  if (outcomes.length === 0) return 0;
  return outcomes.filter((o) => o === "english").length / outcomes.length;
}
