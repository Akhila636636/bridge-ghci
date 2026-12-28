import { useEffect, useState } from "react";
import { Link } from "wouter";
import { api } from "../../lib/api";
import type { ChapterSummary, Support } from "../../lib/pack";
import { FRESH, useStore } from "../../lib/store";
import { Braid, Logo } from "../../ui/Braid";
import { Icon } from "../../ui/icons";
import { SettingsSheet } from "../reader/ReaderBar";
import "../../styles/reader.css";
import "../../styles/home.css";

const STAGE = ["English only", "Telugu for the hard words", "The key idea in Telugu", "Full Telugu beside the English"] as const;

export default function Home() {
  const [settings, setSettings] = useState(false);
  const chapters = useChapters();
  useEffect(() => {
    document.title = "Bridge";
  }, []);
  return (
    <div className="home">
      <header className="home-bar wide">
        <Logo />
        <nav aria-label="Main">
          <Link href="/add">Add a chapter</Link>
          <Link href="/teacher">Teacher's desk</Link>
        </nav>
        <button type="button" className="icon-button" aria-label="Settings" onClick={() => setSettings(true)}>
          <Icon name="text" />
        </button>
      </header>
      <main id="main">
        <Hero />
        <Shelf chapters={chapters} />
        <Modes />
      </main>
      <footer className="home-foot">
        <div className="wide">
          <p>
            Your answers and reading level stay on this device. There is no account and no advertising. A doubt goes to the teacher only when you press send, and without your name.
          </p>
          <p>
            Made by The Marauders for the GHCI 27 Hackathon. <Link href="/study">Take part in the reading test</Link>
          </p>
        </div>
      </footer>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}

/** The first screen is the product: move the slider and the Telugu steps aside. */
function Hero() {
  const [support, setSupport] = useState<Support>(3);
  return (
    <section className="hero banks" data-support={support} aria-labelledby="hero-title">
      <div className="block">
        <div className="bank en">
          <h1 id="hero-title">Start with Telugu beside you. Finish in English.</h1>
        </div>
        <div className="bank te hero-te" lang="te">
          {support >= 2 && <p>తెలుగుతో మొదలుపెట్టండి. English తో ముగించండి.</p>}
        </div>
      </div>
      <div className="block hero-sample">
        <div className="bank en" lang="en">
          <p>
            If the pulse enters your ear, it makes your <u>eardrum</u> <u>vibrate</u>. That is how you hear.
          </p>
        </div>
        <div className="bank te" lang="te" aria-live="polite">
          {support === 3 && (
            <p>
              ఆ pulse మీ చెవిలోకి వెళ్తే, అది <u>eardrum</u> ను <u>vibrate</u> చేస్తుంది. అలా మీకు వినిపిస్తుంది.
            </p>
          )}
          {support === 2 && <p>చెవిలోని eardrum కదిలితే మనకు వినిపిస్తుంది.</p>}
          {support === 1 && (
            <p>
              <b>కర్ణభేరి</b>
              <br />
              <b>కంపనం</b>
            </p>
          )}
        </div>
      </div>
      <div className="block hero-control">
        <div className="hero-slider">
          <label htmlFor="hero-range">
            As you learn, Telugu steps back. <span>Try it.</span>
          </label>
          <input id="hero-range" className="range" type="range" min={0} max={3} step={1} value={3 - support} aria-valuetext={STAGE[support]} onChange={(e) => setSupport((3 - Number(e.target.value)) as Support)} />
          <p aria-hidden="true">{STAGE[support]}</p>
        </div>
        <Link href="/read/sound" className="button">
          Read the Sound chapter
        </Link>
      </div>
    </section>
  );
}

type Shelfful = { state: "loading" | "ready" | "failed"; list: ChapterSummary[] };

function useChapters(): Shelfful {
  const mine = useStore((s) => s.mine);
  const [shelf, setShelf] = useState<Shelfful>({ state: "loading", list: [] });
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

function Shelf({ chapters }: { chapters: Shelfful }) {
  const progress = useStore((s) => s.chapters);
  return (
    <section className="shelf wide" aria-labelledby="shelf-title">
      <h2 id="shelf-title">Chapters</h2>
      {chapters.state === "loading" && <p role="status">Looking for chapters</p>}
      {chapters.state === "failed" && <p role="alert">The chapters did not load. Check your connection and open this page again.</p>}
      <ul>
        {chapters.list.map((chapter) => {
          const mine = progress[chapter.id] ?? FRESH;
          let support: Support = 3;
          const spans = chapter.sections.map((s) => {
            support = mine.pinned[s.id] ?? mine.support[s.id] ?? support;
            return { support, done: Boolean(mine.outcomes[s.id]) };
          });
          const done = spans.filter((s) => s.done).length;
          return (
            <li key={chapter.id}>
              <Link href={`/read/${chapter.id}`} className="shelf-chapter">
                <span className="shelf-title">
                  <span lang="en">{chapter.title.en}</span> <span lang="te">{chapter.title.te}</span>
                </span>
                <Braid spans={spans.slice(0, 8)} size={52} className="shelf-braid" />
                <span className="shelf-note">
                  {done > 0 ? `${done} of ${spans.length} sections checked` : `${spans.length} sections`}
                  {!chapter.published && ". Waiting for a teacher"}
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link href="/add" className="shelf-chapter add">
            <span className="shelf-title">Add your own</span>
            <span className="shelf-note">A PDF from your textbook, or a photo of the page</span>
            <Icon name="upload" size={36} />
          </Link>
        </li>
      </ul>
    </section>
  );
}

const MODES = [
  { href: "/read/sound", name: "Bridge", te: "వారధి", who: "For a student who studied in Telugu and now has an English textbook.", mock: false },
  { href: "/access/sound", name: "Access", te: "అందుబాటు", who: "For a student who cannot see the page. The same chapter by ear, by heading and by voice.", mock: false },
  { href: "/foundation", name: "Foundation", te: "పునాది", who: "For Classes 3 to 5, still learning to read.", mock: true },
  { href: "/custom", name: "Your own mode", te: "మీ కోసం", who: "For a teacher or an NGO with learners we have not met.", mock: true },
];

function Modes() {
  return (
    <section className="modes" aria-labelledby="modes-title">
      <div className="wide">
        <h2 id="modes-title">One chapter, more than one way in</h2>
        <ul>
          {MODES.map((mode) => (
            <li key={mode.name}>
              <Link href={mode.href}>
                <span className="mode-name">
                  {mode.name} <span lang="te">{mode.te}</span>
                </span>
                <span>{mode.who}</span>
                {mode.mock && <span className="tag">Mockup</span>}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/modes" className="button modes-compare">
          See one page in three modes
        </Link>
      </div>
    </section>
  );
}
