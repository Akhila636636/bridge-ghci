import { useEffect, useRef, useState, type DragEvent } from "react";
import { Link } from "wouter";
import { api, ApiError, type Health, type Job } from "../../lib/api";
import { isText, type Pack } from "../../lib/pack";
import { readState, update } from "../../lib/store";
import { languageOf } from "../../lib/language";
import { LanguagePick } from "../../ui/LanguagePick";
import { Icon } from "../../ui/icons";
import { TopBar } from "../../ui/TopBar";
import "../../styles/home.css";
import "../../styles/add.css";

const LARGEST = 15 * 1024 * 1024;
const KINDS = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

type State =
  | { step: "choose"; problem?: string }
  | { step: "reading"; name: string }
  | { step: "ready"; pack: Pack; already: boolean; job: Job | null };

/** What is wrong with a file, before it is sent anywhere. */
export function problemWith(file: Pick<File, "size" | "type" | "name">): string | null {
  if (file.size === 0) return "This file is empty.";
  if (file.size > LARGEST) return "This file is larger than 15 MB. Add one chapter at a time.";
  if (!KINDS.includes(file.type) && !/\.(pdf|jpe?g|png|webp)$/i.test(file.name)) return "Bridge reads PDF files and photos (JPG, PNG or WebP).";
  return null;
}

export default function Add() {
  const [state, setState] = useState<State>({ step: "choose" });
  const [server, setServer] = useState<Health | "none" | null>(null);

  useEffect(() => {
    document.title = "Add a chapter · Bridge";
    api.health().then(setServer, () => setServer("none"));
  }, []);

  const take = async (file: File | undefined) => {
    if (!file) return;
    const problem = problemWith(file);
    if (problem) return setState({ step: "choose", problem });
    setState({ step: "reading", name: file.name });
    try {
      const added = await api.add(file, readState().profile.language);
      const pack = await api.chapter(added.chapter);
      if (!pack.published) update((s) => ({ ...s, mine: [...new Set([...s.mine, pack.id])] }));
      setState({ step: "ready", pack, already: added.already, job: added.job });
    } catch (error) {
      setState({ step: "choose", problem: error instanceof ApiError ? error.message : "The file did not go through. Try again." });
    }
  };

  return (
    <div className="add">
      <TopBar />
      <main id="main" className="narrow add-main">
        {state.step === "ready" ? (
          <Ready pack={state.pack} already={state.already} firstJob={state.job} />
        ) : (
          <>
            <h1>Add a chapter</h1>
            <Journey at={state.step === "reading" ? 2 : 1} />
            {server === "none" ? <NoServer /> : <Drop photos={server?.ocr !== false} busy={state.step === "reading" ? state.name : null} problem={state.step === "choose" ? state.problem : undefined} onFile={(f) => void take(f)} />}
          </>
        )}
      </main>
    </div>
  );
}

function NoServer() {
  return (
    <div className="stack">
      <p>This copy of Bridge runs without its server, so it cannot read a new file. The prepared chapters work fully.</p>
      <div className="row">
        <Link href="/read/sound" className="button">
          Read the Sound chapter
        </Link>
      </div>
    </div>
  );
}

