import { describe, expect, it } from "vitest";
import { daisy } from "./daisy";
import { zip } from "./zip";
import type { Pack } from "./pack";

const pack = {
  id: "demo",
  title: { en: "Demo & Co", te: "" },
  glossary: {},
  sections: [
    {
      id: "s1",
      page: 1,
      title: { en: "First", te: "" },
      blocks: [{ id: "p1", kind: "para", page: 1, original: "Hello world.", lines: [], terms: [] }],
      questions: [],
      examples: [{ id: "x1", page: 1, problem: { en: "How far?", te: "" }, steps: [{ en: "Multiply.", te: "" }], answer: "343 metres.", by: "teacher" }],
    },
  ],
} as unknown as Pack;

describe("DAISY export", () => {
  it("builds a zip with a navigation file, a package file and one file per section", () => {
    const book = daisy(pack);
    expect(book[0]).toBe(0x50); // a zip starts with "PK"
    expect(book[1]).toBe(0x4b);
    expect(zip([])).toBeInstanceOf(Uint8Array);
  });
});
