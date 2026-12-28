import { useSyncExternalStore } from "react";
import type { Lang, Level, Support } from "./pack";
import type { Outcome } from "../engine/fading";

/** Everything Bridge remembers about a reader. It stays on this device. */
export interface ChapterProgress {
  /** Telugu support per section, as decided by the checks. */
  support: Record<string, Support>;
  /** Sections where the reader chose the support by hand. */
  pinned: Record<string, Support>;
  outcomes: Record<string, Record<string, Outcome>>;
  /** Paragraphs where the full Telugu was opened. */
  peeked: string[];
  /** Words to practise, because the English was the problem. */
  words: string[];
}

export interface State {
  ui: Lang;
  level: Level;
  textSize: number;
  contrast: boolean;
  spacing: boolean;
  chapters: Record<string, ChapterProgress>;
  /** Chapters added from this device. */
  mine: string[];
}

const KEY = "bridge.v1";
const EMPTY: State = { ui: "en", level: "standard", textSize: 1, contrast: false, spacing: false, chapters: {}, mine: [] };
export const FRESH: ChapterProgress = { support: {}, pinned: {}, outcomes: {}, peeked: [], words: [] };

function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<State> | null;
    return { ...EMPTY, ...saved };
  } catch {
    return EMPTY;
  }
}

let state = load();
const listeners = new Set<() => void>();

export function update(change: (state: State) => State): void {
  state = change(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private windows and full storage still let the reader read.
  }
  listeners.forEach((listener) => listener());
}

export function updateChapter(id: string, change: (progress: ChapterProgress) => ChapterProgress): void {
  update((s) => ({ ...s, chapters: { ...s.chapters, [id]: change(s.chapters[id] ?? FRESH) } }));
}

export function useStore<T>(select: (state: State) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => select(state),
  );
}

export const useProgress = (id: string) => useStore((s) => s.chapters[id] ?? FRESH);

export const readState = () => state;
