import { useSyncExternalStore } from "react";
import type { Lang, Level, Support } from "./pack";
import type { Outcome } from "../engine/fading";
import { day, type Card } from "../engine/spaced";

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

/** How this learner takes things in, and what their device can manage. */
export interface Profile {
  /** A code from lib/language.ts. */
  language: string;
  /** "listen" and "both" read answers aloud without being asked. */
  intake: "read" | "listen" | "both";
  /** Do not fetch or keep sound files unless asked. */
  saveData: boolean;
}

export interface Child {
  id: string;
  face: string;
  level: number;
  stars: number;
  /** Every placement, oldest first, so day 1 can be set beside day N. */
  placements: { date: string; level: number }[];
  /** Seconds read on each date. */
  seconds: Record<string, number>;
  stories: string[];
  missed: string[];
}

export interface Entry {
  date: string;
  time: string;
  mode: "bridge" | "access" | "foundation";
  what: string;
  detail: string;
}

/** A reading mode a person saved on this device: the reader's level, letter size and line spacing. */
export interface SavedMode {
  id: string;
  name: string;
  level: Level;
  textSize: number;
  spacing: boolean;
}

export interface State {
  /** Modes saved on this device. */
  modes: SavedMode[];
  ui: Lang;
  level: Level;
  textSize: number;
  contrast: boolean;
  spacing: boolean;
  chapters: Record<string, ChapterProgress>;
  /** Chapters added from this device. */
  mine: string[];
  profile: Profile;
  /** Words the reader tapped, waiting to be revised. */
  deck: Card[];
  bookmarks: Record<string, string[]>;
  children: Child[];
  /** The session log. It stays on the device until someone saves it. */
  log: Entry[];
}

const KEY = "bridge.v1";
const EMPTY: State = { modes: [], ui: "en", level: "standard", textSize: 1, contrast: false, spacing: false, chapters: {}, mine: [], profile: { language: "te", intake: "read", saveData: false }, deck: [], bookmarks: {}, children: [], log: [] };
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

export const logIt = (mode: Entry["mode"], what: string, detail = "") =>
  update((s) => {
    const now = new Date();
    return { ...s, log: [...s.log.slice(-999), { date: day(now), time: now.toTimeString().slice(0, 8), mode, what, detail }] };
  });

export const tapped = (chapter: string, term: string) => {
  logIt("bridge", "word tapped", term);
  update((s) => (s.deck.some((c) => c.chapter === chapter && c.term === term) ? s : { ...s, deck: [...s.deck, { chapter, term, box: 0, due: day() }] }));
};
