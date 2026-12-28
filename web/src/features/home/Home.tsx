import { useEffect, useState } from "react";
import { Link } from "wouter";
import { api } from "../../lib/api";
import { languageOf } from "../../lib/language";
import type { ChapterSummary, Support } from "../../lib/pack";
import { FRESH, useStore } from "../../lib/store";
import { Braid } from "../../ui/Braid";
import { TopBar } from "../../ui/TopBar";
import { Icon } from "../../ui/icons";
import { MODES } from "../chapter/modes";
import "../../styles/site.css";

export default function Home() {
  const chapters = useChapters();
  const language = languageOf(useStore((s) => s.profile.language));
  useEffect(() => {
    document.title = "Bridge: one chapter, three ways to learn it";
  }, []);
  return (
    <div className="site">
      <TopBar />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="wrap hero-grid">
            <div>
              <p className="eyebrow">Bridge · for school learners in India</p>
              <h1 id="hero-title">One chapter. Three ways to learn it.</h1>
              <p className="lead">
                Read it beside your own language, listen to it with a screen reader or your voice, or learn to read it with pictures and stories. A teacher checks everything before a student sees it.
              </p>
              <div className="cta">
                <Link href="/read/sound" className="button">
                  Start with the sample chapter
                </Link>
                <Link href="/add" className="button quiet">
                  Use your own chapter
                </Link>
              </div>
            </div>
            <ol className="start-steps" aria-label="How to start">
              <li>
                <b>1</b>
                <span>
                  <strong>Choose a chapter</strong> below, or add your own.
                </span>
              </li>
              <li>
                <b>2</b>
                <span>
                  <strong>Choose your language</strong> at the top. Now showing: {language.native} ({language.name}).
                </span>
              </li>
              <li>
                <b>3</b>
                <span>
                  <strong>Choose a way in</strong>: Bridge, Access or Foundation.
                </span>
              </li>
            </ol>
          </div>
        </section>

        <section className="wrap section" id="chapters" aria-labelledby="chapters-title">
          <h2 id="chapters-title">Chapters</h2>
          <p className="soft">Open a chapter, then choose a way in.</p>
          {chapters.state === "loading" && <p role="status">Looking for chapters…</p>}
          {chapters.state === "failed" && (
            <p className="notice" role="alert">
              The chapters did not load. Check your connection and open this page again.
            </p>
          )}
          <ul className="cards">
            {chapters.list.map((chapter) => (
              <ChapterCard key={chapter.id} chapter={chapter} />
            ))}
            <li>
              <Link href="/add" className="card add-card">
                <Icon name="upload" size={36} />
                <h3>Add your own chapter</h3>
                <p className="soft">A PDF from your textbook, or a clear photo of one page.</p>
              </Link>
            </li>
          </ul>
        </section>

        <section className="wrap section" aria-labelledby="ways-title">
          <h2 id="ways-title">Three ways in</h2>
          <p className="soft">Each way is for one kind of learner and one barrier. All three use the same chapter.</p>
          <ul className="cards three">
            {MODES.map((mode) => (
              <li key={mode.key}>
                <article className={`card mode ${mode.key}`}>
                  <h3>
                    <span aria-hidden="true">{mode.face}</span> {mode.name} <span lang="te" className="native">{mode.te}</span>
                  </h3>
                  <p>{mode.who}</p>
                  <p className="soft small">{mode.barrier}</p>
                  <Link href={mode.path("sound")} className="link">
                    Open {mode.name} with the sample chapter
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </section>

        <section className="band" aria-labelledby="check-title">
          <div className="wrap band-grid">
            <div>
              <h2 id="check-title">Who checks the work?</h2>
              <p>
                Bridge writes a first draft with an AI model, or with a translation service when a key is set. A teacher reads each part at the teacher's desk, corrects it and approves it. Students see only approved parts.
              </p>
            </div>
            <Link href="/teacher" className="button">
              Open the teacher's desk
            </Link>
          </div>
        </section>
      </main>
      <footer className="site-foot">
        <div className="wrap foot-grid">
          <p>Your answers and reading level stay on this device. There is no account and no advertising. A doubt reaches the teacher only when you send it, without your name.</p>
          <p>
            Made by The Marauders for the GHCI 27 Hackathon. <Link href="/study">Take part in the reading test</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

type Shelf = { state: "loading" | "ready" | "failed"; list: ChapterSummary[] };

function useChapters(): Shelf {
  const mine = useStore((s) => s.mine);
  const [shelf, setShelf] = useState<Shelf>({ state: "loading", list: [] });
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const list = await api.chapters();
        // A chapter you added is private until a teacher publishes it, so it is not in the public list.
        const own = await Promise.all(mine.filter((id) => !list.some((c) => c.id === id)).map((id) => api.chapter(id).then((p) => ({ ...p, review: p.review.state }) as ChapterSummary, () => null)));
        if (current) setShelf({ state: "ready", list: [...list, ...own.filter((c) => c !== null)] });
      } catch {
        if (current) setShelf({ state: "failed", list: [] });
      }
    })();
    return () => {
      current = false;
    };
  }, [mine]);
  return shelf;
}

function ChapterCard({ chapter }: { chapter: ChapterSummary }) {
  const progress = useStore((s) => s.chapters)[chapter.id] ?? FRESH;
  const spans = chapter.sections.reduce<{ support: Support; done: boolean }[]>((list, s) => {
    const before: Support = list.length ? list[list.length - 1]!.support : 3;
    return [...list, { support: progress.pinned[s.id] ?? progress.support[s.id] ?? before, done: Boolean(progress.outcomes[s.id]) }];
  }, []);
  const done = spans.filter((s) => s.done).length;
  return (
    <li>
      <Link href={`/chapter/${chapter.id}`} className="card chapter">
        <h3>
          <span lang="en">{chapter.title.en}</span>
        </h3>
        <p className="soft small">
          {chapter.sections.length} sections{done > 0 ? ` · ${done} checked` : ""}
          {!chapter.published && " · waiting for a teacher"}
        </p>
        <Braid spans={spans.slice(0, 8)} size={44} className="shelf-braid" />
        <span className="link">Choose a way in</span>
      </Link>
    </li>
  );
}
