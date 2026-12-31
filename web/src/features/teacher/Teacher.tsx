import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { api, ApiError, teacherPin, type OpenDoubt } from "../../lib/api";
import type { ChapterSummary } from "../../lib/pack";
import { Failed, Loading } from "../../ui/States";
import { TopBar } from "../../ui/TopBar";
import { Inbox } from "./Inbox";
import { Review } from "./Review";
import "../../styles/reader.css";
import "../../styles/home.css";
import "../../styles/add.css";
import "../../styles/teacher.css";

type Desk = { state: "loading" } | { state: "locked"; wrong: boolean } | { state: "failed"; message: string } | { state: "open"; chapters: ChapterSummary[]; doubts: OpenDoubt[] };

/** Where a teacher checks what students will see. */
export default function Teacher({ id }: { id: string | undefined }) {
  const [desk, setDesk] = useState<Desk>({ state: "loading" });

  const load = useCallback(
    () =>
      Promise.all([api.teacher.chapters(), api.teacher.doubts()]).then(
        ([chapters, doubts]) => setDesk({ state: "open", chapters, doubts }),
        (error: unknown) => {
          if (error instanceof ApiError && error.status === 401) setDesk({ state: "locked", wrong: teacherPin.get() !== "" });
          else setDesk({ state: "failed", message: error instanceof ApiError ? error.message : "The teacher's desk did not open." });
        },
      ),
    [],
  );

  useEffect(() => {
    document.title = "Teacher's desk · Bridge";
    void load();
  }, [load, id]);

  if (desk.state === "loading") return <Loading what="Opening the teacher's desk" />;
  if (desk.state === "failed") return <Failed message={`${desk.message} The teacher's desk needs the Bridge server.`} onRetry={() => void load()} />;
  if (desk.state === "locked") return <Pin wrong={desk.wrong} onEnter={() => void load()} />;
  if (id) return <Review key={id} id={id} />;

  return (
    <div className="desk">
      <TopBar>
        <Link href="/add">Add a chapter</Link>
      </TopBar>
      <main id="main" className="narrow add-main">
        <h1>Teacher's desk</h1>
        <p>Students see machine writing only after you have checked it. Fix a line once and every student gets the fix.</p>
        <ul className="desk-chapters">
          {desk.chapters.map((c) => (
            <li key={c.id}>
              <Link href={`/teacher/${c.id}`}>
                <span lang="en">{c.title.en}</span>
                <Status chapter={c} />
              </Link>
            </li>
          ))}
        </ul>
        <Inbox doubts={desk.doubts} chapters={desk.chapters} onChange={() => void load()} />
      </main>
    </div>
  );
}

function Status({ chapter }: { chapter: ChapterSummary }) {
  if (chapter.review === "approved" && chapter.published) return <span className="tag done">Checked and published</span>;
  if (chapter.review === "approved" && chapter.origin !== "basic") return <span className="tag">Checked, not published</span>;
  if (chapter.origin === "basic") return <span className="tag">Not translated yet</span>;
  return <span className="tag">Waiting for you</span>;
}

function Pin({ wrong, onEnter }: { wrong: boolean; onEnter: () => void }) {
  const [pin, setPin] = useState("");
  const enter = (e: FormEvent) => {
    e.preventDefault();
    teacherPin.set(pin);
    onEnter();
  };
  return (
    <div className="desk">
      <TopBar />
      <main id="main" className="narrow add-main">
        <h1>Teacher's desk</h1>
        <form className="stack pin" onSubmit={enter}>
          <label htmlFor="pin">Teacher's PIN</label>
          <input id="pin" className="field" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} aria-describedby={wrong ? "pin-wrong" : undefined} />
          {wrong && (
            <p id="pin-wrong" role="alert">
              That PIN is not right.
            </p>
          )}
          <button type="submit" className="button" disabled={!pin}>
            Open
          </button>
        </form>
      </main>
    </div>
  );
}
