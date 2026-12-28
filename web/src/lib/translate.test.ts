import { describe, expect, it } from "vitest";
import type { Term } from "./pack";
import { keepTerms } from "./translate";

const term = (en: string, te: string, script = ""): Term => ({ en, te, script, roman: "", meaning_en: "", meaning_te: "" });
const glossary = { echo: term("echo", "ప్రతిధ్వని", "ఎకో"), sound: term("sound", "ధ్వని"), speed: term("speed", "వేగం") };

describe("keepTerms", () => {
  it("puts the English science word back and keeps the Telugu ending", () => {
    expect(keepTerms("మనం ప్రతిధ్వనిని వింటాం.", ["echo"], glossary)).toBe("మనం [[echo|echo]] ని వింటాం.");
  });
  it("prefers the longer word, so an echo never becomes half a sound", () => {
    expect(keepTerms("ప్రతిధ్వని ఒక ధ్వని", ["sound", "echo"], glossary)).toBe("[[echo|echo]] ఒక [[sound|sound]]");
  });
  it("leaves a word alone when the match would cut a letter in two", () => {
    expect(keepTerms("ధ్వనిా", ["sound"], glossary)).toBe("ధ్వనిా");
  });
  it("changes nothing when no word is known", () => {
    expect(keepTerms("ఇది ఒక వాక్యం.", [], glossary)).toBe("ఇది ఒక వాక్యం.");
  });
});
