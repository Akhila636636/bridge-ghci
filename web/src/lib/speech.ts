import { languageOf, second } from "./language";
import { useSyncExternalStore } from "react";
import type { Lang } from "./pack";

/**
 * Reading aloud. English uses the device's own voice. Telugu uses the device's
 * Telugu voice when there is one (most Android phones, Microsoft Edge), and
 * otherwise a small recorded clip that came with the chapter.
 */
export interface Utterance {
  /** Identifies what is being read, so the page can highlight it. */
  key: string;
  text: string;
  lang: Lang;
  /** Address of a recorded clip for when the device has no Telugu voice. */
  clip?: string;
}

export interface Playing {
  key: string | null;
  paused: boolean;
  problem: "no-telugu-voice" | "failed" | null;
}

const synth = typeof speechSynthesis === "undefined" ? null : speechSynthesis;
const SILENT: Playing = { key: null, paused: false, problem: null };

let playing: Playing = SILENT;
let audio: HTMLAudioElement | null = null;
let run = 0;
let rate = 0.95;
const listeners = new Set<() => void>();

function set(next: Playing) {
  playing = next;
  listeners.forEach((listener) => listener());
}

export const usePlaying = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => playing,
  );

/** Voices arrive late in some browsers. Asking early gets them ready. */
synth?.getVoices();

function voiceFor(lang: Lang): SpeechSynthesisVoice | undefined {
  const wanted = lang === "te" ? [languageOf(second()).tag.toLowerCase(), second()] : ["en-in", "en-gb", "en"];
  const voices = synth?.getVoices() ?? [];
  for (const prefix of wanted) {
    const match = voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(prefix));
    if (match) return match;
  }
  return undefined;
}

export const hasVoice = (lang: Lang) => voiceFor(lang) !== undefined;

function speakOne(item: Utterance): Promise<"done" | "failed" | "missing"> {
  const voice = voiceFor(item.lang);
  if (item.lang === "te" && !voice) {
    if (!item.clip) return Promise.resolve("missing");
    return new Promise((resolve) => {
      audio = new Audio(import.meta.env.BASE_URL + item.clip);
      audio.playbackRate = rate;
      audio.onended = () => resolve("done");
      audio.onerror = () => resolve("failed");
      audio.play().catch(() => resolve("failed"));
    });
  }
  if (!synth) return Promise.resolve("failed");
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(item.text);
    if (voice) utterance.voice = voice;
    utterance.lang = item.lang === "te" ? languageOf(second()).tag : (voice?.lang ?? "en-IN");
    utterance.rate = rate;
    utterance.onend = () => resolve("done");
    utterance.onerror = (event) => resolve(event.error === "canceled" || event.error === "interrupted" ? "done" : "failed");
    synth.speak(utterance);
  });
}

export function stop() {
  run++;
  synth?.cancel();
  audio?.pause();
  audio = null;
  if (playing.key !== null || playing.problem) set(SILENT);
}

/** Read a list in order. Starting something new stops what was playing. Answers whether all of it was read. */
export async function speak(items: Utterance[]): Promise<boolean> {
  stop();
  const mine = ++run;
  for (const item of items) {
    if (run !== mine) return false;
    set({ key: item.key, paused: false, problem: null });
    const result = await speakOne(item);
    if (run !== mine) return false;
    if (result !== "done") {
      set({ key: null, paused: false, problem: result === "missing" ? "no-telugu-voice" : "failed" });
      return false;
    }
  }
  if (run === mine) set(SILENT);
  return true;
}

export function togglePause() {
  if (playing.key === null) return;
  const paused = !playing.paused;
  if (audio) {
    if (paused) audio.pause();
    else void audio.play();
  } else if (paused) synth?.pause();
  else synth?.resume();
  set({ ...playing, paused });
}

export const setRate = (value: number) => {
  rate = value;
  if (audio) audio.playbackRate = value;
};
