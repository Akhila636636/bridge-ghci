import { languageOf, second } from "../../lib/language";
import { memo, useState } from "react";
import { termsIn } from "../../lib/marks";
import { hasTelugu, type Level, type Pack, type Support, type TextBlock } from "../../lib/pack";
import { usePlaying } from "../../lib/speech";
import { updateChapter } from "../../lib/store";
import { useWords } from "../../lib/words";
import { Marked, useTerms } from "../../ui/Marked";
import { ReadAloud } from "../../ui/ReadAloud";
import { englishLines, readBlock, spokenLine } from "./utterances";

interface Props {
  pack: Pack;
  block: TextBlock;
  level: Level;
  support: Support;
  found: boolean;
}

export const Paragraph = memo(function Paragraph({ pack, block, level, support, found }: Props) {
  const [lit, setLit] = useState<number | null>(null);
  const [peek, setPeek] = useState(false);
  const playing = usePlaying();
  const words = useWords();
  const { open } = useTerms();

  const english = englishLines(block, level);
  // The book's own sentences pair with the Telugu only when the Telugu was made from them one by one.
  const paired = (level !== "original" || !block.lines.some((l) => l.standard)) && english.length === block.lines.length;
  const telugu = hasTelugu(block);
  const full = telugu && (support === 3 || peek);
  const spokenEn = spokenLine(playing.key, block.id, "en");
  const spokenTe = spokenLine(playing.key, block.id, "te");
  const terms = termsIn([block.original, ...block.lines.map((l) => l.standard)]);

  const togglePeek = () => {
    if (!peek) updateChapter(pack.id, (p) => (p.peeked.includes(block.id) ? p : { ...p, peeked: [...p.peeked, block.id] }));
    setPeek(!peek);
  };
  const hover = (i: number) => (paired ? { onPointerEnter: () => setLit(i), onPointerLeave: () => setLit(null) } : {});
  const litClass = (i: number, spoken: number | "all" | null) => (spoken === "all" || spoken === i || lit === i ? "line lit" : "line");

  return (
    <div id={block.id} className={`block ${block.kind}${found ? " found" : ""}`} tabIndex={-1}>
      <div className="bank en" lang="en">
        <ReadAloud lang="en" prefix={`${block.id}:en:`} items={() => readBlock(pack, block, level, "en")} />
        <div className="stack">
          <p>
            {english.map((line, i) => (
              <span key={i} className={litClass(i, spokenEn)} {...hover(i)}>
                <Marked text={line} />{" "}
              </span>
            ))}
          </p>
          {block.equation && <p className="equation">{block.equation.text}</p>}
        </div>
      </div>

      <div className="bank te" lang={second()} data-form={full ? "full" : support}>
        {full && (
          <>
            <ReadAloud lang="te" prefix={`${block.id}:te:`} items={() => readBlock(pack, block, level, "te")} />
            <div className="stack">
              <p>
                {block.lines.map((line, i) => (
                  <span key={i} className={paired ? litClass(i, spokenTe) : spokenTe === "all" || spokenTe === i ? "line lit" : "line"} {...hover(i)}>
                    <Marked text={line.te} />{" "}
                  </span>
                ))}
              </p>
              {support < 3 && (
                <button type="button" className="peek" onClick={togglePeek}>
                  {words("Hide Telugu")}
                </button>
              )}
            </div>
          </>
        )}
        {!full && support === 2 && telugu && (
          <div className="stack">
            <p className="gist">
              <Marked text={block.gist || block.lines[0]!.te} />
            </p>
            <PeekButton onClick={togglePeek} label={words("Show Telugu")} />
          </div>
        )}
        {!full && ((support === 1 && telugu) || !telugu) && (
          <div className="stack">
            {terms.length > 0 && (
              <ul className="glosses">
                {terms.map((id) => (
                  <li key={id}>
                    <button type="button" aria-haspopup="dialog" onClick={(e) => open(id, e.currentTarget)}>
                      <span lang="en">{pack.glossary[id]?.en.replace(/ \(.*\)$/, "")}</span>
                      <b>{pack.glossary[id]?.te}</b>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {telugu && <PeekButton onClick={togglePeek} label={words("Show Telugu")} />}
          </div>
        )}
        {!full && support === 0 && telugu && <PeekButton onClick={togglePeek} label={languageOf(second()).native} long={words("Show Telugu")} />}
      </div>
    </div>
  );
});

function PeekButton({ onClick, label, long }: { onClick: () => void; label: string; long?: string }) {
  return (
    <button type="button" className="peek" onClick={onClick} aria-label={long}>
      {label}
    </button>
  );
}
