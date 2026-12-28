import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { api } from "../../lib/api";
import { isText, type Pack } from "../../lib/pack";
import { stop } from "../../lib/speech";
import { TermProvider } from "../../ui/Marked";
import { Failed, Loading } from "../../ui/States";
import { TermSheet } from "../../ui/TermSheet";
import { TopBar } from "../../ui/TopBar";
import { DoubtPanel } from "../doubt/DoubtPanel";
import { FigureRow } from "../reader/FigureRow";
import { Paragraph } from "../reader/Paragraph";
import { addResult, allResults, clearResults, toCsv, type Group, type Result } from "./results";
import "../../styles/reader.css";
import "../../styles/home.css";
import "../../styles/add.css";
import "../../styles/study.css";

interface Test {
  title: string;
  chapter: string;
  sections: string[];
  minutes: number;
  groups: Group[];
  questions: { id: string; stem: string; options: string[]; answer: number }[];
  pre: { id: string; stem: string; options: string[]; answer: number }[];
}

type Step = { at: "start" } | { at: "pre" } | { at: "read"; from: number } | { at: "quiz"; readSeconds: number; from: number } | { at: "rate"; readSeconds: number; quizSeconds: number; answers: (number | null)[] } | { at: "end" };

/**
 * A small, fair comparison: the same text and the same English questions, read
 * with Bridge or in English only. Results stay on this device until exported.
 */
export default function Study() {
  const [data, setData] = useState<{ test: Test; pack: Pack } | "failed" | null>(null);
  useEffect(() => {
    document.title = "Reading test · Bridge";
    void (async () => {
      try {
        const test = (await (await fetch(`${import.meta.env.BASE_URL}study.json`)).json()) as Test;
        setData({ test, pack: await api.chapter(test.chapter) });
      } catch {
        setData("failed");
      }
    })();
  }, []);
  if (data === null) return <Loading what="Opening the reading test" />;
  if (data === "failed") return <Failed message="The reading test did not load. Open this page once while online." />;
  return <Session {...data} />;
}

const seconds = (from: number) => Math.round((performance.now() - from) / 1000);

function Session({ test, pack }: { test: Test; pack: Pack }) {
  const [step, setStep] = useState<Step>({ at: "start" });
  const [seat, setSeat] = useState(0);
  const [studied, setStudied] = useState<"yes" | "no" | "">("");
  const [pre, setPre] = useState(0);
  const group = test.groups[seat - 1] ?? "english";

  useEffect(() => {
    scrollTo(0, 0);
    stop();
  }, [step.at]);

  if (step.at === "start")
    return (
      <Start
        test={test}
        onStart={(number, before) => {
          setSeat(number);
          setStudied(before);
          setStep({ at: "pre" });
        }}
      />
    );
  if (step.at === "pre")
    return (
      <Quiz
        key="pre"
        questions={test.pre}
        onDone={(answers) => {
          setPre(answers.filter((a, i) => a === test.pre[i]!.answer).length);
          setStep({ at: "read", from: performance.now() });
        }}
      />
    );
  if (step.at === "read") return <Read test={test} pack={pack} group={group} onDone={() => setStep({ at: "quiz", readSeconds: seconds(step.from), from: performance.now() })} />;
  if (step.at === "quiz") return <Quiz key="post" questions={test.questions} onDone={(answers) => setStep({ at: "rate", readSeconds: step.readSeconds, quizSeconds: seconds(step.from), answers })} />;
  if (step.at === "rate")
    return (
      <Rate
        onDone={(ratings) => {
          addResult({
            seat,
            group,
            studied_before: studied,
            date: new Date().toISOString().slice(0, 10),
            pre_score: pre,
            score: step.answers.filter((a, i) => a === test.questions[i]!.answer).length,
            read_seconds: step.readSeconds,
            quiz_seconds: step.quizSeconds,
            ...ratings,
            answers: step.answers.map((a, i) => (a === null ? "-" : a === test.questions[i]!.answer ? "1" : "0")).join(""),
          });
          setStep({ at: "end" });
        }}
      />
    );
  return (
    <Frame>
      <h1>Thank you</h1>
      <p>You are done. Please give the device back.</p>
      <button type="button" className="button" onClick={() => setStep({ at: "start" })}>
        Next student
      </button>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="study">
      <TopBar />
      <main id="main" className="narrow add-main stack" style={{ "--gap": "24px" } as React.CSSProperties}>
        {children}
      </main>
    </div>
  );
}

