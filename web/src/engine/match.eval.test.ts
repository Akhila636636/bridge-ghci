import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Pack } from "../lib/pack";
import cases from "./doubts.eval.json";
import { Matcher } from "./match";

const pack = JSON.parse(readFileSync(new URL("../../public/packs/sound.json", import.meta.url), "utf8")) as Pack;
const matcher = new Matcher(pack);

type Case = [string, string[]];

/** Score a set of doubts. A wrong direct answer is the outcome that matters most. */
function score(set: Case[]) {
  const tally = { covered: 0, direct: 0, offered: 0, wrong: 0, missed: 0, outside: 0, refused: 0, suggested: 0, answeredOutside: 0 };
  const misses: string[] = [];
  for (const [text, expected] of set) {
    const found = matcher.find(text);
    const ids = found.kind === "answer" ? [found.doubt.id] : found.kind === "choose" ? found.doubts.map((d) => d.id) : [];
    const note = () => misses.push(`${text}  ->  ${found.kind} ${ids.join(",")} ${found.score.toFixed(2)} (expected ${expected.join("/") || "nothing"})`);
    if (expected.length === 0) {
      tally.outside++;
      if (found.kind === "none") tally.refused++;
      else if (found.kind === "answer") { tally.answeredOutside++; note(); }
      else { tally.suggested++; note(); }
      continue;
    }
    tally.covered++;
    const right =
      found.kind === "passage"
        ? pack.doubts.some((d) => expected.includes(d.id) && d.para === found.para)
        : ids.some((id) => expected.includes(id));
    if (found.kind === "answer" && right) tally.direct++;
    else if (found.kind === "answer") { tally.wrong++; note(); }
    else if (right) tally.offered++;
    else { tally.missed++; note(); }
  }
  return { tally, misses };
}

describe("doubt matching", () => {
  it("answers held-out doubts and almost never answers wrongly", () => {
    const dev = score(cases.dev as Case[]);
    const test = score(cases.test as Case[]);
    if (process.env.EVAL_REPORT) {
      writeFileSync(process.env.EVAL_REPORT, JSON.stringify({ note: cases.note, dev, test }, null, 2));
    }
    expect((test.tally.direct + test.tally.offered) / test.tally.covered).toBeGreaterThanOrEqual(0.85);
    expect(test.tally.wrong / test.tally.covered).toBeLessThanOrEqual(0.05);
    expect(test.tally.answeredOutside).toBe(0);
  });

  it("only ever returns prepared answers", () => {
    const ids = new Set(pack.doubts.map((d) => d.id));
    for (const [text] of [...cases.dev, ...cases.test] as Case[]) {
      const found = matcher.find(text);
      if (found.kind === "answer") expect(ids.has(found.doubt.id)).toBe(true);
    }
  });

  it("ignores empty and question-only input", () => {
    expect(matcher.find("").kind).toBe("none");
    expect(matcher.find("ante enti").kind).toBe("none");
  });
});
