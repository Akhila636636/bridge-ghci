import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Pack } from "../lib/pack";
import { Matcher } from "./match";

/** A chapter with no prepared doubts. Only the passages from the chapter can answer. */
const pack = JSON.parse(readFileSync(new URL("../../public/packs/sound.json", import.meta.url), "utf8")) as Pack;
const matcher = new Matcher({ ...pack, doubts: [] });

describe("answers from the chapter text, with no prepared doubts", () => {
  it("points to the passage and its page", () => {
    const found = matcher.find("What makes the eardrum vibrate?");
    expect(found.kind).toBe("passage");
    if (found.kind === "passage") expect(found.page).toBe(1);
    expect(matcher.find("What is the speed of sound in air?")).toMatchObject({ kind: "passage", page: 2 });
  });

  it("refuses a question the chapter does not answer", () => {
    expect(matcher.find("cricket score").kind).toBe("none");
  });

  // Known misses, written down so they are visible: the chapter covers these, the matcher does not find them yet.
  it.todo("finds the echo passage for 'Why does the sound travel back as an echo?'");
  it.todo("finds the brick speed for 'What is the speed of sound in brick?'");
});
