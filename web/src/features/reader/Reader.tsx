import { logIt, readState, tapped } from "../../lib/store";
import { second } from "../../lib/language";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { independence } from "../../engine/fading";
import { isText, levelsIn, type Pack, type Section } from "../../lib/pack";
import { stop, usePlaying } from "../../lib/speech";
import { useProgress, useStore, type ChapterProgress } from "../../lib/store";
import { useWords } from "../../lib/words";
import { supportFor } from "../../lib/support";
import { Braid } from "../../ui/Braid";
import { TermProvider } from "../../ui/Marked";
import { Failed, Loading } from "../../ui/States";
import { TermSheet } from "../../ui/TermSheet";
import { Check } from "../check/Check";
import { DoubtPanel } from "../doubt/DoubtPanel";
import { FigureRow } from "./FigureRow";
import { WorkedExamples } from "./WorkedExample";
import { Paragraph } from "./Paragraph";
import { ReaderBar } from "./ReaderBar";
import { useChapter } from "./useChapter";
import "../../styles/reader.css";

export default function Reader({ id }: { id: string }) {
  const chapter = useChapter(id);
  if (chapter.state === "loading") return <Loading what="Opening the chapter" />;
  if (chapter.state === "failed") return <Failed message={chapter.message} onRetry={chapter.retry} />;
  return <Chapter pack={chapter.pack} />;
}

const jump = (id: string, focus = true) => {
  const target = document.getElementById(id);
  target?.scrollIntoView({ behavior: "smooth", block: "start" });
  if (focus) target?.focus({ preventScroll: true });
};

/** Keep the voice clips for offline use, unless the student is saving data. */
function keepClips(pack: Pack) {
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!saving && !readState().profile.saveData) void navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ keep: Object.values(pack.audio) }));
}

export function Chapter({ pack }: { pack: Pack }) {
  const progress = useProgress(pack.id);
  const chosen = useStore((s) => s.level);
  const levels = levelsIn(pack);
  const level = levels.includes(chosen) ? chosen : "original";
  const [term, setTerm] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [found, setFound] = useState<string | null>(null);
  const here = useSectionInView(pack);
  const playing = usePlaying();
  const words = useWords();
  const from = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.title = `${pack.title.en} · Bridge`;
    keepClips(pack);
    logIt("bridge", "opened", pack.id);
    return stop;
  }, [pack]);

  const show = useCallback((para: string) => {
    setFound(para);
    // Wait for the panel to close, or the page is still locked behind it.
    setTimeout(() => jump(para), 60);
  }, []);
  useEffect(() => {
    if (!found) return;
    const timer = setTimeout(() => setFound(null), 6000);
    return () => clearTimeout(timer);
  }, [found]);

  const terms = useMemo(
    () => ({
      glossary: pack.glossary,
      open: (id: string, element: HTMLElement) => {
        from.current = element;
        setTerm(id);
        tapped(pack.id, id);
      },
    }),
    [pack],
  );

  return (
    <TermProvider value={terms}>
      <div className="reader">
        <ReaderBar pack={pack} here={here} onAsk={() => setAsking(true)} />
        <main id="main">
          <ChapterHead pack={pack} />
          {pack.notice && (
            <p className="notice wrap-note" role="status">
              {pack.notice}
            </p>
          )}
          {pack.sections.map((section, i) => {
            const support = supportFor(pack, progress, section.id);
            const next = pack.sections[i + 1];
            return (
              <section key={section.id} className="chapter-section" aria-labelledby={`${section.id}-title`}>
                <div className="banks" data-support={support}>
                  <header id={section.id} className="block section-head" tabIndex={-1}>
                    <div className="bank en">
                      <h2 id={`${section.id}-title`} lang="en">
                        {section.title.en}
                      </h2>
                      <p className="tag">
                        {words("Page")} {section.page}
                      </p>
                    </div>
                    <div className="bank te" lang={second()}>
                      {support > 0 && section.title.te && <p className="title-te">{section.title.te}</p>}
                    </div>
                  </header>
                  {section.blocks.map((block) =>
                    isText(block) ? (
                      <Paragraph key={block.id} pack={pack} block={block} level={level} support={support} found={found === block.id} />
                    ) : (
                      <FigureRow key={block.id} pack={pack} block={block} support={support} found={found === block.id} />
                    ),
                  )}
                  <WorkedExamples examples={section.examples} />
                </div>
                <Check pack={pack} section={section} next={next} onRevisit={show} onNext={() => jump(next ? next.id : "summary")} />
              </section>
            );
          })}
          <Summary pack={pack} progress={progress} />
        </main>
        {playing.problem && (
          <p className="toast" role="alert">
            {words(playing.problem === "no-telugu-voice" ? "This device has no Telugu voice. Microsoft Edge and most Android phones do." : "The sound could not be played.")}
          </p>
        )}
        <TermSheet
          pack={pack}
          id={term}
          onClose={() => {
            setTerm(null);
            from.current?.focus();
          }}
        />
        <DoubtPanel pack={pack} section={here} open={asking} onClose={() => setAsking(false)} onShow={show} />
      </div>
    </TermProvider>
  );
}

