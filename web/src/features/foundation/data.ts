import { day } from "../../engine/spaced";
import type { Pack, Story } from "../../lib/pack";
import { speak, stop } from "../../lib/speech";
import { logIt, update, type Child } from "../../lib/store";
import data from "./stories.json";

export const LEVELS = [
  { level: 1, face: "🔤", name: "Letters", te: "అక్షరాలు", test: "గ చ మ ల ప" },
  { level: 2, face: "🍎", name: "Words", te: "పదాలు", test: "గంట చెవి గాలి పాట నీరు" },
  { level: 3, face: "💬", name: "Sentences", te: "వాక్యాలు", test: "ఇది గంట. గంట మోగింది. రవి విన్నాడు." },
  { level: 4, face: "📖", name: "A story", te: "కథ", test: "గుడిలో ఒక పెద్ద గంట ఉంది. లత గంట కొట్టింది. గంట వణికింది." },
] as const;
export const FACES = ["🦜", "🐘", "🐯", "🐠", "🦋", "🐢"];
/** One sitting stays under ten minutes. */
export const SITTING_SECONDS = 9 * 60 + 30;

const base = import.meta.env.BASE_URL;
export const clipUrl = (name: string) => `${base}packs/foundation/${name}.mp3`;
const storyClip = (story: Story, line: number) => `${story.id.replace(/^st-/, "")}-${line}`;
/** Recordings to keep for use without internet. Only the sample chapter's stories are recorded. */
export const allClips = (pack: Pack) =>
  [...Object.keys(data.phrases), ...(pack.origin === "sample" ? (pack.stories ?? []).flatMap((s) => s.lines.map((_, i) => storyClip(s, i))) : [])].map((n) => `packs/foundation/${n}.mp3`);

/** A recording for the sample chapter; the device's Telugu voice for a chapter someone uploaded. */
export function sayLine(pack: Pack, story: Story, line: number) {
  hush();
  if (pack.origin === "sample") return void play(storyClip(story, line));
  void speak([{ key: `${story.id}-${line}`, lang: "te", text: story.lines[line]! }]);
}

let player: HTMLAudioElement | null = null;
let turn = 0;
/** Play recorded clips one after another. Starting again stops the last one. */
export async function play(...names: string[]) {
  const mine = ++turn;
  player?.pause();
  for (const name of names) {
    if (mine !== turn) return;
    player = new Audio(clipUrl(name));
    await new Promise<void>((done) => {
      player!.onended = player!.onerror = player!.onpause = () => done();
      player!.play().catch(() => done());
    });
  }
}
export const hush = () => {
  turn++;
  stop();
  player?.pause();
};

export const change = (id: string, edit: (child: Child) => Child) => update((s) => ({ ...s, children: s.children.map((c) => (c.id === id ? edit(c) : c)) }));

export function place(id: string, level: number) {
  logIt("foundation", "placed", `${id} level ${level}`);
  change(id, (c) => ({ ...c, level, placements: [...c.placements, { date: day(), level }] }));
}

export function addChild(taken: Child[]) {
  const face = FACES.find((f) => !taken.some((c) => c.face === f));
  if (!face) return;
  const child: Child = { id: `c${Date.now().toString(36)}`, face, level: 0, stars: 0, placements: [], seconds: {}, stories: [], missed: [] };
  update((s) => ({ ...s, children: [...s.children, child] }));
}

/** What happened in the last seven days, for the message to a parent or teacher. */
export function week(child: Child, now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => day(now, -i));
  const seconds = days.map((d) => child.seconds[d] ?? 0);
  return { days: seconds.filter(Boolean).length, minutes: Math.round(seconds.reduce((a, b) => a + b, 0) / 60), stories: child.stories.length, level: child.level };
}

export function weekClips(child: Child): string[] {
  const w = week(child);
  const number = (n: number) => (n <= 20 ? `n${n}` : "many");
  return ["week", "days", number(w.days), "minutes", number(w.minutes), "stories", number(w.stories), `level${w.level || 1}`, "praise"];
}
