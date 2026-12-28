export type Group = "bridge" | "english";

export interface Result {
  seat: number;
  group: Group;
  studied_before: string;
  date: string;
  score: number;
  /** Out of five, before reading. */
  pre_score: number;
  read_seconds: number;
  quiz_seconds: number;
  sure: number;
  easy: number;
  again: number;
  /** One character per question: 1 right, 0 wrong, - "I do not know". */
  answers: string;
}

const KEY = "bridge.study";
export const COLUMNS: (keyof Result)[] = ["seat", "group", "studied_before", "date", "pre_score", "score", "read_seconds", "quiz_seconds", "sure", "easy", "again", "answers"];

export function allResults(): Result[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Result[];
  } catch {
    return [];
  }
}

export const addResult = (result: Result) => localStorage.setItem(KEY, JSON.stringify([...allResults(), result]));
export const clearResults = () => localStorage.removeItem(KEY);

/** The apostrophe keeps a spreadsheet from turning 0110111001 into a number. */
export const toCsv = (results: Result[]) => [COLUMNS.join(","), ...results.map((r) => COLUMNS.map((c) => (c === "answers" ? `'${r[c]}` : r[c])).join(","))].join("\r\n") + "\r\n";
