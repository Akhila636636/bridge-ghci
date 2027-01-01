import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { day } from "../../engine/spaced";
import { logIt, useStore } from "../../lib/store";
import { Mascot } from "../../ui/Mascot";
import { useChapter } from "../reader/useChapter";
import { addChild, allClips, change, hush, LEVELS, place, play, SITTING_SECONDS } from "./data";
import { Placement } from "./Placement";
import { StoryView } from "./Story";
import "../../styles/kids.css";

/** For Classes 3 to 5. Every step is a picture, a sound or one big button, so no reading is needed to use it. */
export default function Foundation({ chapterId = "sample" }: { chapterId?: string }) {
  const id = chapterId === "sample" ? "sound" : chapterId;
  const telugu = useStore((s) => s.profile.language === "te");
  const loaded = useChapter(id);
  const pack = loaded.state === "ready" ? loaded.pack : undefined;
  const stories = pack?.stories ?? [];
  const children = useStore((s) => s.children);
  const [who, setWho] = useState<string | null>(null);
  const [story, setStory] = useState<string | null>(null);
  const [rest, setRest] = useState(false);
  const [saved, setSaved] = useState(false);
  const child = children.find((c) => c.id === who);
  const sat = useRef(0);

  useEffect(() => {
    document.title = "Foundation · Bridge";
    return hush;
  }, []);

  // Count the seconds of this sitting, and stop it before ten minutes.
  useEffect(() => {
    if (!who) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      sat.current += 5;
      change(who, (c) => ({ ...c, seconds: { ...c.seconds, [day()]: (c.seconds[day()] ?? 0) + 5 } }));
      if (sat.current >= SITTING_SECONDS) {
        setRest(true);
        void play("rest");
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [who]);

  const home = () => {
    hush();
    setStory(null);
    setWho(null);
    setRest(false);
    sat.current = 0;
  };
  const keep = () => {
    void navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ keep: pack ? allClips(pack) : [] }));
    setSaved(true);
  };

  const open = story ? stories.find((s) => s.id === story) : undefined;

  return (
    <div className="kids">
      <header className="kid-bar">
        <button type="button" className="kid-button small" aria-label="Choose a child" onClick={home}>
          🏠
        </button>
        {child && (
          <p className="kid-you" aria-label={`${child.stars} stars`}>
            <span aria-hidden="true">{child.face}</span> ⭐ {child.stars}
          </p>
        )}
        <span className="kid-space" />
        <button type="button" className="kid-button small" aria-label="Keep stories and sound for use without internet" onClick={keep}>
          {saved ? "✅" : "📥"}
        </button>
        <Link href="/foundation/grownups" className="kid-button small" aria-label="Parents and teachers">
          👩‍🏫
        </Link>
        <Link href="/" className="kid-button small" aria-label="Leave Foundation">
          ✖️
        </Link>
      </header>
      <main id="main" className="kid-main">
        <h1 className="sr">Foundation: learning to read</h1>
        {rest ? (
          <section className="kid-card" aria-label="Time to rest">
            <Mascot size={200} label="Time to rest" />
            <p className="kid-face">😴</p>
          </section>
        ) : !child ? (
          <section className="kid-card" aria-label="Who is reading?">
            <Mascot size={180} cheer label="Who is reading?" />
            <p className="kids-intro">Pick a child. Every step has a picture, a sound and one big button. {pack?.stories?.every((s) => pack.review.approved.includes(s.id)) ? "A teacher has checked these stories." : "A Telugu teacher has not checked these stories yet."}</p>
            {(!telugu || (pack?.language ?? "te") !== "te") && <p className="notice">Foundation teaches reading in Telugu only for now.</p>}
            <button type="button" className="kid-button" aria-label="Say hello" onClick={() => void play("hello")}>
              🔊
            </button>
            <ul className="kid-grid">
              {children.map((c) => (
                <li key={c.id}>
                  <button type="button" className="kid-tile" aria-label={`Child ${c.face}`} onClick={() => (setWho(c.id), logIt("foundation", "sitting", c.id), void play(c.level ? "pick" : "read"))}>
                    {c.face}
                  </button>
                </li>
              ))}
              {children.length < 6 && (
                <li>
                  <button type="button" className="kid-tile add" aria-label="Add a child" onClick={() => addChild(children)}>
                    ➕
                  </button>
                </li>
              )}
            </ul>
          </section>
        ) : !child.level ? (
          <Placement onDone={(level) => (place(child.id, level), void play("pick"))} />
        ) : open && pack ? (
          <StoryView
            pack={pack}
            key={open.id}
            story={open}
            onBack={() => setStory(null)}
            onDone={(missed) => {
              logIt("foundation", "story read", `${open.id} missed ${missed.length}`);
              change(child.id, (c) => ({ ...c, stars: c.stars + 1, stories: [...new Set([...c.stories, `${id}:${open.id}`])], missed: [...c.missed, ...missed].slice(-20) }));
            }}
          />
        ) : (
          <section className="kid-card" aria-label="Stories">
            <p className="kid-face" aria-hidden="true">
              {LEVELS[child.level - 1]!.face}
            </p>
            {loaded.state !== "loading" && !stories.some((s) => s.level === child.level) && (
              <p className="kid-face">
                ⏳<span className="sr">No story at this level yet. A teacher has to check it first.</span>
              </p>
            )}
            <ul className="kid-grid">
              {stories.filter((s) => s.level === child.level).map((s) => (
                <li key={s.id}>
                  <button type="button" className="kid-tile" aria-label={`Story ${s.title}`} onClick={() => setStory(s.id)}>
                    {s.face}
                    {child.stories.includes(`${id}:${s.id}`) && <span className="kid-done">⭐</span>}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="kid-button small" aria-label="Check my level again" onClick={() => change(child.id, (c) => ({ ...c, level: 0 }))}>
              🪜
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
