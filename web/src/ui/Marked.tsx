import { createContext, Fragment, use, useMemo, type ReactNode } from "react";
import { pieces } from "../lib/marks";
import type { Term } from "../lib/pack";

interface TermContext {
  glossary: Record<string, Term>;
  open: (id: string, from: HTMLElement) => void;
}

const Context = createContext<TermContext>({ glossary: {}, open: () => undefined });

export function TermProvider({ value, children }: { value: TermContext; children: ReactNode }) {
  return <Context value={value}>{children}</Context>;
}

export const useTerms = () => use(Context);

/** Text with its glossary words turned into buttons. */
export function Marked({ text }: { text: string }) {
  const { glossary, open } = useTerms();
  const parts = useMemo(() => pieces(text, glossary), [text, glossary]);
  return parts.map((part, i) => {
    if (!part.term) return <span key={i}>{parts[i - 1]?.term ? part.text.replace(LEADING, "") : part.text}</span>;
    // Keep the full stop on the same line as the word it follows.
    const tail = LEADING.exec(parts[i + 1]?.text ?? "")?.[0];
    const word = (
      <button type="button" className="term" lang="en" aria-haspopup="dialog" onClick={(e) => (e.stopPropagation(), open(part.term!, e.currentTarget))}>
        {part.text}
      </button>
    );
    return tail ? (
      <span key={i} className="keep">
        {word}
        {tail}
      </span>
    ) : (
      <Fragment key={i}>{word}</Fragment>
    );
  });
}

const LEADING = /^[.,;:!?)”’]+/;
