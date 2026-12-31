import { sentences, termsIn } from "../../lib/marks";
import { isText, type Block, type Line, type Pack, type Question, type TextBlock } from "../../lib/pack";
import { keepTerms, openTranslator } from "../../lib/translate";

/** Everything in a section that a machine wrote and a teacher should read. */
export const isDrafted = (block: Block) => (isText(block) ? block.lines.some((l) => l.standard || l.te) : Boolean(block.description.en || block.description.te));
export const isMachine = (item: { by?: string }) => (item.by ?? "ai") === "ai";

export function sectionTargets(pack: Pack, index: number): string[] {
  const section = pack.sections[index]!;
  const blocks = new Set(section.blocks.map((b) => b.id));
  return [
    ...section.blocks.filter(isDrafted).map((b) => b.id),
    ...section.questions.filter((q: Question & { by?: string }) => isMachine(q)).map((q) => q.id),
    ...pack.doubts.filter((d: (typeof pack.doubts)[number] & { by?: string }) => blocks.has(d.para) && isMachine(d)).map((d) => d.id),
  ];
}

/** Paragraphs that still have no Telugu. */
export const untranslated = (pack: Pack): TextBlock[] => pack.sections.flatMap((s) => s.blocks).filter((b): b is TextBlock => isText(b) && !b.lines.some((l) => l.te));

/** Translate every paragraph on this device, one after another, saving each one as it is ready. */
export async function translateHere(
  pack: Pack,
  tell: (note: { download?: number; done?: number; total?: number }) => void,
  save: (block: string, lines: Line[]) => Promise<unknown>,
  stopped: () => boolean,
): Promise<void> {
  const blocks = untranslated(pack);
  const translator = await openTranslator((download) => tell({ download }), pack.language ?? "te");
  try {
    for (const [i, block] of blocks.entries()) {
      if (stopped()) return;
      tell({ done: i, total: blocks.length });
      const lines: Line[] = [];
      for (const sentence of sentences(block.original)) {
        const bare = sentence.replace(/\[\[\w+\|([^\]]+)\]\]/g, "$1").replace(/\[\[(\w+)\]\]/g, (_, id: string) => pack.glossary[id]?.en ?? id);
        lines.push({ standard: "", simple: "", te: keepTerms(await translator.translate(bare), termsIn([sentence]), pack.glossary) });
      }
      await save(block.id, lines);
    }
    tell({ done: blocks.length, total: blocks.length });
  } finally {
    translator.destroy();
  }
}

/** Readings for early readers. A child sees none of them until a teacher has checked it. */
export const storyTargets = (pack: Pack): string[] => (pack.stories ?? []).map((s) => s.id);
