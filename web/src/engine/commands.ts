import type { Pack } from "../lib/pack";
import { normalise } from "./match";

/** What a student can say to move around the chapter without looking at it. */
export type Command = { do: "play" | "stop" | "next" | "back" | "again" | "slower" | "faster" | "sections" | "help" } | { do: "open"; section: string };

/** Whole short sentences only, so "how do you stop an echo" stays a doubt. */
const SAY: Record<Exclude<Command["do"], "open">, string[]> = {
  play: ["play", "read", "read aloud", "start", "continue", "go on", "read it", "చదువు", "చదవండి", "చదివి వినిపించు", "మొదలుపెట్టు", "కొనసాగించు", "chaduvu", "chadavandi", "modalupettu"],
  stop: ["stop", "pause", "wait", "quiet", "ఆపు", "ఆపండి", "ఆగు", "ఆగండి", "aapu", "aapandi", "aagu"],
  next: ["next", "next part", "next paragraph", "skip", "forward", "తర్వాత", "తర్వాతది", "తరువాత", "ముందుకు", "ముందుకు వెళ్లు", "tarvata", "tarvatha", "munduku"],
  back: ["back", "go back", "previous", "before", "వెనక్కి", "వెనక్కి వెళ్లు", "ముందుది", "venakki"],
  again: ["again", "repeat", "say that again", "once more", "మళ్లీ", "మళ్ళీ", "మళ్లీ చదువు", "మళ్లీ చెప్పు", "ఇంకోసారి", "malli", "malli cheppu", "inkosari"],
  slower: ["slower", "slow", "slow down", "too fast", "నెమ్మదిగా", "మెల్లగా", "nemmadiga", "mellaga"],
  faster: ["faster", "fast", "speed up", "too slow", "త్వరగా", "వేగంగా", "tvaraga", "veganga"],
  sections: ["sections", "headings", "contents", "list sections", "what is in this chapter", "భాగాలు", "శీర్షికలు", "bhagalu"],
  help: ["help", "what can i say", "commands", "సహాయం", "sahayam"],
};

const OPEN = /^(?:go to|open|jump to|read)\s+(?:the\s+)?(?:section\s+)?(.+?)(?:\s+section)?$/;
const OPEN_TE = /^(.+?)\s+(?:భాగం|భాగానికి|section)(?:\s+(?:వెళ్లు|చదువు|తెరువు|ki vellu|chaduvu))?$/;
const NUMBERS: Record<string, number> = { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5, ఒకటి: 1, మొదటి: 1, రెండు: 2, రెండో: 2, రెండవ: 2, మూడు: 3, మూడో: 3, మూడవ: 3, నాలుగు: 4, నాలుగో: 4, నాలుగవ: 4, ఐదు: 5, ఐదో: 5, ఐదవ: 5 };

const PHRASES = new Map(Object.entries(SAY).flatMap(([name, forms]) => forms.map((form) => [normalise(form), name as Exclude<Command["do"], "open">])));

export function commandIn(heard: string, pack: Pack): Command | null {
  const text = normalise(heard).replace(/^(?:please|bridge|ok)\s+|\s+please$/g, "");
  const plain = PHRASES.get(text);
  if (plain) return { do: plain };
  const name = (OPEN.exec(text) ?? OPEN_TE.exec(text))?.[1];
  if (!name) return null;
  const number = NUMBERS[name] ?? Number(name);
  const byNumber = Number.isInteger(number) ? pack.sections[number - 1] : undefined;
  const byName = pack.sections.find((s) => [s.title.en, s.title.te].map(normalise).some((title) => title && (title === name || (name.length >= 4 && title.includes(name)))));
  const section = byNumber ?? byName;
  return section ? { do: "open", section: section.id } : null;
}