function Drop({ photos, busy, problem, onFile }: { photos: boolean; busy: string | null; problem: string | undefined; onFile: (file: File | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!busy) onFile(e.dataTransfer.files[0]);
  };
  return (
    <div className="stack" style={{ "--gap": "20px" } as React.CSSProperties}>
      <div className="pick-first">
        <p>
          <b>Which language should sit beside the English?</b>
          <br />
          <span className="soft small">Choose it before you add the file.</span>
        </p>
        <LanguagePick id="add-language" />
      </div>
      <div className={`drop${over ? " over" : ""}`} onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={drop} aria-busy={busy !== null}>
        {busy ? (
          <div className="drop-reading" role="status">
            <span className="scan" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <p>
              <b>Reading {busy}</b>
              <br />
              Finding the headings, paragraphs and figures.
            </p>
          </div>
        ) : (
          <>
            <Icon name="upload" size={48} />
            <p>{photos ? "One chapter as a PDF, or a clear photo of one page" : "One chapter as a PDF. Photos cannot be read on this server yet."}</p>
            <button type="button" className="button" onClick={() => input.current?.click()}>
              Choose a file
            </button>
            <input
              ref={input}
              type="file"
              className="sr"
              aria-label="Chapter file"
              tabIndex={-1}
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>
      {problem && (
        <p className="notice" role="alert">
          {problem}
        </p>
      )}
      <p className="soft">
        The chapter stays private to people with its link until a teacher publishes it. Add only books you are allowed to use.{" "}
        <a href={`${import.meta.env.BASE_URL}packs/sound/sound-chapter.pdf`} download>
          Try it with our sample PDF
        </a>
      </p>
    </div>
  );
}

function Ready({ pack, already, firstJob }: { pack: Pack; already: boolean; firstJob: Job | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const texts = pack.sections.flatMap((s) => s.blocks).filter(isText);
  const figures = pack.sections.flatMap((s) => s.blocks).length - texts.length;
  const questions = pack.sections.reduce((n, s) => n + s.questions.length, 0);
  const terms = Object.keys(pack.glossary).length;
  const waiting = pack.held_back || pack.origin === "basic";
  const second = languageOf(pack.language ?? "te").name;

  return (
    <div className="stack" style={{ "--gap": "28px" } as React.CSSProperties}>
      <Journey at={3} />
      <div>
        <h1 ref={heading} tabIndex={-1}>
          {pack.title.en}
        </h1>
        <p className="soft">{already ? "Bridge already knows this chapter." : `Split into ${pack.sections.length} sections from ${pack.pages} ${pack.pages === 1 ? "page" : "pages"}.`}</p>
      </div>
      <ol className="found-sections">
        {pack.sections.map((s) => (
          <li key={s.id}>
            <span lang="en">{s.title.en}</span>
            <span className="soft">Page {s.page}</span>
          </li>
        ))}
      </ol>
      <dl className="found-counts">
        {(
          [
            [texts.length, "paragraphs"],
            [figures, "figures"],
            [terms, "science words"],
            [questions, "questions"],
          ] as const
        ).map(([n, name]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      {firstJob && <Writing job={firstJob} />}
      <div className="row">
        <Link href={`/chapter/${pack.id}`} className="button">
          Choose a learner mode
        </Link>
        {waiting && (
          <Link href={`/teacher/${pack.id}`} className="button quiet">
            Add the {second} at the teacher's desk
          </Link>
        )}
      </div>
      {waiting && (
        <p>
          You can read it now in English, tap any science word for its meaning, hear it, and ask what a word means. Full {second} sentences appear after a teacher has checked them.
        </p>
      )}
    </div>
  );
}

/** Follows a writing job. It carries on even if the page is closed. */
export function Writing({ job, onDone }: { job: Job; onDone?: () => void }) {
  const [now, setNow] = useState(job);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (now.state !== "working") return;
    const timer = setTimeout(() => {
      api.job(now.id).then(
        (next) => {
          setNow(next);
          if (next.state !== "working") done.current?.();
        },
        // A dropped connection is not a failed job. Ask again.
        () => setNow({ ...now }),
      );
    }, 1500);
    return () => clearTimeout(timer);
  }, [now]);
  if (now.state === "failed") return <p className="notice" role="alert">{now.detail}</p>;
  if (now.state === "done") return <p className="notice" role="status">The first draft is written. {now.detail}</p>;
  return (
    <div className="writing">
      <label htmlFor="writing-progress">{now.step || "Starting"}</label>
      <progress id="writing-progress" max={Math.max(1, now.total)} value={now.done} />
      <p className="soft small">You can close this page. Writing carries on.</p>
    </div>
  );
}

/** Where the chapter is on its way to a student. */
function Journey({ at }: { at: number }) {
  return (
    <ol className="journey" aria-label="Steps to publish a chapter">
      {["Choose a language and a file", "Bridge reads the chapter", "A teacher checks it", "Students learn"].map((step, i) => (
        <li key={step} className={i + 1 < at ? "done" : ""} aria-current={i + 1 === at ? "step" : undefined}>
          <b aria-hidden="true">{i + 1}</b>
          {step}
        </li>
      ))}
    </ol>
  );
}
