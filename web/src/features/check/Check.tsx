import { languageOf, second } from "../../lib/language";
import { useEffect, useMemo, useRef, useState } from "react";
import { decide, step, type Outcome } from "../../engine/fading";
import type { Lang, Pack, Question, Section, Support } from "../../lib/pack";
import { logIt, updateChapter, useProgress, useStore } from "../../lib/store";
import { isLimited, supportFor } from "../../lib/support";
import { useWords, type Phrase } from "../../lib/words";
import { Icon } from "../../ui/icons";
import { ReadAloud } from "../../ui/ReadAloud";
import { shuffled } from "./shuffle";

/**
 * Questions after each section. English comes first. If the answer is wrong the
 * same question returns in Telugu, which separates "she could not read it" from
 * "she did not understand it". Only then does Bridge decide how much Telugu the
 * next section needs.
 */
export function Check({ pack, section, next, onNext, onRevisit }: { pack: Pack; section: Section; next: Section | undefined; onNext: () => void; onRevisit: (para: string) => void }) {
  const words = useWords();
  const progress = useProgress(pack.id);
  const saved = progress.outcomes[section.id];
  const [at, setAt] = useState<number | null>(null);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const total = section.questions.length;

  if (total === 0) return null;

  const finish = (all: Record<string, Outcome>) => {
    const paragraphs = section.blocks.filter((b) => b.kind !== "figure").map((b) => b.id);
    logIt("bridge", "check finished", `${section.id}: ${Object.values(all).filter((o) => o === "english").length} of ${total} in English`);
    updateChapter(pack.id, (p) => {
      const now = supportFor(pack, p, section.id);
      const peeked = now === 3 ? 0 : paragraphs.filter((id) => p.peeked.includes(id)).length / Math.max(1, paragraphs.length);
      const after = step(now, decide(Object.values(all), peeked));
      const hard = section.questions.filter((q) => all[q.id] === "language").flatMap((q) => q.terms);
      return {
        ...p,
        outcomes: { ...p.outcomes, [section.id]: all },
        // A chapter still waiting for its Telugu should start with all of it when it arrives.
        support: isLimited(pack) ? p.support : { ...p.support, [section.id]: now, ...(next ? { [next.id]: after } : {}) },
        words: [...new Set([...p.words, ...hard])],
      };
    });
  };

  const record = (question: Question, outcome: Outcome) => {
    const all = { ...outcomes, [question.id]: outcome };
    setOutcomes(all);
    if (at === total - 1) {
      finish(all);
      setAt(null);
    } else setAt(at! + 1);
  };

  if (at === null && saved) {
    return (
      <Result
        pack={pack}
        section={section}
        next={next}
        outcomes={saved}
        onNext={onNext}
        onRevisit={onRevisit}
        onAgain={() => {
          setOutcomes({});
          setAt(0);
        }}
      />
    );
  }

  if (at === null) {
    return (
      <section className="check intro" aria-label={`${words("Check yourself")}, ${section.title.en}`}>
        <div className="check-inner">
          <h3>{words("Check yourself")}</h3>
          <p>{words("{n} questions in English. If one is hard to read, you get it again in Telugu.", { n: total })}</p>
          <button type="button" className="button" onClick={() => setAt(0)}>
            {words("Start the check")}
          </button>
        </div>
      </section>
    );
  }

  const question = section.questions[at]!;
  return <Ask key={question.id} clip={pack.audio[question.id]} question={question} number={at + 1} total={total} last={at === total - 1} onDone={(outcome) => record(question, outcome)} />;
}

type Stage = { lang: Lang; picked: number | null };

