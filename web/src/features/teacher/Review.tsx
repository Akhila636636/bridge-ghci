import { languageOf } from "../../lib/language";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { api, ApiError, type Health, type Job } from "../../lib/api";
import { isText, type Pack } from "../../lib/pack";
import { canTranslate } from "../../lib/translate";
import { Icon } from "../../ui/icons";
import { Failed, Loading } from "../../ui/States";
import { Writing } from "../add/Add";
import { sectionTargets, storyTargets, translateHere, untranslated } from "./draft";
import { ChapterLanguage, DoubtItem, FigureItem, ParagraphItem, QuestionItem, StoryItem, TermItem, type ItemProps } from "./items";

export function Review({ id }: { id: string }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [problem, setProblem] = useState("");
  const [closed, setClosed] = useState("");
  const [at, setAt] = useState(0);

  useEffect(() => {
    api.teacher.chapter(id).then(setPack, (e: unknown) => setClosed(e instanceof ApiError ? e.message : "The chapter did not open."));
  }, [id]);

  const approved = useMemo(() => new Set(pack?.review.approved ?? []), [pack]);
  if (closed) return <Failed message={closed} />;
  if (!pack) return <Loading what="Opening the chapter" />;

  const run = async (work: Promise<Pack>): Promise<boolean> => {
    setProblem("");
    try {
      setPack(await work);
      return true;
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "That was not saved. Try again.");
      return false;
    }
  };

  const targets = pack.sections.map((_, i) => sectionTargets(pack, i));
  const stories = storyTargets(pack);
  if (stories.length) targets.push(stories);
  const all = targets.flat();
  const left = all.filter((t) => !approved.has(t)).length;
  const section = pack.sections[at];
  const here = targets[at]!;
  const waiting = here.filter((t) => !approved.has(t));
  const blocks = new Set(section?.blocks.map((b) => b.id));
  const shared = (target: string): ItemProps => ({
    pack,
    target,
    approved: approved.has(target),
    notes: pack.warnings?.[target] ?? [],
    onApprove: () => run(api.teacher.approve(pack.id, [target])),
    onSave: (change) => run(api.teacher.edit(pack.id, target, change)),
  });
  const next = targets.findIndex((list, i) => i !== at && list.some((t) => !approved.has(t)));

  return (
    <ChapterLanguage.Provider value={languageOf(pack.language ?? "te")}>
    <div className="review">
      <header className="review-bar">
        <Link href="/teacher" className="icon-button" aria-label="Back to the desk">
          <Icon name="back" />
        </Link>
        <h1 lang="en">{pack.title.en}</h1>
        <p className="review-count" role="status">
          {all.length === 0 ? "Nothing to check yet" : left === 0 ? "Everything is checked" : `${all.length - left} of ${all.length} checked`}
        </p>
        <Publish pack={pack} left={left} empty={all.length === 0} onPublish={(on) => void run(api.teacher.publish(pack.id, on))} />
      </header>
      <main id="main" className="review-main">
        {problem && (
          <p className="notice" role="alert">
            {problem}
          </p>
        )}
        <Drafting pack={pack} onPack={setPack} />
        <nav className="review-sections" aria-label="Sections">
          {pack.sections.map((s, i) => {
            const open = targets[i]!.filter((t) => !approved.has(t)).length;
            return (
              <button key={s.id} type="button" aria-current={i === at ? "true" : undefined} onClick={() => setAt(i)}>
                <span lang="en">{s.title.en}</span>
                <span className="soft small">{targets[i]!.length === 0 ? "Not translated" : open === 0 ? "Checked" : `${open} left`}</span>
              </button>
            );
          })}
          {stories.length > 0 && (
            <button type="button" aria-current={at === pack.sections.length ? "true" : undefined} onClick={() => setAt(pack.sections.length)}>
              <span>Stories</span>
              <span className="soft small">{stories.every((t) => approved.has(t)) ? "Checked" : `${stories.filter((t) => !approved.has(t)).length} left`}</span>
            </button>
          )}
        </nav>
        <section aria-labelledby="review-section" className="review-list">
          {section ? (
            <>
              <h2 id="review-section" lang="en">
                {section.title.en}
              </h2>
              <p className="soft">A word in double brackets, like [[echo]], opens its meaning when a student taps it.</p>
              {/* The key is the content, so saving one part never wipes what you are typing in another. */}
              {section.blocks.map((b) => (isText(b) ? <ParagraphItem key={JSON.stringify(b)} block={b} {...shared(b.id)} /> : <FigureItem key={b.id + JSON.stringify([b.title, b.caption, b.description])} block={b} {...shared(b.id)} />))}
              {section.questions.length > 0 && <h3>Questions</h3>}
              {section.questions.map((q) => (
                <QuestionItem key={JSON.stringify(q)} question={q} {...shared(q.id)} />
              ))}
              {pack.doubts.some((d) => blocks.has(d.para)) && <h3>Answers to doubts</h3>}
              {pack.doubts
                .filter((d) => blocks.has(d.para))
                .map((d) => (
                  <DoubtItem key={JSON.stringify(d)} doubt={d} {...shared(d.id)} />
                ))}
            </>
          ) : (
            <>
              <h2 id="review-section">Stories for early readers</h2>
              <p className="soft">Read each one as a child of 8 would. A child sees only the ones you have checked.</p>
              {(pack.stories ?? []).map((story) => (
                <StoryItem key={JSON.stringify(story)} story={story} {...shared(story.id)} />
              ))}
            </>
          )}
          {waiting.length > 0 && (
            <div className="review-end">
              <p>
                You have read this part and it is right for your students. This approves the {waiting.length} {waiting.length === 1 ? "part" : "parts"} still open here.
              </p>
              <button
                type="button"
                className="button"
                onClick={() =>
                  void run(api.teacher.approve(pack.id, waiting)).then((ok) => {
                    if (!ok || next < 0) return;
                    setAt(next);
                    scrollTo({ top: 0 });
                  })
                }
              >
                Approve this section
              </button>
            </div>
          )}
          <Words pack={pack} run={shared} />
        </section>
      </main>
    </div>
    </ChapterLanguage.Provider>
  );
}

