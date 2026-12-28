import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Mockup } from "../../ui/Mockup";
import { TopBar } from "../../ui/TopBar";
import { Bell } from "./Bell";
import "../../styles/home.css";
import "../../styles/add.css";
import "../../styles/foundation.css";

/**
 * A clickable design for Classes 3 to 5. The placement follows the ASER idea:
 * one child, one adult, one minute, four steps from letters to a story. The
 * reading texts here are our own and are not the ASER test.
 */
const STEPS = [
  { id: "letter", name: "Letters", te: "అక్షరాలు", show: ["గ", "చ", "మ", "ల", "ప"] },
  { id: "word", name: "Words", te: "పదాలు", show: ["గంట", "చెవి", "గాలి", "పాట", "నీరు"] },
  { id: "para", name: "Sentences", te: "వాక్యాలు", show: ["ఇది గంట.", "గంట పెద్దది.", "గంట మోగింది.", "రవి విన్నాడు."] },
  { id: "story", name: "A story", te: "కథ", show: ["గుడిలో ఒక పెద్ద గంట ఉంది.", "లత గంట కొట్టింది.", "గంట వణికింది.", "గాలి కూడా కదిలింది.", "ఆ కదలిక లత చెవికి చేరింది."] },
] as const;

const LESSON: Record<number, string> = {
  0: "గ",
  1: "గంట",
  2: "గంట మోగింది.",
  3: "గంట వణికింది. గాలి కదిలింది.",
  4: "గంట వణికితే గాలి కదులుతుంది. ఆ కదలిక చెవికి చేరితే మనకు వినిపిస్తుంది.",
};

type Place = { stage: "ask"; at: number; low: number; high: number } | { stage: "lesson"; level: number };

export default function Foundation() {
  // Start in the middle, then go up or down, so most children are placed in two or three tries.
  const [place, setPlace] = useState<Place>({ stage: "ask", at: 2, low: -1, high: 4 });
  useEffect(() => {
    document.title = "Foundation mockup · Bridge";
  }, []);

  const answer = (read: boolean) => {
    if (place.stage !== "ask") return;
    const low = read ? place.at : place.low;
    const high = read ? place.high : place.at;
    if (high - low <= 1) setPlace({ stage: "lesson", level: low + 1 });
    else setPlace({ stage: "ask", at: read ? low + 1 : high - 1, low, high });
  };

  return (
    <div className="foundation">
      <TopBar>
        <Link href="/modes">All modes</Link>
      </TopBar>
      <main id="main" className="wide foundation-main">
        <Mockup>You can click through this design. It does not listen to a child yet, and children in Classes 3 to 5 have not tried it.</Mockup>
        {place.stage === "ask" ? <Placement at={place.at} onAnswer={answer} /> : <Lesson level={place.level} onAgain={() => setPlace({ stage: "ask", at: 2, low: -1, high: 4 })} />}
      </main>
    </div>
  );
}

function Placement({ at, onAnswer }: { at: number; onAnswer: (read: boolean) => void }) {
  const step = STEPS[at]!;
  return (
    <section className="placement" aria-labelledby="placement-title">
      <div className="placement-side">
        <h1 id="placement-title">Read this to me</h1>
        <p>One child and one adult. It takes about a minute and decides where the child starts.</p>
        <ol className="ladder" aria-label="Reading steps">
          {[...STEPS].reverse().map((s) => (
            <li key={s.id} aria-current={s.id === step.id ? "step" : undefined}>
              {s.name} <span lang="te">{s.te}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="placement-card">
        <p lang="te" className={`reading ${step.id}`} aria-live="polite">
          {step.show.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </p>
        <div className="placement-answer">
          <button type="button" className="big yes" onClick={() => onAnswer(true)}>
            Read it
          </button>
          <button type="button" className="big" onClick={() => onAnswer(false)}>
            Not yet
          </button>
        </div>
      </div>
    </section>
  );
}

function Lesson({ level, onAgain }: { level: number; onAgain: () => void }) {
  const words = LESSON[level]!.split(" ");
  const [lit, setLit] = useState(-1);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    if (lit < 0) return;
    const timer = setTimeout(() => setLit(lit + 1 < words.length ? lit + 1 : -1), 750);
    return () => clearTimeout(timer);
  }, [lit, words.length]);

  return (
    <section className="lesson" aria-labelledby="lesson-title">
      <div className="lesson-picture">
        <Bell ringing={lit >= 0} />
      </div>
      <div className="lesson-text">
        <h1 id="lesson-title" ref={heading} tabIndex={-1}>
          Starts at: {level === 0 ? "first letters" : STEPS[level - 1]!.name.toLowerCase()}
        </h1>
        <p lang="te" className={`reading at-${level}`}>
          {words.map((w, i) => (
            <button key={i} type="button" className={i === lit ? "lit" : ""} onClick={() => setLit(words.length > 1 ? i : 0)}>
              {w}
            </button>
          ))}
        </p>
        <div className="row">
          <button type="button" className="big yes" onClick={() => setLit(0)}>
            Read with me
          </button>
          <button type="button" className="big" onClick={onAgain}>
            Place another child
          </button>
        </div>
        <p className="soft">The same idea as section 1 of the Sound chapter, cut down to what this child can read.</p>
      </div>
    </section>
  );
}
