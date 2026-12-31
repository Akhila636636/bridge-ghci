import type { Term } from "./pack";

/**
 * Chrome's built-in translator. It downloads a language pack once and then runs
 * on the device, with no key and no account. Only the teacher's desk uses it,
 * and what it writes waits for the teacher like any other machine text.
 * https://developer.chrome.com/docs/ai/translator-api
 */
type Pair = { sourceLanguage: string; targetLanguage: string };
type Availability = "unavailable" | "downloadable" | "downloading" | "available";
interface Translator {
  translate(text: string): Promise<string>;
  destroy(): void;
}
interface TranslatorClass {
  availability(pair: Pair): Promise<Availability>;
  create(options: Pair & { monitor?: (monitor: EventTarget) => void }): Promise<Translator>;
}

const pair = (target: string): Pair => ({ sourceLanguage: "en", targetLanguage: target });
const translatorClass = () => (globalThis as unknown as { Translator?: TranslatorClass }).Translator;

export async function canTranslate(target = "te"): Promise<boolean> {
  try {
    return ((await translatorClass()?.availability(pair(target))) ?? "unavailable") !== "unavailable";
  } catch {
    return false;
  }
}

/** Must be called from a click, because the browser may need to download the language. */
export async function openTranslator(onDownload: (share: number) => void, target = "te"): Promise<Translator> {
  const Class = translatorClass();
  if (!Class) throw new Error("This browser has no translator.");
  return Class.create({
    ...pair(target),
    monitor: (m) => m.addEventListener("downloadprogress", (e) => onDownload((e as ProgressEvent).loaded)),
  });
}

/**
 * Put science words back into English. A translator turns "echo" into
 * ప్రతిధ్వని, but the student meets "echo" in the exam, so the English word
 * stays in the sentence and its Telugu meaning is one tap away.
 */
export function keepTerms(telugu: string, ids: string[], glossary: Record<string, Term>): string {
  const wanted = ids
    .flatMap((id) => [glossary[id]?.te, glossary[id]?.script].map((form) => ({ id, form: form?.trim() ?? "" })))
    .filter(({ form }) => form.length >= 2)
    .sort((a, b) => b.form.length - a.form.length);
  let out = telugu;
  const slots: string[] = [];
  for (const { id, form } of wanted) {
    // A vowel sign or virama right after means the match stops in the middle of a letter.
    const whole = new RegExp(`(?<![\\u0c00-\\u0c7f])${form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\u0c3e-\\u0c56])(?=([\\u0c00-\\u0c7f])?)`, "gu");
    const english = glossary[id]!.en.replace(/ \(.*\)$/, "");
    out = out.replace(whole, (_, ending?: string) => {
      slots.push(`[[${id}|${english}]]`);
      return `\uE000${slots.length - 1}\uE001${ending ? " " : ""}`;
    });
  }
  return out.replace(/\uE000(\d+)\uE001/g, (_, n: string) => slots[Number(n)]!);
}
