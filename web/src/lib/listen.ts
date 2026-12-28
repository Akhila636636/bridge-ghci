import { languageOf, second } from "./language";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "./pack";
import { stop as stopSpeaking } from "./speech";

/** The browser's own speech recognition. It needs no key and no account. */
interface Recogniser extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecogniserClass = new () => Recogniser;

export type ListenProblem = "unsupported" | "blocked" | "silent" | "offline" | "failed";

function recogniserClass(): RecogniserClass | undefined {
  const scope = globalThis as unknown as { SpeechRecognition?: RecogniserClass; webkitSpeechRecognition?: RecogniserClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export const canListen = () => recogniserClass() !== undefined;

const PROBLEMS: Record<string, ListenProblem> = {
  "not-allowed": "blocked",
  "service-not-allowed": "blocked",
  "audio-capture": "blocked",
  "no-speech": "silent",
  network: "offline",
  "language-not-supported": "unsupported",
};

/** Listen for one utterance. `onHeard` gets the final words. */
export function useListener(onHeard: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [problem, setProblem] = useState<ListenProblem | null>(null);
  const active = useRef<Recogniser | null>(null);
  const heard = useRef(onHeard);
  useEffect(() => {
    heard.current = onHeard;
  });

  const cancel = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setListening(false);
    setInterim("");
  }, []);

  const start = useCallback((lang: Lang, tag?: string) => {
    const Class = recogniserClass();
    setInterim("");
    if (!Class) return setProblem("unsupported");
    if (!navigator.onLine) return setProblem("offline");
    setProblem(null);
    stopSpeaking();
    const recogniser = new Class();
    recogniser.lang = tag ?? (lang === "te" ? languageOf(second()).tag : "en-IN");
    recogniser.interimResults = true;
    recogniser.maxAlternatives = 1;
    recogniser.continuous = false;
    let final = "";
    let failed = false;
    recogniser.onresult = (event) => {
      let live = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]!;
        if (result.isFinal) final += result[0]!.transcript;
        else live += result[0]!.transcript;
      }
      setInterim((final + live).trim());
    };
    recogniser.onerror = (event) => {
      if (event.error === "aborted") return;
      failed = true;
      setProblem(PROBLEMS[event.error] ?? "failed");
    };
    recogniser.onend = () => {
      if (active.current !== recogniser) return;
      active.current = null;
      setListening(false);
      setInterim("");
      if (final.trim()) heard.current(final.trim());
      else if (!failed) setProblem("silent");
    };
    active.current = recogniser;
    setListening(true);
    try {
      recogniser.start();
    } catch {
      active.current = null;
      setListening(false);
      setProblem("failed");
    }
  }, []);

  const finish = useCallback(() => active.current?.stop(), []);

  useEffect(() => cancel, [cancel]);
  return { listening, interim, problem, start, finish, cancel };
}
