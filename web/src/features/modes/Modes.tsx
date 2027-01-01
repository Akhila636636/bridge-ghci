import { useStore } from "../../lib/store";
import { useChapter } from "../reader/useChapter";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { plain } from "../../lib/marks";
import { isText } from "../../lib/pack";
import { speak, stop, usePlaying } from "../../lib/speech";
import { Marked, TermProvider } from "../../ui/Marked";
import { Failed, Loading } from "../../ui/States";
import { TermSheet } from "../../ui/TermSheet";
import { TopBar } from "../../ui/TopBar";
import { Bell } from "../foundation/Bell";
import { Icon } from "../../ui/icons";
import "../../styles/home.css";
import "../../styles/reader.css";
import "../../styles/foundation.css";

/** The same paragraph for three readers, next to each other. */
export default function Modes() {
  // The chapter in the reader's own language, not the Telugu it was prepared in.
  const loaded = useChapter("sound");
  const pack = loaded.state === "ready" ? loaded.pack : loaded.state === "failed" ? "failed" : null;
  const [term, setTerm] = useState<string | null>(null);
  const playing = usePlaying();
  useEffect(() => {
    document.title = "One page, three readers · Bridge";
    return stop;
  }, []);
  const language = useStore((s) => s.profile.language);
  const glossary = pack && pack !== "failed" ? pack.glossary : undefined;
  const terms = useMemo(() => ({ glossary: glossary ?? {}, open: (id: string) => setTerm(id) }), [glossary]);
  if (pack === null) return <Loading what="Opening the page" />;
  if (pack === "failed") return <Failed message="The page did not load." />;

  const [first] = pack.sections[0]!.blocks.filter(isText);
  const lines = first!.lines.slice(-2);
  const spoken = `Section 1. ${pack.sections[0]!.title.en} ${lines.map((l) => plain(l.standard, pack.glossary)).join(" ")}`;
  const reading = playing.key === "modes";

  return (
    <TermProvider value={terms}>
      <div className="modes-page">
        <TopBar />
        <main id="main">
          <div className="wide modes-intro">
            <h1>One page, three readers</h1>
            <p>The same lines about how you hear, from the first page of the Sound chapter.</p>
          </div>
          <div className="triptych">
            <section className="panel panel-foundation" aria-labelledby="m-foundation">
              <h2 id="m-foundation">
                Foundation
              </h2>
              <Bell ringing />
              <p lang={language === "te" ? "te" : "en"} className="panel-big">
                {language === "te" ? "గంట వణికింది. గాలి కదిలింది." : "The bell shook. The air moved."}
              </p>
              {language !== "te" && <p className="soft small">Foundation teaches reading in Telugu only for now.</p>}
              <p className="panel-who">Class 3, learning to read</p>
              <Link href="/foundation" className="button quiet">
                Start reading
              </Link>
            </section>
            <section className="panel panel-bridge" aria-labelledby="m-bridge">
              <h2 id="m-bridge">Bridge</h2>
              <div className="panel-split">
                <p lang="en">
                  {lines.map((l, i) => (
                    <span key={i}>
                      <Marked text={l.standard} />{" "}
                    </span>
                  ))}
                </p>
                <p lang={language}>
                  {lines.map((l, i) => (
                    <span key={i}>
                      <Marked text={l.te} />{" "}
                    </span>
                  ))}
                </p>
              </div>
              <p className="panel-who">Class 9, moving from a regional language to English</p>
              <Link href="/read/sound" className="button">
                Read the chapter
              </Link>
            </section>
            <section className="panel panel-access" aria-labelledby="m-access">
              <h2 id="m-access">Access</h2>
              <button type="button" className="panel-play" onClick={() => (reading ? stop() : void speak([{ key: "modes", lang: "en", text: spoken }]))} aria-label={reading ? "Stop" : "Hear this part"}>
                <span className={reading ? "ear-wave on" : "ear-wave"} aria-hidden="true">
                  {Array.from({ length: 17 }, (_, i) => (
                    <i key={i} style={{ "--i": i } as React.CSSProperties} />
                  ))}
                </span>
                <Icon name={reading ? "stop" : "play"} size={56} />
              </button>
              <p className="panel-said">“Go to section three”</p>
              <p className="panel-who">Class 9, cannot see the page</p>
              <Link href="/access/sound" className="button quiet">
                Hear the chapter
              </Link>
            </section>
          </div>
        </main>
        <TermSheet pack={pack} id={term} onClose={() => setTerm(null)} />
      </div>
    </TermProvider>
  );
}