function Start({ test, onStart }: { test: Test; onStart: (seat: number, studied: "yes" | "no") => void }) {
  const [seat, setSeat] = useState("");
  const [studied, setStudied] = useState<"yes" | "no" | "">("");
  const [consent, setConsent] = useState(false);
  const [results, setResults] = useState(allResults);
  const number = Number(seat);
  const valid = Number.isInteger(number) && number >= 1 && number <= test.groups.length;
  const used = results.some((r) => r.seat === number);

  return (
    <Frame>
      <h1>Reading test</h1>
      <p>
        You answer {test.pre.length} short questions, read two short parts of a science chapter, then answer {test.questions.length} questions. It takes about {test.minutes} minutes. This tests our app, not you. You can stop at any time.
      </p>
      <form
        className="stack"
        style={{ "--gap": "24px" } as React.CSSProperties}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && studied && consent && !used) onStart(number, studied);
        }}
      >
        <div>
          <label htmlFor="seat">Seat number, 1 to {test.groups.length}</label>
          <input id="seat" className="field seat" inputMode="numeric" autoComplete="off" value={seat} onChange={(e) => setSeat(e.target.value.trim())} aria-describedby="seat-note" />
          <p id="seat-note" className="small" role="status">
            {used ? "This seat already has a result on this device." : "Do not write a name anywhere."}
          </p>
        </div>
        <fieldset className="choices">
          <legend>Have you already studied Sound in class this year?</legend>
          {(["yes", "no"] as const).map((v) => (
            <label key={v}>
              <input type="radio" name="studied" checked={studied === v} onChange={() => setStudied(v)} /> {v === "yes" ? "Yes" : "No"}
            </label>
          ))}
        </fieldset>
        <label className="tick">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          The parent or guardian has signed the note, and I agree to take part.
        </label>
        <button type="submit" className="button" disabled={!valid || !studied || !consent || used}>
          Start reading
        </button>
      </form>
      <p>
        <Link href="/study/access">Test for Access (cannot see the page)</Link>. <Link href="/study/levels">Level change for Foundation</Link>. <Link href="/study/log">Session log</Link>.
      </p>
      {results.length > 0 && <Collected results={results} onClear={() => (clearResults(), setResults([]))} />}
    </Frame>
  );
}