function ChapterHead({ pack }: { pack: Pack }) {
  const words = useWords();
  const progress = useProgress(pack.id);
  return (
    <div className="banks chapter-head" data-support={3}>
      <div className="block">
        <div className="bank en">
          <h1 lang="en">{pack.title.en}</h1>
          <p className="soft">
            {[pack.subject.en, pack.grade].filter(Boolean).join(", ")}
          </p>
        </div>
        <div className="bank te" lang={second()}>
          {pack.title.te && <p className="title-te">{pack.title.te}</p>}
          {pack.subject.te && <p>{pack.subject.te}</p>}
        </div>
      </div>
      <div className="block chapter-notes">
        <div className="bank en">
          {pack.held_back ? (
            <p className="notice">{words("You are reading the book's own words. The Telugu and the questions appear after a teacher has checked them.")}</p>
          ) : (
            <Reviewed pack={pack} />
          )}
        </div>
        <ol className="bank te contents">
          {pack.sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`}>
                <span lang="en">{s.title.en}</span>
                {progress.outcomes[s.id] && <span className="sr"> (checked)</span>}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Reviewed({ pack }: { pack: Pack }) {
  const words = useWords();
  if (pack.origin === "basic") return null;
  if (pack.review.state === "approved") return <p className="soft small">{words("Telugu, questions and answers checked by a teacher.")}</p>;
  return <p className="soft small">{words("The simpler English, the Telugu and the questions were written with AI. A Telugu teacher has not checked them yet.")}</p>;
}

function Summary({ pack, progress }: { pack: Pack; progress: ChapterProgress }) {
  const words = useWords();
  const all = Object.values(progress.outcomes).flatMap((o) => Object.values(o));
  const share = Math.round(independence(all) * 100);
  const spans = pack.sections.map((s) => ({ support: supportFor(pack, progress, s.id), done: Boolean(progress.outcomes[s.id]) }));
  return (
    <section id="summary" className="summary" tabIndex={-1} aria-labelledby="summary-title">
      <div className="narrow stack" style={{ "--gap": "24px" } as React.CSSProperties}>
        <h2 id="summary-title">{words(all.length ? "Your crossing so far" : "This is where your crossing will show")}</h2>
        <Braid spans={spans} size={72} className="summary-braid" />
        {all.length > 0 ? (
          <p className="summary-share">
            <b>{share}%</b> {words("of your answers were right in English, without Telugu.")}
          </p>
        ) : (
          <p>{words("Answer the questions after each section. The Telugu line gets thinner as you need it less.")}</p>
        )}
        {progress.words.length > 0 && (
          <div className="stack">
            <h3>{words("Words to practise")}</h3>
            <Practice pack={pack} ids={progress.words} />
          </div>
        )}
        <p className="soft small credits" lang="en">
          Adapted from{" "}
          {pack.source.url ? (
            <a href={pack.source.url} rel="noreferrer">
              {pack.source.title}
            </a>
          ) : (
            pack.source.title
          )}
          {pack.source.author && ` by ${pack.source.author}`}
          {pack.source.licence_url && (
            <>
              ,{" "}
              <a href={pack.source.licence_url} rel="noreferrer">
                {pack.source.licence}
              </a>
            </>
          )}
          . {pack.source.changes}
        </p>
        <Link href="/" className="button quiet">
          {words("All chapters")}
        </Link>
      </div>
    </section>
  );
}

/** The word in English first. The meaning shows only after she has tried to remember it. */
function Practice({ pack, ids }: { pack: Pack; ids: string[] }) {
  return (
    <ul className="practice">
      {ids
        .filter((id) => pack.glossary[id])
        .map((id) => {
          const t = pack.glossary[id]!;
          return (
            <li key={id}>
              <details>
                <summary lang="en">{t.en}</summary>
                <p lang={second()}>
                  <b>{t.te}</b> {t.meaning_te}
                </p>
              </details>
            </li>
          );
        })}
    </ul>
  );
}

function useSectionInView(pack: Pack): Section {
  const [id, setId] = useState(pack.sections[0]!.id);
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set((e.target as HTMLElement).dataset.id!, e.isIntersecting);
        const first = pack.sections.find((s) => seen.get(s.id));
        if (first) setId(first.id);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    for (const s of pack.sections) {
      const el = document.getElementById(s.id)?.closest<HTMLElement>(".chapter-section");
      if (el) {
        el.dataset.id = s.id;
        observer.observe(el);
      }
    }
    return () => observer.disconnect();
  }, [pack]);
  return pack.sections.find((s) => s.id === id)!;
}
