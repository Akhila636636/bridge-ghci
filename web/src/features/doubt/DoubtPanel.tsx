import { speak } from "../../lib/speech";
import { logIt, readState } from "../../lib/store";
import { second, SECOND_NAME } from "../../lib/language";
import { useMemo, useState } from "react";
import { Matcher, type Answer } from "../../engine/match";
import { api } from "../../lib/api";
import { canListen, useListener, type ListenProblem } from "../../lib/listen";
import type { Doubt, Lang, Pack, Section } from "../../lib/pack";
import { useWords, type Phrase } from "../../lib/words";
import { Icon } from "../../ui/icons";
import { ReadAloud } from "../../ui/ReadAloud";
import { Sheet } from "../../ui/Sheet";

const PROBLEMS: Record<ListenProblem, Phrase> = {
  unsupported: "This browser cannot turn speech into text. Type your doubt, or open Bridge in Chrome.",
  blocked: "The microphone is switched off for this page. Allow it in the browser's address bar, or type your doubt.",
  silent: "We did not hear anything. Hold the phone closer and try again.",
  offline: "Voice needs the internet. Typing works offline.",
  failed: "The microphone did not start. Try again, or type your doubt.",
};

type Reply = { asked: string; answer: Answer };

/** Ask by voice, by typing, or by picking a doubt that others often have. */
export function DoubtPanel({ pack, section, open, onClose, onShow }: { pack: Pack; section: Section; open: boolean; onClose: () => void; onShow: (para: string) => void }) {
  const words = useWords();
  const matcher = useMemo(() => new Matcher(pack), [pack]);
  const [lang, setLang] = useState<Lang>("te");
  const [typed, setTyped] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [kept, setKept] = useState<"no" | "sending" | "yes" | "failed">("no");

  const ask = (text: string) => {
    const asked = text.trim().slice(0, 300);
    if (!asked) return;
    setKept("no");
    const answer = matcher.find(asked);
    logIt("bridge", "doubt", answer.kind);
    setReply({ asked, answer });
    // A learner who takes things in by ear hears the answer without asking.
    if (answer.kind === "answer" && readState().profile.intake !== "read") {
      const { a, id } = answer.doubt;
      void speak([{ key: "answer:te", lang: a.te ? "te" : "en", text: a.te || a.en, clip: a.te ? pack.audio[id] : undefined }]);
    }
  };
  const listener = useListener(ask);

  const pick = (doubt: Doubt) => setReply({ asked: doubt.q[lang], answer: { kind: "answer", doubt, score: 1 } });
  const again = () => {
    setReply(null);
    setTyped("");
  };
  const send = async () => {
    setKept("sending");
    const result = await api.leaveDoubt(pack.id, reply!.asked).catch(() => null);
    setKept(result?.kept ? "yes" : "failed");
  };
  /** The next time it opens, it is ready for a new doubt. */
  const close = () => {
    listener.cancel();
    again();
    onClose();
  };
  const show = (para: string) => {
    close();
    onShow(para);
  };

  /** Offered whenever Bridge has no prepared answer. */
  const toTeacher = (
    <>
      {kept === "yes" ? (
        <p className="notice">{words("Your teacher will see this doubt. Your name is not sent.")}</p>
      ) : (
        <div>
          <button type="button" className="button quiet" disabled={kept === "sending"} onClick={() => void send()}>
            {words("Send it to the teacher")}
          </button>
        </div>
      )}
      {kept === "failed" && <p className="notice">{words("It could not be sent from here. Write it down and ask in class.")}</p>}
    </>
  );

  const here = new Set(section.blocks.map((b) => b.id));
  const common = pack.doubts.filter((d) => here.has(d.para)).slice(0, 4);

  return (
    <Sheet open={open} onClose={close} title={words("Ask a doubt")} side>
      <div className="doubt">
        {!reply && (
          <>
            <fieldset className="speak-lang">
              <legend className="sr">{words("Language you will speak")}</legend>
              {(["te", "en"] as const).map((value) => (
                <label key={value}>
                  <input type="radio" name="speak" checked={lang === value} onChange={() => setLang(value)} />
                  <span lang={value}>{value === "te" ? `${SECOND_NAME[second()]} or mixed` : "English"}</span>
                </label>
              ))}
            </fieldset>
            <button type="button" className={`mic${listener.listening ? " live" : ""}`} onClick={() => (listener.listening ? listener.finish() : listener.start(lang))}>
              <span className="mic-disc">
                <Icon name={listener.listening ? "stop" : "mic"} size={40} />
              </span>
              <span>{listener.listening ? words("Listening") : words("Speak now")}</span>
            </button>
            <p className="heard" aria-live="polite" lang={lang}>
              {listener.interim}
            </p>
            {listener.problem && (
              <p className="notice" role="alert">
                {words(PROBLEMS[listener.problem])}
              </p>
            )}
            <form
              className="type-doubt"
              onSubmit={(e) => {
                e.preventDefault();
                ask(typed);
              }}
            >
              <label htmlFor="doubt-text">{words("Type your doubt")}</label>
              <div className="type-row">
                <input id="doubt-text" className="field" value={typed} maxLength={300} autoComplete="off" placeholder="echo ante enti?" onChange={(e) => setTyped(e.target.value)} />
                <button type="submit" className="button" disabled={!typed.trim()} aria-label={words("Find the answer")}>
                  <Icon name="next" />
                </button>
              </div>
            </form>
            {common.length > 0 && (
              <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                <h3 className="doubt-common">{words("In this section")}</h3>
                <ul className="doubt-list">
                  {common.map((d) => (
                    <li key={d.id}>
                      <button type="button" lang={lang} onClick={() => pick(d)}>
                        {d.q[lang] || d.q.en}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {canListen() && <p className="soft small">{words("Your browser turns speech into text using its own online service. Bridge does not keep the recording.")}</p>}
          </>
        )}

        {reply && (
          <div className="stack" aria-live="polite">
            <p className="asked">{reply.asked}</p>
            {reply.answer.kind === "answer" && <Prepared pack={pack} doubt={reply.answer.doubt} onShow={show} />}
            {reply.answer.kind === "passage" && (
              <>
                <p>{words("The chapter mentions this here. It may not answer your doubt.")}</p>
                <blockquote className="passage" lang="en">
                  {reply.answer.text}
                </blockquote>
                <Where page={reply.answer.page} onShow={() => show((reply.answer as { para: string }).para)} />
                {toTeacher}
              </>
            )}
            {reply.answer.kind === "choose" && (
              <>
                <h3>{words("Did you mean one of these?")}</h3>
                <ul className="doubt-list">
                  {reply.answer.doubts.map((d) => (
                    <li key={d.id}>
                      <button type="button" onClick={() => pick(d)}>
                        <span lang={second()}>{d.q.te}</span>
                        <span lang="en">{d.q.en}</span>
                      </button>
                    </li>
                  ))}
                  <li>
                    <button type="button" onClick={() => setReply({ ...reply, answer: { kind: "none", score: 0 } })}>
                      {words("None of these")}
                    </button>
                  </li>
                </ul>
              </>
            )}
            {reply.answer.kind === "none" && (
              <>
                <h3>{words("This is not in the chapter.")}</h3>
                <p>{words("Bridge only answers from the pages in front of you, so it will not guess.")}</p>
                {toTeacher}
              </>
            )}
            <button type="button" className="button" onClick={again}>
              <Icon name="mic" /> {words("Ask another")}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function Prepared({ pack, doubt, onShow }: { pack: Pack; doubt: Doubt; onShow: (para: string) => void }) {
  return (
    <article className="answer">
      {doubt.a.te && (
        <div className="answer-te" lang={second()}>
          <ReadAloud lang="te" prefix="answer:te" items={() => [{ key: "answer:te", lang: "te", text: doubt.a.te, clip: pack.audio[doubt.id] }]} />
          <p>{doubt.a.te}</p>
        </div>
      )}
      <div className="answer-en" lang="en">
        <ReadAloud lang="en" prefix="answer:en" items={() => [{ key: "answer:en", lang: "en", text: doubt.a.en }]} />
        <p>{doubt.a.en}</p>
      </div>
      <Where page={doubt.page} onShow={() => onShow(doubt.para)} />
    </article>
  );
}

function Where({ page, onShow }: { page: number; onShow: () => void }) {
  const words = useWords();
  return (
    <button type="button" className="where" onClick={onShow}>
      <Icon name="page" />
      <b>
        {words("Page")} {page}
      </b>
      <span>{words("Show me in the chapter")}</span>
    </button>
  );
}
