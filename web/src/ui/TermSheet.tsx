import { second } from "../lib/language";
import type { Pack } from "../lib/pack";
import { Icon } from "./icons";
import { ReadAloud } from "./ReadAloud";
import { Sheet } from "./Sheet";

/** One technical word: how to say it, its Telugu name, and what it means. */
export function TermSheet({ pack, id, onClose }: { pack: Pack; id: string | null; onClose: () => void }) {
  const term = id ? pack.glossary[id] : undefined;
  const clip = id ? pack.audio[`t.${id}`] : undefined;
  return (
    <Sheet open={Boolean(term)} onClose={onClose} title={<span lang="en">{term?.en}</span>}>
      {term && (
        <div className="term-card">
          <div className="term-say">
            <p lang={second()} className="term-script">
              {term.script}
            </p>
            <ReadAloud lang="en" prefix="term:en" items={() => [{ key: "term:en", lang: "en", text: term.en.replace(/ \(.*\)$/, "") }]} />
          </div>
          <div className="term-telugu" lang={second()}>
            <p className="term-name">
              {term.te} <span lang="te-Latn">{term.roman}</span>
            </p>
            <p>{term.meaning_te}</p>
            <ReadAloud lang="te" prefix="term:te" items={() => [{ key: "term:te", lang: "te", text: `${term.te}. ${term.meaning_te}`, clip }]} />
          </div>
          <p lang="en" className="term-english">
            <Icon name="text" size={20} /> {term.meaning_en}
          </p>
        </div>
      )}
    </Sheet>
  );
}
