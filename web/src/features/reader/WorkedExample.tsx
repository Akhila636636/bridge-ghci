import { second } from "../../lib/language";
import type { Example } from "../../lib/pack";
import { useWords } from "../../lib/words";

/** A worked example: the problem, the working step by step in both languages, then the answer as an exam sentence. */
export function WorkedExamples({ examples }: { examples?: Example[] }) {
  const words = useWords();
  const other = second();
  if (!examples?.length) return null;
  return (
    <>
      {examples.map((ex) => (
        <aside key={ex.id} className="worked" id={`worked-${ex.id}`} aria-label={`${words("Worked example")}: ${ex.answer}`}>
          <h3 className="worked-label">{words("Worked example")}</h3>
          <div className="worked-grid">
            <p className="worked-en" lang="en">{ex.problem.en}</p>
            <p className="worked-te" lang={other}>{ex.problem.te}</p>
          </div>
          <ol className="worked-steps">
            {ex.steps.map((step, n) => (
              <li key={n} className="worked-grid">
                <span lang="en">{step.en}</span>
                <span lang={other}>{step.te}</span>
              </li>
            ))}
          </ol>
          <p className="worked-answer"><strong>{words("Answer")}:</strong> <span lang="en">{ex.answer}</span></p>
        </aside>
      ))}
    </>
  );
}
