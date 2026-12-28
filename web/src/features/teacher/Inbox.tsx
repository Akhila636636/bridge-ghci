import { useState, type FormEvent } from "react";
import { api, ApiError, type OpenDoubt } from "../../lib/api";
import { plain } from "../../lib/marks";
import { isText, type ChapterSummary, type Pack } from "../../lib/pack";

/** Doubts the chapter could not answer. An answer written here reaches the next student who asks. */
export function Inbox({ doubts, chapters, onChange }: { doubts: OpenDoubt[]; chapters: ChapterSummary[]; onChange: () => void }) {
  return (
    <section className="inbox" aria-labelledby="inbox-title">
      <h2 id="inbox-title">Doubts without an answer</h2>
      {doubts.length === 0 && <p className="soft">None right now. When a student asks something the chapter does not cover, it lands here without a name.</p>}
      <ul>
        {doubts.map((d) => (
          <OneDoubt key={d.id} doubt={d} title={chapters.find((c) => c.id === d.chapter)?.title.en ?? ""} onChange={onChange} />
        ))}
      </ul>
    </section>
  );
}

function OneDoubt({ doubt, title, onChange }: { doubt: OpenDoubt; title: string; onChange: () => void }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [problem, setProblem] = useState("");
  const fail = (error: unknown) => setProblem(error instanceof ApiError ? error.message : "That did not work. Try again.");

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    api.teacher.answer(doubt.id, { para: get("para"), q_en: "", q_te: "", a_en: get("en"), a_te: get("te") }).then(onChange, fail);
  };

  return (
    <li className="open-doubt">
      <p className="asked">{doubt.text}</p>
      <p className="soft small">
        {title}
        {doubt.count > 1 && `, asked ${doubt.count} times`}
      </p>
      {!pack && (
        <div className="row">
          <button type="button" className="button" onClick={() => api.teacher.chapter(doubt.chapter).then(setPack, fail)}>
            Answer it
          </button>
          <button type="button" className="link" onClick={() => api.teacher.dismiss(doubt.id).then(onChange, fail)}>
            Remove
          </button>
        </div>
      )}
      {pack && (
        <form className="stack" onSubmit={save}>
          <label className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
            Where in the chapter is this explained?
            <select name="para" className="field">
              {pack.sections.map((s) => (
                <optgroup key={s.id} label={s.title.en}>
                  {s.blocks.filter(isText).map((b) => (
                    <option key={b.id} value={b.id}>
                      Page {b.page}: {plain(b.original, pack.glossary).slice(0, 70)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
            Answer in Telugu
            <textarea name="te" lang="te" className="field" rows={3} maxLength={1500} />
          </label>
          <label className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
            Answer in English
            <textarea name="en" lang="en" className="field" rows={3} maxLength={1500} />
          </label>
          <div className="row">
            <button type="submit" className="button">
              Save for every student
            </button>
            <button type="button" className="link" onClick={() => setPack(null)}>
              Not now
            </button>
          </div>
        </form>
      )}
      {problem && (
        <p className="notice" role="alert">
          {problem}
        </p>
      )}
    </li>
  );
}
