import { describe, expect, it } from "vitest";
import words from "../../../../content/glossary/levels.json";
import pack from "../../../public/packs/sound.json";

const bare = (word: string) => word.replace(/[^\p{L}\p{M}]/gu, "");

describe("the sample chapter's stories for early readers", () => {
  it.each(pack.stories)("$id uses only words its level knows", (story) => {
    const known = new Set(Object.entries(words).flatMap(([level, list]) => (Number(level) <= story.level ? list : [])));
    const used = story.lines.flatMap((line) => line.split(/\s+/)).map(bare);
    expect(used.filter((word) => !known.has(word))).toEqual([]);
  });

  it("has two stories at every level", () => {
    for (const level of [1, 2, 3, 4]) expect(pack.stories.filter((s) => s.level === level)).toHaveLength(2);
  });
});
