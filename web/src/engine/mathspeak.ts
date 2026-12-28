import type { Lang } from "../lib/pack";

/** Formulas in words, so a voice says "x squared plus 2 x" and not symbol by symbol. */
const WORDS = {
  en: { "=": "equals", "+": "plus", "-": "minus", "−": "minus", "×": "times", "*": "times", "÷": "divided by", "/": "over", "<": "is less than", ">": "is greater than", squared: "squared", cubed: "cubed", power: "to the power", root: "square root of", pi: "pi", open: "open bracket", close: "close bracket" },
  te: { "=": "సమానం", "+": "ప్లస్", "-": "మైనస్", "−": "మైనస్", "×": "గుణించు", "*": "గుణించు", "÷": "భాగించు", "/": "బై", "<": "కంటే తక్కువ", ">": "కంటే ఎక్కువ", squared: "స్క్వేర్", cubed: "క్యూబ్", power: "పవర్", root: "వర్గమూలం", pi: "పై", open: "బ్రాకెట్ మొదలు", close: "బ్రాకెట్ ముగింపు" },
} as const;

/** Greek letters that physics formulas use. Telugu voices get the English names, which is how the words are spoken in class. */
const GREEK: Record<string, string> = { λ: "lambda", μ: "mu", ω: "omega", θ: "theta", Δ: "delta", ρ: "rho", σ: "sigma", τ: "tau", ν: "nu" };

export function speakFormula(formula: string, lang: Lang = "en"): string {
  const w = WORDS[lang];
  const tokens = formula.replace(/\^2\b/g, "²").replace(/\^3\b/g, "³").match(/\d+(?:\.\d+)?|[A-Za-zΑ-Ωα-ω]{2,}|[A-Za-zΑ-Ωα-ω]|\S/g) ?? [];
  return tokens
    .map((t) => {
      if (t === "²") return w.squared;
      if (t === "³") return w.cubed;
      if (t === "^") return w.power;
      if (t === "√") return w.root;
      if (t === "π") return w.pi;
      if (t in GREEK) return GREEK[t]!;
      if (t === "(") return w.open;
      if (t === ")") return w.close;
      return (w as Record<string, string>)[t] ?? t;
    })
    .join(" ");
}
