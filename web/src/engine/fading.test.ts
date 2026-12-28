import { describe, expect, it } from "vitest";
import { decide, independence, step } from "./fading";

describe("decide", () => {
  it("takes Telugu one step away when three of four are right in English", () => {
    expect(decide(["english", "english", "english", "language"])).toBe("less");
  });
  it("keeps Telugu when the English is the problem", () => {
    expect(decide(["english", "language", "language", "english"])).toBe("same");
  });
  it("brings Telugu back when the idea itself is missing", () => {
    expect(decide(["concept", "concept", "english", "english"])).toBe("more");
  });
  it("does not fade while the student still opens most of the Telugu", () => {
    expect(decide(["english", "english", "english", "english"], 0.8)).toBe("same");
  });
  it("changes nothing without evidence", () => {
    expect(decide([])).toBe("same");
  });
});

describe("step", () => {
  it("moves one step at a time and stays between 0 and 3", () => {
    expect(step(3, "less")).toBe(2);
    expect(step(0, "less")).toBe(0);
    expect(step(3, "more")).toBe(3);
  });
});

it("measures independence as the share right in English", () => {
  expect(independence(["english", "language", "concept", "english"])).toBe(0.5);
  expect(independence([])).toBe(0);
});
