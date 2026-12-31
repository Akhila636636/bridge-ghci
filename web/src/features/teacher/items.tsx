import { createContext, useContext } from "react";
import { languageOf, type Language } from "../../lib/language";
import { useId, useState, type ReactNode } from "react";
import { plain, sentences } from "../../lib/marks";
import type { Doubt, FigureBlock, Pack, Question, Story, Term, TextBlock } from "../../lib/pack";
import { Icon } from "../../ui/icons";

export interface ItemProps {
  pack: Pack;
  target: string;
  approved: boolean;
  notes: string[];
  onApprove: () => Promise<boolean>;
  onSave: (change: unknown) => Promise<boolean>;
}

/** One thing to check: the book on the left, the machine's version on the right. */
function Item({ approved, notes, page, source, onApprove, onSave, changed, empty = false, children }: { page?: number; source: ReactNode; changed: boolean; empty?: boolean; children: ReactNode } & Pick<ItemProps, "approved" | "notes" | "onApprove"> & { onSave: () => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const act = (work: () => Promise<boolean>) => () => {
    setBusy(true);
    void work().finally(() => setBusy(false));
  };
  return (
    <article className={`item${approved ? " approved" : ""}`}>
      <div className="item-source" lang="en">
        {source}
        {page !== undefined && <p className="soft small">Page {page}</p>}
      </div>
      <div className="item-draft">
        {children}
        {notes.length > 0 && (
          <ul className="item-notes">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        <div className="row">
          {changed ? (
            <button type="button" className="button" disabled={busy} onClick={act(onSave)}>
              Save my version
            </button>
          ) : approved ? (
            <p className="item-done">
              <Icon name="check" size={20} /> Checked
            </p>
          ) : (
            !empty && (
              <button type="button" className="button quiet" disabled={busy} onClick={act(onApprove)}>
                This is right
              </button>
            )
          )}
        </div>
      </div>
    </article>
  );
}

function Text({ label, value, lang, onChange, rows = 2 }: { label: string; value: string; lang: string; onChange: (value: string) => void; rows?: number }) {
  const id = useId();
  return (
    <div className="item-field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="field" lang={lang} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function useDraft<T>(start: T) {
  const [value, setValue] = useState(start);
  return { value, set: (change: Partial<T>) => setValue((v) => ({ ...v, ...change })), changed: JSON.stringify(value) !== JSON.stringify(start) };
}

export function ParagraphItem({ block, ...item }: ItemProps & { block: TextBlock }) {
  const language = useContext(ChapterLanguage);
  const book = sentences(block.original);
  const start = block.lines.length ? block.lines : book.map(() => ({ standard: "", simple: "", te: "" }));
  const [lines, setLines] = useState(start);
  const [gist, setGist] = useState(block.gist);
  const changed = JSON.stringify(lines) !== JSON.stringify(start) || gist !== block.gist;
  const set = (i: number, part: Partial<(typeof lines)[number]>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...part } : l)));
  const drafted = start.some((l) => l.standard);
  return (
    <Item {...item} page={block.page} changed={changed} empty={!start.some((l) => l.te || l.standard)} source={<p>{plain(block.original, item.pack.glossary)}</p>} onSave={() => item.onSave({ lines, gist })}>
      {lines.map((line, i) => (
        <fieldset key={i} className="item-line">
          <legend>{lines.length > 1 ? `Sentence ${i + 1}` : "Sentence"}</legend>
          {drafted ? (
            <>
              <Text label="English" lang="en" value={line.standard} onChange={(standard) => set(i, { standard })} />
              <Text label="Simpler English" lang="en" value={line.simple} onChange={(simple) => set(i, { simple })} />
            </>
          ) : (
            <p className="soft small" lang="en">
              {plain(book[i] ?? "", item.pack.glossary)}
            </p>
          )}
          <Text label={`${language.name}`} lang={language.code} value={line.te} onChange={(te) => set(i, { te })} />
        </fieldset>
      ))}
      <Text label={`Key idea in ${language.name}`} lang={language.code} value={gist} onChange={setGist} />
    </Item>
  );
}

export function FigureItem({ block, ...item }: ItemProps & { block: FigureBlock }) {
  const language = useContext(ChapterLanguage);
  const { value, set, changed } = useDraft({ title: block.title, caption: block.caption, description: block.description, brief: block.brief ?? { en: "", te: "" }, tactile: block.tactile ?? "" });
  return (
    <Item
      {...item}
      page={block.page}
      changed={changed}
      empty={!block.description.en && !block.description.te}
      source={
        <>
          <p>
            <b>{block.title.en}</b>
          </p>
          {block.image && <img src={block.image} alt={block.caption.en || block.title.en} />}
          <p>{block.caption.en}</p>
        </>
      }
      onSave={() => item.onSave(value)}
    >
      <Text label="One sentence: what the figure shows" lang="en" value={value.brief.en} onChange={(en) => set({ brief: { ...value.brief, en } })} />
      <Text label={`The same sentence in ${language.name}`} lang={language.code} value={value.brief.te} onChange={(te) => set({ brief: { ...value.brief, te } })} />
      <Text label="How to make it to be felt by hand (a hint for teachers)" lang="en" rows={2} value={value.tactile} onChange={(tactile) => set({ tactile })} />
      <Text label="Description for someone who cannot see it" lang="en" rows={3} value={value.description.en} onChange={(en) => set({ description: { ...value.description, en } })} />
      <Text label={`The same in ${language.name}`} lang={language.code} rows={3} value={value.description.te} onChange={(te) => set({ description: { ...value.description, te } })} />
      <Text label={`${language.name} caption`} lang={language.code} value={value.caption.te} onChange={(te) => set({ caption: { ...value.caption, te } })} />
    </Item>
  );
}

export function QuestionItem({ question, ...item }: ItemProps & { question: Question }) {
  const language = useContext(ChapterLanguage);
  const { value, set, changed } = useDraft({ en: question.en, te: question.te });
  const option = (lang: "en" | "te", i: number, text: string) => set({ [lang]: { ...value[lang], options: value[lang].options.map((o, n) => (n === i ? text : o)) } });
  return (
    <Item
      {...item}
      changed={changed}
      source={
        <>
          <p>
            <b>{question.en.stem}</b>
          </p>
          <ol className="item-options">
            {question.en.options.map((o, i) => (
              <li key={i} className={i === 0 ? "right" : ""}>
                {o}
                {i === 0 && <span className="soft small"> (right answer)</span>}
              </li>
            ))}
          </ol>
          <p className="soft">{question.en.why}</p>
        </>
      }
      onSave={() => item.onSave(value)}
    >
      <Text label={`Question in ${language.name}`} lang={language.code} value={value.te.stem} onChange={(stem) => set({ te: { ...value.te, stem } })} />
      {value.te.options.map((o, i) => (
        <Text key={i} label={i === 0 ? "Right answer" : `Wrong answer ${i}`} lang="te" rows={1} value={o} onChange={(text) => option("te", i, text)} />
      ))}
      <Text label="Why" lang="te" value={value.te.why} onChange={(why) => set({ te: { ...value.te, why } })} />
      <details>
        <summary>Change the English</summary>
        <Text label="Question" lang="en" value={value.en.stem} onChange={(stem) => set({ en: { ...value.en, stem } })} />
        {value.en.options.map((o, i) => (
          <Text key={i} label={i === 0 ? "Right answer" : `Wrong answer ${i}`} lang="en" rows={1} value={o} onChange={(text) => option("en", i, text)} />
        ))}
        <Text label="Why" lang="en" value={value.en.why} onChange={(why) => set({ en: { ...value.en, why } })} />
      </details>
    </Item>
  );
}

export function DoubtItem({ doubt, ...item }: ItemProps & { doubt: Doubt }) {
  const language = useContext(ChapterLanguage);
  const { value, set, changed } = useDraft({ q: doubt.q, a: doubt.a });
  return (
    <Item
      {...item}
      page={doubt.page}
      changed={changed}
      source={
        <>
          <p>
            <b>{doubt.q.en}</b>
          </p>
          <p>{doubt.a.en}</p>
        </>
      }
      onSave={() => item.onSave(value)}
    >
      <Text label={`Question in ${language.name}`} lang={language.code} rows={1} value={value.q.te} onChange={(te) => set({ q: { ...value.q, te } })} />
      <Text label={`Answer in ${language.name}`} lang={language.code} rows={3} value={value.a.te} onChange={(te) => set({ a: { ...value.a, te } })} />
      <Text label="Answer in English" lang="en" rows={2} value={value.a.en} onChange={(en) => set({ a: { ...value.a, en } })} />
    </Item>
  );
}

export function TermItem({ term, ...item }: ItemProps & { term: Term }) {
  const language = useContext(ChapterLanguage);
  const { value, set, changed } = useDraft({ script: term.script, te: term.te, roman: term.roman, meaning_te: term.meaning_te });
  return (
    <Item
      {...item}
      changed={changed}
      source={
        <>
          <p>
            <b>{term.en}</b>
          </p>
          <p>{term.meaning_en}</p>
        </>
      }
      onSave={() => item.onSave(value)}
    >
      <Text label={`${language.name} word`} lang={language.code} rows={1} value={value.te} onChange={(te) => set({ te })} />
      <Text label={`Meaning in ${language.name}`} lang={language.code} value={value.meaning_te} onChange={(meaning_te) => set({ meaning_te })} />
    </Item>
  );
}

export function StoryItem({ story, ...item }: ItemProps & { story: Story }) {
  const { value, set, changed } = useDraft({ lines: story.lines });
  return (
    <Item
      {...item}
      changed={changed}
      source={
        <p>
          <b>
            <span aria-hidden="true">{story.face}</span> Level {story.level}: {["letters", "words", "sentences", "a story"][story.level - 1]}
          </b>
        </p>
      }
      onSave={() => item.onSave({ lines: value.lines.map((l) => l.trim()).filter(Boolean) })}
    >
      <Text label={`Lines for level ${story.level}, one on each row (${story.id})`} lang="te" rows={4} value={value.lines.join("\n")} onChange={(text) => set({ lines: text.split("\n") })} />
    </Item>
  );
}

export const ChapterLanguage = createContext<Language>(languageOf("te"));
