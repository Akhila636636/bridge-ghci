import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { commandIn } from "../../engine/commands";
import { Matcher } from "../../engine/match";
import { useListener, canListen } from "../../lib/listen";
import { plain, sentences } from "../../lib/marks";
import { isText, type Block, type Both, type Lang, type Pack } from "../../lib/pack";
import { hasVoice, setRate, speak, stop, usePlaying, type Utterance } from "../../lib/speech";
import { useStore } from "../../lib/store";
import { Figure } from "../../figures/Figure";
import { TermProvider } from "../../ui/Marked";
import { Icon } from "../../ui/icons";
import { Failed, Loading } from "../../ui/States";
import { TopBar } from "../../ui/TopBar";
import { Check } from "../check/Check";
import { readBlock } from "../reader/utterances";
import { useChapter } from "../reader/useChapter";
import "../../styles/reader.css";
import "../../styles/home.css";
import "../../styles/access.css";

export default function Access({ id }: { id: string }) {
  const chapter = useChapter(id);
  if (chapter.state === "loading") return <Loading what="Opening the chapter" />;
  if (chapter.state === "failed") return <Failed message={chapter.message} onRetry={chapter.retry} />;
  return <ByEar pack={chapter.pack} />;
}

const SPEEDS = [0.7, 0.85, 0.95, 1.15, 1.35, 1.6];
const HELP = {
  en: "You can say: read, stop, next, back, again, slower, faster, sections, or go to section two. You can also ask a doubt, like: what is an echo?",
  te: "మీరు ఇలా చెప్పవచ్చు: చదువు, ఆపు, తర్వాత, వెనక్కి, మళ్లీ, నెమ్మదిగా, త్వరగా, భాగాలు, మూడో భాగం. డౌట్ కూడా అడగవచ్చు: echo అంటే ఏమిటి?",
};

/** One place the voice can stand: a section's heading, a paragraph or a figure. */
type Stop = { id: string; section: string; items: (lang: Lang) => Utterance[] };

/** Telugu can be spoken with the device's voice or with a clip that came with the chapter. */
const canSay = (clip?: string) => hasVoice("te") || clip !== undefined;

function stopsIn(pack: Pack): Stop[] {
  return pack.sections.flatMap((section, i) => [
    {
      id: section.id,
      section: section.id,
      items: (lang: Lang): Utterance[] => {
        const te = lang === "te" && section.title.te !== "" && canSay(pack.audio[section.id]);
        const text = te ? `భాగం ${i + 1}. ${section.title.te}` : `Section ${i + 1}. ${section.title.en}`;
        return [{ key: `${section.id}:head`, lang: te ? "te" : "en", text, clip: pack.audio[section.id] }];
      },
    },
    ...section.blocks.map((block) => ({ id: block.id, section: section.id, items: (lang: Lang) => blockItems(pack, block, lang) })),
  ]);
}

function blockItems(pack: Pack, block: Block, lang: Lang): Utterance[] {
  if (!isText(block)) {
    const spoken = lang === "te" && block.description.te && canSay(pack.audio[block.id]) ? "te" : "en";
    const words = block.description[spoken] || block.caption[spoken] || block.title[spoken];
    return [{ key: `${block.id}:figure`, lang: spoken, text: `${spoken === "te" ? "బొమ్మ" : "Figure"}. ${block.title[spoken]}. ${words}`, clip: spoken === "te" ? pack.audio[block.id] : undefined }];
  }
  if (lang === "te" && block.lines.some((l) => l.te) && canSay(pack.audio[block.id])) return readBlock(pack, block, "standard", "te");
  const items = readBlock(pack, block, "original", "en");
  return block.equation ? [...items, { key: `${block.id}:eq`, lang: "en", text: block.equation.spoken.en || block.equation.text }] : items;
}

/**
 * The chapter by ear. One column, real headings, every figure in words, and a
 * voice that can be steered by speaking. A screen reader can use the page
 * without any of our own audio.
 */