function Ask({ clip, question, number, total, last, onDone }: { clip: string | undefined; question: Question; number: number; total: number; last: boolean; onDone: (outcome: Outcome) => void }) {
  const words = useWords();
  const ui = useStore((s) => s.ui);
  const [stage, setStage] = useState<Stage>({ lang: "en", picked: null });
  const heading = useRef<HTMLHeadingElement>(null);
  const { lang, picked } = stage;
  const text = question[lang];
  // The order is fixed per question and language, so the Telugu retry is not a guess by position.
  const order = useMemo(() => shuffled(text.options.length, `${question.id}${lang}`), [question.id, lang, text.options.length]);
  const right = picked === 0;
  const retry = lang === "en" && picked !== null && !right && question.te.stem !== "";
  const settled = picked !== null && !retry;

  useEffect(() => heading.current?.focus(), [lang]);

  const outcome: Outcome = lang === "en" ? (right ? "english" : "concept") : right ? "language" : "concept";

  return (
    <section className={`check ask-${lang}`} aria-label={`${number} / ${total}`}>
      <div className="check-inner" lang={lang}>
        <p className="check-count" lang={ui}>
          {words("{n} of {total}", { n: number, total })}
          {lang === "te" && <span> · {words("In Telugu")}</span>}
        </p>
        <h3 ref={heading} tabIndex={-1} className="check-stem">
          {text.stem}
          <ReadAloud lang={lang} prefix={`q:${question.id}:${lang}`} items={() => [{ key: `q:${question.id}:${lang}`, lang, text: `${text.stem} ${order.map((i) => text.options[i]).join(". ")}`, clip }]} />
        </h3>
        <ul className="options">
          {order.map((option) => {
            const state = picked === null ? "" : option === 0 && (right || settled) ? " right" : option === picked ? " wrong" : " rest";
            return (
              <li key={option}>
                <button type="button" className={`option${state}`} disabled={picked !== null} onClick={() => setStage({ lang, picked: option })}>
                  <span>{text.options[option]}</span>
                  {state === " right" && <Icon name="check" />}
                  {state === " wrong" && <Icon name="close" />}
                </button>
              </li>
            );
          })}
        </ul>
        {picked === null && question.te.stem !== "" && (
          <button type="button" className="link" lang={lang === "en" ? second() : "en"} onClick={() => setStage({ lang: lang === "en" ? "te" : "en", picked: null })}>
            {lang === "te" ? "Answer in English" : `Answer in ${languageOf(second()).native}`}
          </button>
        )}
        <div aria-live="polite" className="check-reply">
          {retry && (
            <>
              <p>
                <b>{words("Not this one")}.</b> {words("Was it the English, or the idea? Try it once more.")}
              </p>
              <button type="button" className="button" lang={second()} onClick={() => setStage({ lang: "te", picked: null })}>
                {second() === "te" ? "తెలుగులో చూడు" : `Show in ${languageOf(second()).native}`}
              </button>
            </>
          )}
          {settled && (
            <>
              <p>
                <b>{right ? words("Right") : words("Not this one")}.</b> {text.why}
              </p>
              {lang === "te" && right && (
                <p lang={ui}>
                  {words("You knew the science. In English it reads:")} <q lang="en">{question.en.options[0]}</q>.
                </p>
              )}
              <button type="button" className="button" onClick={() => onDone(outcome)}>
                {last ? words("See what changed") : words("Next question")}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Result({ pack, section, next, outcomes, onNext, onAgain, onRevisit }: { pack: Pack; section: Section; next: Section | undefined; outcomes: Record<string, Outcome>; onNext: () => void; onAgain: () => void; onRevisit: (para: string) => void }) {
  const words = useWords();
  const progress = useProgress(pack.id);
  const list = section.questions.map((q) => ({ question: q, outcome: outcomes[q.id] ?? "concept" }));
  const count = (kind: Outcome) => list.filter((l) => l.outcome === kind).length;
  const before = isLimited(pack) ? 1 : (progress.support[section.id] ?? 3);
  const after = next && !isLimited(pack) ? (progress.pinned[next.id] ?? progress.support[next.id] ?? before) : before;
  const gaps = list.filter((l) => l.outcome === "concept").map((l) => l.question);

  return (
    <section className="check result" aria-label={`${words("What changed")}, ${section.title.en}`}>
      <div className="check-inner">
        <h3>{words(headline(before, after, Boolean(next)))}</h3>
        <Steps before={before} after={after} />
        <ul className="tally">
          <li>
            <b>{count("english")}</b> {words("right in English")}
          </li>
          <li>
            <b>{count("language")}</b> {words("right in Telugu, so the English was the hard part")}
          </li>
          <li>
            <b>{count("concept")}</b> {words("to look at again")}
          </li>
        </ul>
        {gaps.length > 0 && (
          <p>
            {words("Read again:")}{" "}
            {gaps.map((q, i) => (
              <span key={q.id}>
                {i > 0 && ", "}
                <button type="button" className="link" onClick={() => onRevisit(q.tests)}>
                  {q.en.stem}
                </button>
              </span>
            ))}
          </p>
        )}
        <div className="row">
          <button type="button" className="button" onClick={onNext}>
            {next ? words("Go to the next section") : words("See how you did")}
          </button>
          <button type="button" className="button quiet" onClick={onAgain}>
            {words("Try the questions again")}
          </button>
        </div>
      </div>
    </section>
  );
}

function headline(before: Support, after: Support, more: boolean): Phrase {
  if (!more) return "You have reached the end of the chapter.";
  if (after < before) return after === 0 ? "The next section is all English. Telugu waits until you ask." : "Telugu takes one step back in the next section.";
  if (after > before) return "Telugu comes one step closer in the next section.";
  return after === 0 ? "You are reading in English. Keep going." : "Telugu stays where it is for the next section.";
}

/** Four steps down to the river: how much Telugu there was, and how much comes next. */
function Steps({ before, after }: { before: Support; after: Support }) {
  return (
    <div className="steps" role="img" aria-label={`Telugu support moves from ${before} to ${after}, where 3 is a full translation and 0 is English only.`}>
      {([3, 2, 1, 0] as const).map((level) => (
        <span key={level} data-support={level} className={level === after ? "now" : level === before ? "was" : ""}>
          <i />
        </span>
      ))}
    </div>
  );
}