function Publish({ pack, left, empty, onPublish }: { pack: Pack; left: number; empty: boolean; onPublish: (on: boolean) => void }) {
  if (pack.origin === "sample") return <Link href={`/read/${pack.id}`} className="button quiet">See it as a student</Link>;
  if (pack.published)
    return (
      <button type="button" className="button quiet" onClick={() => onPublish(false)}>
        Take it back
      </button>
    );
  return (
    <button type="button" className="button" disabled={left > 0 || empty} onClick={() => onPublish(true)}>
      Publish to students
    </button>
  );
}

function Words({ pack, run }: { pack: Pack; run: (target: string) => ItemProps }) {
  return (
    <details className="review-words">
      <summary>Science words in this chapter ({Object.keys(pack.glossary).length})</summary>
      {Object.entries(pack.glossary).map(([id, term]) => (
        <TermItem key={id + JSON.stringify(term)} term={term} {...run(`t.${id}`)} />
      ))}
    </details>
  );
}

type Note = { download?: number; done?: number; total?: number };

/** Ways to get a first draft for a chapter that has none: a model on the server, or this browser. */
function Drafting({ pack, onPack }: { pack: Pack; onPack: (pack: Pack) => void }) {
  const [health, setHealth] = useState<Health | null>(null);
  const [browser, setBrowser] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [problem, setProblem] = useState("");
  const stop = useRef(false);

  useEffect(() => {
    api.health().then(setHealth, () => setHealth(null));
    void canTranslate(pack.language ?? "te").then(setBrowser);
    return () => {
      stop.current = true;
    };
  }, [pack.language]);

  if (pack.origin === "sample") return null;
  const language = languageOf(pack.language ?? "te").name;
  const missing = untranslated(pack).length;
  if (missing === 0 && !job && !note) return null;

  const refresh = () => api.teacher.chapter(pack.id).then(onPack, () => undefined);
  const write = () => api.teacher.write(pack.id).then(setJob, (e: unknown) => setProblem(e instanceof ApiError ? e.message : "Writing did not start."));
  const translate = async () => {
    stop.current = false;
    setProblem("");
    setNote({});
    try {
      await translateHere(pack, setNote, async (block, lines) => onPack(await api.teacher.edit(pack.id, block, { lines }, false)), () => stop.current);
    } catch {
      setProblem("The browser's translator stopped. The paragraphs it finished are saved. Try again, or type the translation yourself.");
    }
    setNote(null);
  };

  if (job) return <Writing key={job.id} job={job} onDone={() => void refresh()} />;
  if (note)
    return (
      <div className="writing" role="status">
        <label htmlFor="translate-progress">{note.total ? `Translating paragraph ${Math.min(note.total, (note.done ?? 0) + 1)} of ${note.total}` : `Getting the browser's ${language} ready${note.download ? `, ${Math.round(note.download * 100)}%` : ""}`}</label>
        <progress id="translate-progress" max={note.total ?? 1} value={note.total ? note.done : (note.download ?? 0)} />
      </div>
    );

  return (
    <div className="drafting">
      <h2>{missing === 1 ? "One paragraph has" : `${missing} paragraphs have`} no {language} yet</h2>
      <div className="row">
        {health?.ai.ready && (
          <button type="button" className="button" onClick={() => void write()}>
            Write a first draft with AI
          </button>
        )}
        {browser && (
          <button type="button" className={health?.ai.ready ? "button quiet" : "button"} onClick={() => void translate()}>
            Translate in this browser
          </button>
        )}
      </div>
      <p>
        {health?.ai.ready
          ? `${health.ai.model} writes the ${language}, a simpler English version, questions and answers. You check them before a student sees them.`
          : browser
            ? "Chrome translates on this computer, without a key. It writes only the sentences. You check them before a student sees them."
            : "Type the translation under each paragraph below. To get a machine draft, open this page in Chrome on a computer, or start a model on the server (see the README)."}
      </p>
      {problem && (
        <p className="notice" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