function ByEar({ pack }: { pack: Pack }) {
  const stops = useMemo(() => stopsIn(pack), [pack]);
  const matcher = useMemo(() => new Matcher(pack), [pack]);
  const ui = useStore((s) => s.ui);
  const [lang, setLang] = useState<Lang>(ui);
  const [at, setAt] = useState(0);
  const [reading, setReading] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [said, setSaid] = useState("");
  const [heard, setHeard] = useState("");
  const [answer, setAnswer] = useState<{ para: string; page: number } | null>(null);
  const playing = usePlaying();
  const run = useRef(0);

  useEffect(() => {
    document.title = `${pack.title.en}, by ear · Bridge`;
    setRate(SPEEDS[2]!);
    return () => {
      // The counter is meant to be read late: raising it ends whatever is being read.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      run.current++;
      stop();
    };
  }, [pack]);

  /** Read from one stop to the end, moving the page along. */
  const readFrom = useCallback(
    async (index: number, voice: Lang) => {
      const mine = ++run.current;
      setReading(true);
      for (let i = index; i < stops.length; i++) {
        setAt(i);
        document.getElementById(`ear-${stops[i]!.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
        const ok = await speak(stops[i]!.items(voice));
        if (run.current !== mine) return;
        if (!ok) break;
      }
      setReading(false);
    },
    [stops],
  );

  const pause = useCallback(() => {
    run.current++;
    stop();
    setReading(false);
  }, []);

  /** Say something that is not in the chapter's own order. English steps in when Telugu cannot be spoken. */
  const tell = useCallback(
    (words: Both, clip?: string) => {
      pause();
      const voice: Lang = lang === "te" && words.te !== "" && canSay(clip) ? "te" : "en";
      setSaid(lang === "te" && words.te ? words.te : words.en);
      void speak([{ key: "tell", lang: voice, text: words[voice], clip: voice === "te" ? clip : undefined }]);
    },
    [pause, lang],
  );

  const changeSpeed = (by: number) => {
    const next = Math.min(SPEEDS.length - 1, Math.max(0, speed + by));
    setSpeed(next);
    setRate(SPEEDS[next]!);
    return next;
  };

  const moveTo = (index: number) => {
    setSaid("");
    void readFrom(Math.min(stops.length - 1, Math.max(0, index)), lang);
  };

  const listener = useListener((text) => {
    setHeard(text);
    setAnswer(null);
    const command = commandIn(text, pack);
    if (!command) {
      const found = matcher.find(text);
      if (found.kind === "answer") {
        const { a, para, page, id } = found.doubt;
        setAnswer({ para, page });
        return tell({ en: `${a.en} This is on page ${page}.`, te: a.te && `${a.te} ఇది ${page}వ పేజీలో ఉంది.` }, pack.audio[id]);
      }
      if (found.kind === "passage") {
        setAnswer({ para: found.para, page: found.page });
        return tell({ en: `Page ${found.page} says: ${found.text}`, te: "" });
      }
      if (found.kind === "choose") {
        const list = (l: Lang) => found.doubts.map((d) => d.q[l] || d.q.en).join(" ");
        return tell({ en: `Which one do you mean? ${list("en")}`, te: `వీటిలో ఏది? ${list("te")}` });
      }
      return tell({ en: "That is not in this chapter. Ask your teacher.", te: "ఈ పాఠంలో దీనికి జవాబు లేదు. మీ టీచర్‌ని అడగండి." });
    }
    switch (command.do) {
      case "play":
        return moveTo(at);
      case "stop":
        return pause();
      case "next":
        return moveTo(at + 1);
      case "back":
        return moveTo(at - 1);
      case "again":
        return moveTo(at);
      case "slower":
        changeSpeed(-1);
        return moveTo(at);
      case "faster":
        changeSpeed(1);
        return moveTo(at);
      case "sections":
        return tell({ en: pack.sections.map((s, i) => `${i + 1}. ${s.title.en}.`).join(" "), te: pack.sections.map((s, i) => `${i + 1}. ${s.title.te || s.title.en}.`).join(" ") });
      case "help":
        return tell(HELP);
      case "open":
        return moveTo(stops.findIndex((s) => s.id === command.section));
    }
  });

  const current = stops[at]!;
  const terms = useMemo(() => ({ glossary: pack.glossary, open: () => undefined }), [pack]);

  return (
    <TermProvider value={terms}>
      <div className="access">
        <TopBar>
          <Link href={`/read/${pack.id}`}>Bridge view</Link>
        </TopBar>
        <main id="main" className="access-main">
          <h1 lang="en">{pack.title.en}</h1>
          <p>
            {pack.sections.length} sections, {pack.pages} pages. {pack.origin === "sample" && "Figure descriptions were written with AI and are not checked by a teacher yet."}
          </p>
          <nav aria-label="Sections" className="access-toc">
            <ol>
              {pack.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#ear-${s.id}`} lang="en">
                    {s.title.en}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          {pack.sections.map((section, i) => (
            <section key={section.id} aria-labelledby={`ear-${section.id}`}>
              <h2 id={`ear-${section.id}`} tabIndex={-1} className={current.id === section.id && reading ? "now" : ""}>
                {section.title.en}
              </h2>
              {section.blocks.map((block) => {
                const now = current.id === block.id && reading;
                if (!isText(block))
                  return (
                    <figure key={block.id} id={`ear-${block.id}`} className={now ? "now" : ""} aria-labelledby={`ear-${block.id}-title`}>
                      <h3 id={`ear-${block.id}-title`}>Figure: {block.title.en}</h3>
                      <p>{block.description.en || block.caption.en || "This figure has no description yet. Ask your teacher about it."}</p>
                      <details>
                        <summary>Show the picture</summary>
                        <Figure block={block} />
                      </details>
                    </figure>
                  );
                return (
                  <div key={block.id} id={`ear-${block.id}`} className={now ? "ear now" : "ear"}>
                    <p>
                      {sentences(block.original).map((s, n) => (
                        <span key={n} className={playing.key === `${block.id}:en:${n}` ? "line lit" : "line"}>
                          {plain(s, pack.glossary)}{" "}
                        </span>
                      ))}
                    </p>
                    {block.equation && <p className="ear-equation">{block.equation.text}</p>}
                    <p className="page-mark">Page {block.page}</p>
                  </div>
                );
              })}
              <Check pack={pack} section={section} next={pack.sections[i + 1]} onNext={() => document.getElementById(`ear-${pack.sections[i + 1]?.id ?? section.id}`)?.focus()} onRevisit={(para) => document.getElementById(`ear-${para}`)?.scrollIntoView({ block: "center" })} />
            </section>
          ))}
        </main>

        <section className="player" aria-label="Voice controls">
          <div className="player-say" aria-live="polite">
            {listener.listening && <p>{listener.interim || "Listening"}</p>}
            {!listener.listening && heard && said && (
              <p>
                <b>{heard}</b>
                <br />
                <span lang={/[\u0c00-\u0c7f]/.test(said) ? "te" : "en"}>{said}</span>
                {answer && (
                  <>
                    {" "}
                    <a href={`#ear-${answer.para}`}>Go to page {answer.page}</a>
                  </>
                )}
              </p>
            )}
            {listener.problem && <p role="alert">{listener.problem === "silent" ? "Nothing was heard. Try again." : listener.problem === "offline" ? "Voice needs the internet. The buttons work without it." : "This browser cannot listen right now. The buttons still work."}</p>}
            {playing.problem === "no-telugu-voice" && <p role="alert">This device has no Telugu voice for this part. Switch to English, or use Microsoft Edge or an Android phone.</p>}
          </div>
          <div className="player-row">
            <button type="button" className="player-button" onClick={() => moveTo(at - 1)}>
              <Icon name="back" size={30} />
              Back
            </button>
            <button type="button" className="player-button main" onClick={() => (reading ? pause() : moveTo(at))}>
              <Icon name={reading ? "pause" : "play"} size={34} />
              {reading ? "Pause" : "Read"}
            </button>
            <button type="button" className="player-button" onClick={() => moveTo(at + 1)}>
              <Icon name="next" size={30} />
              Next
            </button>
            {canListen() && (
              <button type="button" className={`player-button speak${listener.listening ? " live" : ""}`} onClick={() => (listener.listening ? listener.finish() : (pause(), listener.start(lang)))}>
                <Icon name={listener.listening ? "stop" : "mic"} size={32} />
                {listener.listening ? "Done" : "Speak"}
              </button>
            )}
          </div>
          <div className="player-row small">
            <button type="button" className="link" aria-pressed={lang === "te"} onClick={() => (pause(), setLang(lang === "te" ? "en" : "te"))}>
              Voice: {lang === "te" ? "Telugu" : "English"}
            </button>
            <button type="button" className="link" onClick={() => changeSpeed(-1)} disabled={speed === 0}>
              Slower
            </button>
            <button type="button" className="link" onClick={() => changeSpeed(1)} disabled={speed === SPEEDS.length - 1}>
              Faster
            </button>
            {canListen() && (
              <button type="button" className="link" onClick={() => (setHeard("What can I say?"), tell(HELP))}>
                What can I say?
              </button>
            )}
          </div>
        </section>
      </div>
    </TermProvider>
  );
}
