import { useEffect, useState } from "react";
import { Link } from "wouter";
import { due, GAPS, review, type Card } from "../../engine/spaced";
import { second } from "../../lib/language";
import type { Pack } from "../../lib/pack";
import { speak } from "../../lib/speech";
import { logIt, update, useStore } from "../../lib/store";
import { Mascot } from "../../ui/Mascot";
import { TopBar } from "../../ui/TopBar";
import { withLanguage } from "../reader/useChapter";
import "../../styles/home.css";
import "../../styles/kids.css";

/** The reader's own word list: every word they tapped, coming back after 1, 3, 7 and 16 days. */
export default function Words() {
  const deck = useStore((s) => s.deck);
  const language = useStore((s) => s.profile.language);
  const [packs, setPacks] = useState<Record<string, Pack>>({});
  const [shown, setShown] = useState(false);
  const ids = [...new Set(deck.map((c) => c.chapter))].join();
  useEffect(() => {
    document.title = "My words · Bridge";
    void Promise.all(ids.split(",").filter(Boolean).map((id) => withLanguage(id, language).then((p) => [id, p] as const, () => null))).then((all) => setPacks(Object.fromEntries(all.filter((p) => p !== null))));
  }, [ids, language]);

  const termOf = (card: Card) => packs[card.chapter]?.glossary[card.term];
  const waiting = due(deck).filter(termOf);
  const card = waiting[0];
  const term = card && termOf(card);
  const answer = (remembered: boolean) => {
    setShown(false);
    logIt("bridge", "word revised", `${card!.term} ${remembered ? "remembered" : "again"}`);
    update((s) => ({ ...s, deck: s.deck.map((c) => (c.chapter === card!.chapter && c.term === card!.term ? review(c, remembered) : c)) }));
  };

  return (
    <div className="kids">
      <TopBar>
        <Link href="/read/sound">Back to reading</Link>
      </TopBar>
      <main id="main" className="kid-main stack">
        <h1>My words</h1>
        {deck.length === 0 ? (
          <section className="kid-card">
            <Mascot />
            <p>Tap an underlined word while you read. It will wait for you here.</p>
          </section>
        ) : term ? (
          <section className="kid-card" aria-label="Revise a word">
            <p className="tag">{waiting.length} to go today</p>
            <p className="kid-read" lang="en">
              {term.en}
            </p>
            {shown ? (
              <>
                <p lang={second()}>
                  <b>{term.te}</b>
                  <br />
                  {term.meaning_te}
                </p>
                <p lang="en">{term.meaning_en}</p>
                <div className="row">
                  <button type="button" className="button" onClick={() => answer(true)}>
                    I remembered
                  </button>
                  <button type="button" className="button quiet" onClick={() => answer(false)}>
                    Show me again
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>Say what it means, then check.</p>
                <div className="row">
                  <button type="button" className="button" onClick={() => setShown(true)}>
                    Show the meaning
                  </button>
                  <button type="button" className="button quiet" onClick={() => void speak([{ key: "word", lang: "en", text: term.en }])}>
                    Hear it
                  </button>
                </div>
              </>
            )}
          </section>
        ) : (
          <section className="kid-card">
            <Mascot cheer />
            <p>All done for today. Come back tomorrow.</p>
          </section>
        )}
        {deck.length > 0 && (
          <ul className="word-boxes" aria-label="All my words">
            {deck.map((c) => (
              <li key={`${c.chapter}:${c.term}`} className="tag">
                {termOf(c)?.en ?? c.term} <span aria-label={`${c.box} of ${GAPS.length - 1} stars`}>{"⭐".repeat(c.box)}</span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
