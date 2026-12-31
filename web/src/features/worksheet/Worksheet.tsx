import { second } from "../../lib/language";
import { useChapter } from "../reader/useChapter";
import { useEffect, useMemo } from "react";
import { Link } from "wouter";
import { shuffled } from "../check/shuffle";
import { Failed, Loading } from "../../ui/States";
import { TopBar } from "../../ui/TopBar";

const LETTERS = ["A", "B", "C", "D", "E"];

/** A worksheet to print: the worked examples and the check questions, with an answer key at the end. */
export default function Worksheet({ id }: { id: string }) {
  // The chapter in the reader's own language, not the Telugu it was prepared in.
  const loaded = useChapter(id);
  const pack = loaded.state === "ready" ? loaded.pack : loaded.state === "failed" ? "failed" : null;
  useEffect(() => {
    document.title = "Worksheet · Bridge";
  }, [id]);

  // Each question's options are shown in one fixed order, and the key is worked out from the same order.
  const layout = useMemo(() => {
    if (!pack || pack === "failed") return new Map<string, number[]>();
    return new Map(pack.sections.flatMap((s) => s.questions.map((q) => [q.id, shuffled(q.en.options.length, q.id)] as const)));
  }, [pack]);

  if (pack === null) return <Loading what="Preparing the worksheet" />;
  if (pack === "failed") return <Failed message="The worksheet did not open." />;

  const examples = pack.sections.flatMap((s) => (s.examples ?? []).map((ex) => ({ section: s, ex })));
  const questions = pack.sections.flatMap((s) => s.questions.map((q) => ({ section: s, q })));
  const empty = examples.length === 0 && questions.length === 0;

  return (
    <div className="worksheet-page">
      <TopBar>
        <Link href={`/access/${pack.id}`}>Back to the chapter</Link>
      </TopBar>
      <main id="main" className="worksheet">
        <div className="no-print worksheet-tools">
          <button type="button" className="button" onClick={() => window.print()}>
            Print this worksheet
          </button>
          <p>Questions and examples appear here once a teacher has approved them.</p>
        </div>
        <h1>{pack.title.en}: worksheet</h1>
        {empty && <p className="notice">This chapter has no approved examples or questions yet.</p>}

        {examples.length > 0 && (
          <section aria-labelledby="ws-examples">
            <h2 id="ws-examples">Worked examples</h2>
            {examples.map(({ section, ex }) => (
              <article key={ex.id} className="ws-item">
                <p className="ws-section">{section.title.en}</p>
                <p>{ex.problem.en}</p>
                {ex.problem.te && <p className="ws-te" lang={second()}>{ex.problem.te}</p>}
                <ol>
                  {ex.steps.map((step, n) => (
                    <li key={n}>{step.en}</li>
                  ))}
                </ol>
                <p>
                  <strong>Answer:</strong> <span className="ws-blank">{ex.answer}</span>
                </p>
              </article>
            ))}
          </section>
        )}

        {questions.length > 0 && (
          <section aria-labelledby="ws-questions">
            <h2 id="ws-questions">Check questions</h2>
            <ol className="ws-questions">
              {questions.map(({ section, q }) => {
                const order = layout.get(q.id) ?? [];
                return (
                  <li key={q.id} className="ws-item">
                    <p className="ws-section">{section.title.en}</p>
                    <p>{q.en.stem}</p>
                    {q.te.stem && <p className="ws-te" lang={second()}>{q.te.stem}</p>}
                    <ul className="ws-options">
                      {order.map((original, n) => (
                        <li key={n}>
                          {LETTERS[n]}. {q.en.options[original]}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>

            <section className="ws-key" aria-labelledby="ws-key">
              <h2 id="ws-key">Answer key</h2>
              <ol>
                {questions.map(({ q }) => {
                  const order = layout.get(q.id) ?? [];
                  const letter = LETTERS[order.indexOf(0)] ?? "";
                  return (
                    <li key={q.id}>
                      {letter}. {q.en.options[0]} <span className="ws-why">({q.en.why})</span>
                    </li>
                  );
                })}
              </ol>
            </section>
          </section>
        )}
      </main>
    </div>
  );
}
