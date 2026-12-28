import type { Pack, Support } from "./pack";
import type { ChapterProgress } from "./store";

/** A section shows what the reader chose, else what the last check decided, else full Telugu. */
export function supportFor(pack: Pack, progress: ChapterProgress, sectionId: string): Support {
  const pinned = progress.pinned[sectionId];
  if (pinned !== undefined) return pinned;
  let current: Support = 3;
  for (const section of pack.sections) {
    current = progress.support[section.id] ?? current;
    if (section.id === sectionId) break;
  }
  return current;
}
