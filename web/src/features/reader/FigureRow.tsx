import { second } from "../../lib/language";
import { useId, useState } from "react";
import { type FigureBlock, type Pack, type Support } from "../../lib/pack";
import { Figure } from "../../figures/Figure";
import { useWords } from "../../lib/words";
import { ReadAloud } from "../../ui/ReadAloud";
import { readBlock } from "./utterances";

/** A figure sits across both columns, because a picture belongs to both languages. */
export function FigureRow({ pack, block, support, found }: { pack: Pack; block: FigureBlock; support: Support; found: boolean }) {
  const words = useWords();
  const [open, setOpen] = useState(false);
  const id = useId();
  const lang = support >= 2 && block.description.te ? "te" : "en";
  return (
    <figure id={block.id} className={`block figure${found ? " found" : ""}`} tabIndex={-1} aria-labelledby={`${id}-title`}>
      <div className="figure-frame">
        <div className="figure-head">
          <h3 id={`${id}-title`}>
            <span lang="en">{block.title.en}</span>
            {support > 0 && block.title.te && <span lang={second()}>{block.title.te}</span>}
          </h3>
        </div>
        <div lang="en">
          <Figure block={block} />
        </div>
        <figcaption>
          <p lang="en">{block.caption.en}</p>
          {support >= 2 && block.caption.te && <p lang={second()}>{block.caption.te}</p>}
          {block.description.en && (
            <div className="figure-words">
              <button type="button" className="link" aria-expanded={open} aria-controls={`${id}-text`} onClick={() => setOpen(!open)}>
                {words(open ? "Hide the description" : "Describe this figure")}
              </button>
              <div id={`${id}-text`} hidden={!open} className="figure-text">
                <ReadAloud lang={lang} prefix={`${block.id}:${lang}:`} items={() => readBlock(pack, block, "standard", lang)} />
                <p lang={lang}>{block.description[lang]}</p>
              </div>
            </div>
          )}
        </figcaption>
      </div>
    </figure>
  );
}