function Collected({ results, onClear }: { results: Result[]; onClear: () => void }) {
  const [sure, setSure] = useState(false);
  const save = () => {
    const url = URL.createObjectURL(new Blob([toCsv(results)], { type: "text/csv" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "bridge-reading-test.csv" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const average = (rows: Result[], pick: (r: Result) => number) => (rows.length ? (rows.reduce((t, r) => t + pick(r), 0) / rows.length).toFixed(1) : "–");
  const groups: [Group, string][] = [
    ["bridge", "Read with Bridge"],
    ["english", "Read in English only"],
  ];
  return (
    <section className="collected">
      <h2>For the person running the test</h2>
      <p>
        {results.length} {results.length === 1 ? "result is" : "results are"} saved on this device only.
      </p>
      {results.length > 0 && (
        <table className="group-summary">
          <caption>Average score out of five, before and after reading</caption>
          <thead>
            <tr>
              <th scope="col">Group</th>
              <th scope="col">Students</th>
              <th scope="col">Before</th>
              <th scope="col">After</th>
            </tr>
          </thead>
          <tbody>
            {groups.map(([g, label]) => {
              const rows = results.filter((r) => r.group === g);
              return (
                <tr key={g}>
                  <th scope="row">{label}</th>
                  <td>{rows.length}</td>
                  <td>{average(rows, (r) => r.pre_score)}</td>
                  <td>{average(rows, (r) => r.score)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="row">
        <button type="button" className="button quiet" onClick={save}>
          Save as a spreadsheet file
        </button>
        <button type="button" className="link" onClick={() => (sure ? onClear() : setSure(true))}>
          {sure ? "Yes, delete all results here" : "Delete the results"}
        </button>
      </div>
    </section>
  );
}

function Read({ test, pack, group, onDone }: { test: Test; pack: Pack; group: Group; onDone: () => void }) {
  const [term, setTerm] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const bridge = group === "bridge";
  const sections = pack.sections.filter((s) => test.sections.includes(s.id));
  // The English group sees the same words without anything to tap.
  const bare = useMemo<Pack>(() => ({ ...pack, glossary: {} }), [pack]);
  const shown = bridge ? pack : bare;
  const terms = useMemo(() => ({ glossary: shown.glossary, open: (id: string) => setTerm(id) }), [shown]);
  const level = bridge ? "standard" : "original";
  const strip = (text: string) => text.replace(/\[\[\w+\|([^\]]+)\]\]/g, "$1").replace(/\[\[(\w+)\]\]/g, (_, id: string) => pack.glossary[id]?.en.replace(/ \(.*\)$/, "") ?? id);

  return (
    <TermProvider value={terms}>
      <div className={`study-read${bridge ? "" : " plain"}`}>
        <main id="main">
          <h1 className="sr">{pack.title.en}</h1>
          {sections.map((s) => (
            <section key={s.id} className="chapter-section" aria-labelledby={`${s.id}-title`}>
              <div className="banks" data-support={bridge ? 3 : 0}>
                <header className="block section-head">
                  <div className="bank en">
                    <h2 id={`${s.id}-title`}>{s.title.en}</h2>
                  </div>
                  <div className="bank te" lang="te">
                    {bridge && <p className="title-te">{s.title.te}</p>}
                  </div>
                </header>
                {s.blocks.map((b) =>
                  isText(b) ? (
                    <Paragraph key={b.id} pack={shown} level={level} support={bridge ? 3 : 0} found={false} block={bridge ? b : { ...b, original: strip(b.original), gist: "", lines: b.lines.map(() => ({ standard: "", simple: "", te: "" })) }} />
                  ) : (
                    <FigureRow key={b.id} pack={shown} block={b} support={bridge ? 3 : 0} found={false} />
                  ),
                )}
              </div>
            </section>
          ))}
        </main>
        <section className="study-dock" aria-label="When you have finished">
          <p>When you are ready, go to the questions. You cannot come back to the text.</p>
          {bridge && (
            <button type="button" className="button quiet" onClick={() => setAsking(true)}>
              Ask a doubt
            </button>
          )}
          <button type="button" className="button" onClick={onDone}>
            I have finished reading
          </button>
        </section>
        {bridge && (
          <>
            <TermSheet pack={pack} id={term} onClose={() => setTerm(null)} />
            <DoubtPanel pack={pack} section={sections[0]!} open={asking} onClose={() => setAsking(false)} onShow={(para) => setTimeout(() => document.getElementById(para)?.scrollIntoView({ block: "center" }), 60)} />
          </>
        )}
      </div>
    </TermProvider>
  );
}

function Quiz({ questions, onDone }: { questions: Test["questions"]; onDone: (answers: (number | null)[]) => void }) {
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const at = answers.length;
  useEffect(() => heading.current?.focus(), [at]);
  const question = questions[at];
  if (!question) return null;
  const answer = (choice: number | null) => {
    const all = [...answers, choice];
    if (all.length === questions.length) onDone(all);
    else setAnswers(all);
  };
  return (
    <Frame>
      <p className="soft">
        {at + 1} of {questions.length}
      </p>
      <h1 ref={heading} tabIndex={-1} className="study-stem" lang="en">
        {question.stem}
      </h1>
      <ul className="options" key={question.id}>
        {question.options.map((o, i) => (
          <li key={i}>
            <button type="button" className="option" onClick={() => answer(i)}>
              <span>{o}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="link" onClick={() => answer(null)}>
        I do not know
      </button>
    </Frame>
  );
}

const RATINGS = [
  { id: "sure", ask: "How sure are you about your answers?", low: "Not sure", high: "Very sure" },
  { id: "easy", ask: "How easy was the text to read?", low: "Very hard", high: "Very easy" },
  { id: "again", ask: "Would you like to read your next chapter this way?", low: "No", high: "Yes, very much" },
] as const;

type Ratings = Record<(typeof RATINGS)[number]["id"], number>;

function Rate({ onDone }: { onDone: (ratings: Ratings) => void }) {
  const [picked, setPicked] = useState<Partial<Ratings>>({});
  const complete = RATINGS.every((r) => picked[r.id]);
  return (
    <Frame>
      <h1>Three last questions</h1>
      {RATINGS.map((r) => (
        <fieldset key={r.id} className="scale">
          <legend>{r.ask}</legend>
          <div className="scale-row">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n}>
                <input type="radio" name={r.id} checked={picked[r.id] === n} onChange={() => setPicked({ ...picked, [r.id]: n })} />
                <span>{n}</span>
              </label>
            ))}
          </div>
          <p className="scale-ends small">
            <span>{r.low}</span>
            <span>{r.high}</span>
          </p>
        </fieldset>
      ))}
      <button type="button" className="button" disabled={!complete} onClick={() => onDone(picked as Ratings)}>
        Finish
      </button>
    </Frame>
  );
}
