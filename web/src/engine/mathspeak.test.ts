import { describe, expect, it } from "vitest";
import { speakFormula } from "./mathspeak";

describe("speakFormula", () => {
  it("reads the chapter's formula in words", () => {
    expect(speakFormula("speed = distance ÷ time")).toBe("speed equals distance divided by time");
  });
  it("reads common physics forms", () => {
    expect(speakFormula("v = f × λ")).toBe("v equals f times lambda");
    expect(speakFormula("x^2 + 2x")).toBe("x squared plus 2 x");
    expect(speakFormula("d = v × t")).toBe("d equals v times t");
  });
  it("keeps unknown symbols as they are", () => {
    expect(speakFormula("a @ b")).toBe("a @ b");
  });
});
