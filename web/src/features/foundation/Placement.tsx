import { useEffect, useRef, useState } from "react";
import { mark, share } from "../../engine/reading";
import { canListen, useListener } from "../../lib/listen";
import { hush, LEVELS, play } from "./data";

/**
 * About one minute, in the order ASER uses: start at words and sentences, go up
 * or down. The microphone suggests; the grown-up beside the child can decide.
 * The reading texts are our own, not the ASER test.
 */
export function Placement({ onDone }: { onDone: (level: number) => void }) {
  const [step, setStep] = useState({ at: 2, low: 0, high: 5 });
  const [left, setLeft] = useState(60);
  const [heard, setHeard] = useState<number | null>(null);
  const done = useRef(false);
  const item = LEVELS[step.at - 1]!;
  const listener = useListener((text) => setHeard(share(mark(item.test, text))));

  const finish = (level: number) => {
    if (done.current) return;
    done.current = true;
    hush();
    onDone(Math.max(1, level));
  };
  useEffect(() => {
    void play("read");
    return hush;
  }, [step.at]);
  useEffect(() => {
    const timer = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, []);

  const answer = (read: boolean) => {
    listener.cancel();
    setHeard(null);
    const low = read ? step.at : step.low;
    const high = read ? step.high : step.at;
    if (high - low <= 1 || left === 0) return finish(low);
    setStep({ at: read ? low + 1 : high - 1, low, high });
  };

  return (
    <section className="kid-card" aria-label="Placement test">
      <progress className="kid-time" max={60} value={left} aria-label="Time left" />
      <p className="kid-read" lang="te">
        {item.test}
      </p>
      <div className="kid-row">
        <button type="button" className="kid-button" aria-label="Hear what to do" onClick={() => void play("read")}>
          🔊
        </button>
        {canListen() && (
          <button type="button" className={`kid-button main${listener.listening ? " live" : ""}`} aria-label="Read it aloud" onClick={() => (hush(), listener.listening ? listener.finish() : listener.start("te", "te-IN"))}>
            🎤
          </button>
        )}
      </div>
      <div className="grown" role="group" aria-label="For the grown-up">
        <span>{heard === null ? "Grown-up:" : `Heard ${Math.round(heard * 100)}% of the words.`}</span>
        <button type="button" className={`kid-button small${heard !== null && heard >= 0.7 ? " pick" : ""}`} aria-label="Read it" onClick={() => answer(true)}>
          ✅
        </button>
        <button type="button" className={`kid-button small${heard !== null && heard < 0.7 ? " pick" : ""}`} aria-label="Not yet" onClick={() => answer(false)}>
          🔁
        </button>
      </div>
    </section>
  );
}
