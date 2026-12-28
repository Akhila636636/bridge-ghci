import { hasTelugu, isText, type Pack, type Support } from "./pack";
import type { ChapterProgress } from "./store";

/** Until a chapter has Telugu sentences, it can offer Telugu for its words and no more. */
const most = (pack: Pack): Support => (pack.sections.some((s) => s.blocks.some((b) => isText(b) && hasTelugu(b))) ? 3 : 1);

export const isLimited = (pack: Pack) => most(pack) < 3;

/** A section shows what the reader chose, else what the last check decided, else full Telugu. */
export function supportFor(pack: Pack, progress: ChapterProgress, sectionId: string): Support {
  const pinned = progress.pinned[sectionId];
  const limit = most(pack);
  if (pinned !== undefined) return Math.min(pinned, limit) as Support;
  let current: Support = 3;
  for (const section of pack.sections) {
    current = progress.support[section.id] ?? current;
    if (section.id === sectionId) break;
  }
  return Math.min(current, limit) as Support;
}
