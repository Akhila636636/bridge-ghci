import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { commandIn } from "../../engine/commands";
import { Matcher } from "../../engine/match";
import { useListener, canListen } from "../../lib/listen";
import { plain, sentences } from "../../lib/marks";
import { isText, type Block, type Both, type Lang, type Pack } from "../../lib/pack";
import { hasVoice, setRate, speak, stop, usePlaying, type Utterance } from "../../lib/speech";
import { logIt, update, useStore } from "../../lib/store";
import { speakFormula } from "../../engine/mathspeak";
import { daisy } from "../../lib/daisy";
import { download, epub } from "../../lib/epub";
import { second, SECOND_NAME } from "../../lib/language";
import { shuffled } from "../check/shuffle";
import { brailleFiles, mp3Pack } from "./exports";
import { rowsOf } from "../../lib/tables";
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
const NONE: string[] = [];
const HELP = {
  en: "You can say: read, stop, next, back, next heading, next figure, next question, explain this figure, repeat that slowly, quiz me, bookmark this, my bookmarks, read the table, next cell, next row, slower, faster, or go to section two. You can also ask a doubt, like: what is an echo?",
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
    // By default one sentence; "explain this figure" gives the whole description.
    const spoken = lang === "te" && block.brief?.te && canSay() ? "te" : "en";
    const words = block.brief?.[spoken] || block.description[spoken] || block.caption[spoken] || block.title[spoken];
    return [{ key: `${block.id}:figure`, lang: spoken, text: `${spoken === "te" ? (second() === "hi" ? "चित्र" : "బొమ్మ") : "Figure"}. ${block.title[spoken]}. ${words}` }];
  }
  const te = lang === "te" && block.lines.some((l) => l.te) && canSay(pack.audio[block.id]);
  const items = readBlock(pack, block, te ? "standard" : "original", te ? "te" : "en");
  if (!block.equation) return items;
  const voice: Lang = te && hasVoice("te") ? "te" : "en";
  const formula = block.equation.spoken[voice] || speakFormula(block.equation.text, second() === "hi" ? "en" : voice);
  return [...items, { key: `${block.id}:eq`, lang: voice, text: formula }];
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
  const marks = useStore((s) => s.bookmarks[pack.id] ?? NONE);
  const last = useRef<Utterance[]>([]);
  const cell = useRef<{ id: string; row: number; col: number } | null>(null);
  const quiz = useRef<{ list: Pack["sections"][number]["questions"]; at: number; right: number } | null>(null);
  const bookmarkNext = useRef(0);

  useEffect(() => {
    logIt("access", "opened", pack.id);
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
        last.current = stops[i]!.items(voice);
        const ok = await speak(last.current);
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
      last.current = [{ key: "tell", lang: voice, text: words[voice], clip: voice === "te" ? clip : undefined }];
      void speak(last.current);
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

  const en = (text: string) => tell({ en: text, te: "" });

  /** Move to a place and say it, without reading on to the end of the chapter. */
  const visit = (index: number) => {
    if (index < 0) return false;
    setAt(index);
    const target = document.getElementById(`ear-${stops[index]!.id}`);
    target?.scrollIntoView({ block: "center" });
    pause();
    last.current = stops[index]!.items(lang);
    setSaid(last.current.map((u) => u.text).join(" "));
    void speak(last.current);
    return true;
  };

  const after = (match: (s: Stop) => boolean) => {
    const next = stops.findIndex((s, i) => i > at && match(s));
    return next >= 0 ? next : stops.findIndex(match);
  };
  const blockOf = (id: string) => pack.sections.flatMap((s) => s.blocks).find((b) => b.id === id);
  const isFigure = (s: Stop) => blockOf(s.id)?.kind === "figure";
  const isHeading = (s: Stop) => s.id === s.section;
  const jump = (what: "heading" | "figure" | "question") => {
    logIt("access", `next ${what}`);
    if (what === "heading") return visit(after(isHeading));
    if (what === "figure") return visit(after(isFigure)) || en("This chapter has no figures.");
    if (!quiz.current) return startQuiz();
    return askQuestion(quiz.current.at + 1);
  };

  const askQuestion = (n: number) => {
    const q = quiz.current!;
    if (n >= q.list.length) {
      quiz.current = null;
      return en(`Quiz finished. You got ${q.right} out of ${q.list.length}.`);
    }
    q.at = n;
    const text = q.list[n]!.en;
    const order = shuffled(text.options.length, `${q.list[n]!.id}ear`);
    return en(`Question ${n + 1}. ${text.stem} ${order.map((o, i) => `Option ${i + 1}: ${text.options[o]}.`).join(" ")} Say one, two, three or four.`);
  };

  function startQuiz() {
    const section = pack.sections.find((s) => s.id === stops[at]!.section)!;
    if (!section.questions.length) return en("There are no questions for this section yet.");
    logIt("access", "quiz", section.id);
    quiz.current = { list: section.questions, at: 0, right: 0 };
    return askQuestion(0);
  }

  const reply = (number: number) => {
    const q = quiz.current;
    if (!q) return en("Say quiz me to start a quiz.");
    const question = q.list[q.at]!;
    const order = shuffled(question.en.options.length, `${question.id}ear`);
    const right = order[number - 1] === 0;
    if (right) q.right++;
    logIt("access", "quiz answer", `${question.id} ${right ? "right" : "wrong"}`);
    const verdict = right ? "Right." : `Not this one. The answer is: ${question.en.options[0]}.`;
    const why = `${verdict} ${question.en.why}`;
    if (q.at + 1 >= q.list.length) {
      quiz.current = null;
      return en(`${why} Quiz finished. You got ${q.right} out of ${q.list.length}.`);
    }
    return en(`${why} Say next question.`);
  };

  const explain = () => {
    const here = blockOf(current.id);
    const figure = here?.kind === "figure" ? here : blockOf(stops[after(isFigure)]?.id ?? "");
    if (!figure || figure.kind !== "figure") return en("This chapter has no figures.");
    setAt(stops.findIndex((s) => s.id === figure.id));
    document.getElementById(`ear-${figure.id}`)?.scrollIntoView({ block: "center" });
    return tell({ en: figure.description.en || figure.caption.en, te: figure.description.te }, pack.audio[figure.id]);
  };

  const table = (move: "open" | "next" | "back" | "row") => {
    const figures = stops.map((s, i) => [blockOf(s.id), i] as const).filter(([b]) => b?.kind === "figure" && rowsOf(b).length);
    if (!cell.current || move === "open") {
      const found = figures.find(([, i]) => i >= at) ?? figures[0];
      if (!found) return en("This chapter has no tables.");
      cell.current = { id: found[0]!.id, row: 0, col: 0 };
      setAt(found[1]);
    }
    const block = blockOf(cell.current.id);
    if (block?.kind !== "figure") return;
    const rows = rowsOf(block);
    let { row, col } = cell.current;
    if (move === "next" && ++col >= rows[row]!.length) {
      row++;
      col = 0;
    }
    if (move === "back" && --col < 0) {
      row--;
      col = rows[0]!.length - 1;
    }
    if (move === "row") {
      row++;
      col = 0;
    }
    if (row >= rows.length || row < 0) return en(row < 0 ? "Start of the table." : "End of the table.");
    cell.current = { id: block.id, row, col };
    const where = `Row ${row + 1}, column ${col + 1}.`;
    const size = move === "open" ? `Table with ${rows.length} rows and ${rows[0]!.length} columns. Say next cell or next row. ` : "";
    return en(`${size}${where} ${row > 0 ? `${rows[0]![col]}: ` : ""}${rows[row]![col] || "empty"}`);
  };

  const toggleBookmark = (id = current.id) => {
    const had = marks.includes(id);
    update((s) => ({ ...s, bookmarks: { ...s.bookmarks, [pack.id]: had ? marks.filter((m) => m !== id) : [...marks, id] } }));
    logIt("access", had ? "bookmark removed" : "bookmark", id);
    return en(had ? "Bookmark removed." : "Bookmark saved.");
  };

  const goToBookmark = () => {
    const places = marks.map((m) => stops.findIndex((s) => s.id === m)).filter((i) => i >= 0);
    if (!places.length) return en("You have no bookmarks. Say bookmark this to make one.");
    visit(places[bookmarkNext.current++ % places.length]!);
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
      case "nextFigure":
        return void jump("figure");
      case "nextHeading":
        return void jump("heading");
      case "nextQuestion":
        return void jump("question");
      case "quiz":
        return void startQuiz();
      case "endQuiz":
        quiz.current = null;
        return en("Quiz stopped.");
      case "answer":
        return void reply(command.number);
      case "explain":
        return void explain();
      case "repeatSlowly": {
        changeSpeed(-1);
        const again = last.current.length ? last.current : current.items(lang);
        pause();
        return void speak(again);
      }
      case "bookmark":
        return void toggleBookmark();
      case "bookmarks":
        return void goToBookmark();
      case "table":
        return void table("open");
      case "nextCell":
        return void table("next");
      case "backCell":
        return void table("back");
      case "nextRow":
        return void table("row");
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
          <details className="access-more">
            <summary>Save this chapter, and bookmarks</summary>
            <div className="row">
              <button type="button" className="button quiet" onClick={() => download(`${pack.id}.epub`, epub(pack), "application/epub+zip")}>
                Book for a reader (EPUB)
              </button>
              {Object.keys(pack.audio).length > 0 && (
                <button type="button" className="button quiet" onClick={() => void mp3Pack(pack)}>
                  Audio pack (MP3)
                </button>
              )}
              <Link href={`/worksheet/${pack.id}`} className="button quiet">
                Worksheet to print
              </Link>
              <button type="button" className="button quiet" onClick={() => download(`${pack.id}.daisy.zip`, daisy(pack), "application/zip")}>
                Book for a reader (DAISY)
              </button>
              {brailleFiles(pack).map((file) => (
                <a key={file.href} className="button quiet" href={file.href} download>
                  {file.name}
                </a>
              ))}
            </div>
            {marks.length > 0 && (
              <ul className="access-marks">
                {marks.map((m) => {
                  const block = blockOf(m);
                  return (
                    <li key={m}>
                      <a href={`#ear-${m}`}>{block ? (block.kind === "figure" ? block.title.en : `Page ${block.page}: ${plain(block.original, pack.glossary).slice(0, 60)}`) : pack.sections.find((s) => s.id === m)?.title.en}</a>
                    </li>
                  );
                })}
              </ul>
            )}
          </details>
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
                      {block.brief?.en && <p><strong>{block.brief.en}</strong></p>}
                      <p>{block.description.en || block.caption.en || "This figure has no description yet. Ask your teacher about it."}</p>
                      {rowsOf(block).length > 0 && (
                        <table className="ear-table">
                          <caption className="sr">{block.title.en}</caption>
                          <tbody>
                            {rowsOf(block).map((row, r) => (
                              <tr key={r}>{row.map((value, c) => (r === 0 ? <th key={c} scope="col">{value}</th> : <td key={c}>{value}</td>))}</tr>
                            ))}
                          </tbody>
                        </table>
                      )}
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
              {section.examples?.map((ex) => (
                <section key={ex.id} id={`ear-${ex.id}`} className="worked" aria-labelledby={`ear-${ex.id}-title`}>
                  <h3 id={`ear-${ex.id}-title`}>Worked example: {ex.answer}</h3>
                  <p>{ex.problem.en}</p>
                  <ol>
                    {ex.steps.map((step, n) => (
                      <li key={n}>{step.en}</li>
                    ))}
                  </ol>
                  <p><strong>Answer:</strong> {ex.answer}</p>
                </section>
              ))}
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
            <button type="button" className="link" onClick={() => jump("heading")}>
              Next heading
            </button>
            <button type="button" className="link" onClick={() => jump("figure")}>
              Next figure
            </button>
            <button type="button" className="link" onClick={() => jump("question")}>
              Next question
            </button>
            <button type="button" className="link" aria-pressed={marks.includes(current.id)} onClick={() => toggleBookmark()}>
              {marks.includes(current.id) ? "Remove bookmark" : "Bookmark"}
            </button>
            <button type="button" className="link" aria-pressed={lang === "te"} onClick={() => (pause(), setLang(lang === "te" ? "en" : "te"))}>
              Voice: {lang === "te" ? SECOND_NAME[second()] : "English"}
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
