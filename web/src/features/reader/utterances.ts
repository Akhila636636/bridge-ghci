import { plain, sentences } from "../../lib/marks";
import { isText, type Block, type Lang, type Level, type Pack, type TextBlock } from "../../lib/pack";
import { hasVoice, type Utterance } from "../../lib/speech";

/** The sentences of a paragraph at one reading level. */
export function englishLines(block: TextBlock, level: Level): string[] {
  if (level === "original") return sentences(block.original);
  return block.lines.map((line) => line[level] || line.standard);
}

/** What to say for a paragraph, sentence by sentence, so the page can follow along. */
export function readBlock(pack: Pack, block: Block, level: Level, lang: Lang): Utterance[] {
  const clip = pack.audio[block.id];
  if (!isText(block)) {
    return [{ key: `${block.id}:${lang}:0`, lang, text: `${block.title[lang]}. ${block.description[lang]}`, clip }];
  }
  if (lang === "en") {
    return englishLines(block, level).map((line, i) => ({ key: `${block.id}:en:${i}`, lang, text: plain(line, pack.glossary) }));
  }
  if (!hasVoice("te")) {
    return [{ key: `${block.id}:te:all`, lang, clip, text: "" }];
  }
  return block.lines.map((line, i) => ({ key: `${block.id}:te:${i}`, lang, text: plain(line.te, pack.glossary) }));
}

/** "p3:en:1" is sentence 1. "p3:te:all" lights the whole paragraph. */
export function spokenLine(playing: string | null, blockId: string, lang: Lang): number | "all" | null {
  if (!playing?.startsWith(`${blockId}:${lang}:`)) return null;
  const tail = playing.slice(blockId.length + lang.length + 2);
  return tail === "all" ? "all" : Number(tail);
}
