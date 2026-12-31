import { readState } from "./store";
import type { Pack } from "./pack";

/**
 * Every language Bridge can show beside the English. `code` names the file of
 * the translation (packs/<chapter>/<code>.json); `tag` is the BCP 47 tag that
 * voices and screen readers use; `sarvam` is the code the translation service uses.
 */
export interface Language {
  code: string;
  name: string;
  native: string;
  tag: string;
  sarvam: string;
}

export const LANGUAGES: Language[] = [
  { code: "te", name: "Telugu", native: "తెలుగు", tag: "te-IN", sarvam: "te-IN" },
  { code: "hi", name: "Hindi", native: "हिन्दी", tag: "hi-IN", sarvam: "hi-IN" },
  { code: "bn", name: "Bengali", native: "বাংলা", tag: "bn-IN", sarvam: "bn-IN" },
  { code: "mr", name: "Marathi", native: "मराठी", tag: "mr-IN", sarvam: "mr-IN" },
  { code: "ta", name: "Tamil", native: "தமிழ்", tag: "ta-IN", sarvam: "ta-IN" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", tag: "kn-IN", sarvam: "kn-IN" },
  { code: "ml", name: "Malayalam", native: "മലയാളം", tag: "ml-IN", sarvam: "ml-IN" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી", tag: "gu-IN", sarvam: "gu-IN" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ", tag: "pa-IN", sarvam: "pa-IN" },
  { code: "ur", name: "Urdu", native: "اردو", tag: "ur-IN", sarvam: "ur-IN" },
  { code: "or", name: "Odia", native: "ଓଡ଼ିଆ", tag: "or-IN", sarvam: "od-IN" },
  { code: "as", name: "Assamese", native: "অসমীয়া", tag: "as-IN", sarvam: "as-IN" },
  { code: "ne", name: "Nepali", native: "नेपाली", tag: "ne-IN", sarvam: "ne-IN" },
  { code: "sa", name: "Sanskrit", native: "संस्कृतम्", tag: "sa-IN", sarvam: "sa-IN" },
  { code: "sd", name: "Sindhi", native: "سنڌي", tag: "sd-IN", sarvam: "sd-IN" },
  { code: "ks", name: "Kashmiri", native: "کٲشُر", tag: "ks-IN", sarvam: "ks-IN" },
  { code: "kok", name: "Konkani", native: "कोंकणी", tag: "kok-IN", sarvam: "kok-IN" },
  { code: "mai", name: "Maithili", native: "मैथिली", tag: "mai-IN", sarvam: "mai-IN" },
  { code: "doi", name: "Dogri", native: "डोगरी", tag: "doi-IN", sarvam: "doi-IN" },
  { code: "brx", name: "Bodo", native: "बर'", tag: "brx-IN", sarvam: "brx-IN" },
  { code: "mni", name: "Manipuri", native: "ꯃꯤꯇꯩ ꯂꯣꯟ", tag: "mni-IN", sarvam: "mni-IN" },
  { code: "sat", name: "Santali", native: "ᱥᱟᱱᱛᱟᱲᱤ", tag: "sat-IN", sarvam: "sat-IN" },
];

export const DEFAULT_LANGUAGE = "te";
export type Second = string;
export const second = (): Second => readState().profile.language;
export const languageOf = (code: string): Language => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]!;
/** The language's own name, for a label on that language's column. */
export const SECOND_NAME: Record<string, string> = Object.fromEntries(LANGUAGES.map((l) => [l.code, l.native]));

export interface Overlay {
  title: string;
  subject: string;
  sections: Record<string, string>;
  blocks: Record<string, { gist?: string; lines?: string[]; title?: string; caption?: string; description?: string; brief?: string }>;
  questions: Record<string, { stem: string; options: string[]; why: string }>;
  doubts: Record<string, { q: string; a: string }>;
  examples?: Record<string, { problem: string; steps: string[] }>;
  /** Chart labels, keyed by their English. */
  labels?: Record<string, string>;
  glossary: Record<string, { script: string; te: string; roman: string; meaning_te: string }>;
}

/** Put the overlay's language where the Telugu was. Anything it does not cover is left blank, never mixed. */
export function overlay(pack: Pack, over: Overlay): Pack {
  return {
    ...pack,
    title: { ...pack.title, te: over.title },
    subject: { ...pack.subject, te: over.subject },
    audio: {},
    glossary: Object.fromEntries(Object.entries(pack.glossary).map(([id, t]) => [id, { ...t, script: "", te: "", roman: "", meaning_te: "", ...over.glossary[id] }])),
    sections: pack.sections.map((s) => ({
      ...s,
      title: { ...s.title, te: over.sections[s.id] ?? "" },
      blocks: s.blocks.map((b) => {
        const o = over.blocks[b.id] ?? {};
        if (b.kind === "figure") {
          const both = (value: { en: string } | undefined, te = "") => ({ en: value?.en ?? "", te });
          return { ...b, data: b.data?.map((row) => ({ ...row, te: over.labels?.[String(row.en)] ?? "" })), title: both(b.title, o.title), caption: both(b.caption, o.caption), description: both(b.description, o.description), brief: both(b.brief, o.brief) };
        }
        return { ...b, gist: o.gist ?? "", lines: b.lines.map((line, i) => ({ ...line, te: o.lines?.[i] ?? "" })), equation: b.equation && { ...b.equation, spoken: { ...b.equation.spoken, te: "" } } };
      }),
      examples: s.examples?.map((ex) => {
        const o = over.examples?.[ex.id];
        return { ...ex, problem: { ...ex.problem, te: o?.problem ?? "" }, steps: ex.steps.map((step, i) => ({ ...step, te: o?.steps[i] ?? "" })) };
      }),
      questions: s.questions.map((q) => ({ ...q, te: over.questions[q.id] ?? { stem: "", options: [], why: "" } })),
    })),
    doubts: pack.doubts.map((d) => ({ ...d, q: { ...d.q, te: over.doubts[d.id]?.q ?? "" }, a: { ...d.a, te: over.doubts[d.id]?.a ?? "" } })),
  };
}
