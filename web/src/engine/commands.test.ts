import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Pack } from "../lib/pack";
import { commandIn } from "./commands";

const pack = JSON.parse(readFileSync("public/packs/sound.json", "utf8")) as Pack;

describe("voice commands", () => {
  it.each([
    ["Next.", "next"],
    ["తర్వాత", "next"],
    ["ఆపు", "stop"],
    ["please stop", "stop"],
    ["మళ్లీ చదువు", "again"],
    ["nemmadiga", "slower"],
    ["What can I say?", "help"],
  ])("hears %s", (heard, wanted) => expect(commandIn(heard, pack)).toEqual({ do: wanted }));

  it.each([
    ["go to section 3", 2],
    ["open the second section", 1],
    ["మూడో భాగం", 2],
    ["go to echoes", 2],
  ])("opens a section from %s", (heard, index) => expect(commandIn(heard, pack)).toEqual({ do: "open", section: pack.sections[index]!.id }));

  it.each(["how do you stop an echo", "what is the next harmonic", "echo ante enti", "go to the moon"])("leaves %s as a doubt", (heard) => expect(commandIn(heard, pack)).toBeNull());
});
