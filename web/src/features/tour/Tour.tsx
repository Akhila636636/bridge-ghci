import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import "../../styles/site.css";

const SEEN = "bridge.toured";
export const openTour = () => window.dispatchEvent(new Event("bridge:tour"));

interface Step {
  title: string;
  href: string;
  where: string;
  body: string;
}

export const STEPS: Step[] = [
  {
    title: "Welcome to Bridge",
    href: "/",
    where: "Home",
    body: "Bridge turns one school chapter into three ways of learning it. Bridge reads it beside your own language. Access lets you listen, navigate by voice and use a screen reader. Foundation helps children who are still learning to read. The same chapter powers all three.",
  },
  {
    title: "Choose your language",
    href: "/",
    where: "Top of every page",
    body: "Use the Language box at the top right. Bridge offers 22 Indian languages, plus English. The sample chapter is ready in Telugu and Hindi, with most of it in Tamil, Bengali and Marathi. A chapter you upload can be written in any of them.",
  },
  {
    title: "Pick a chapter",
    href: "/#chapters",
    where: "Chapters on the home page",
    body: "Chapters lists every chapter that is ready. The Sound chapter is the sample. To use your own book, choose Add a chapter and upload one chapter as a PDF or a clear photo of one page.",
  },
  {
    title: "Read it side by side (Bridge)",
    href: "/read/sound",
    where: "Bridge",
    body: "English and your language sit side by side, paragraph by paragraph. Tap a highlighted science word for its meaning. Move the slider to choose a simpler English. Ask a doubt with the button at the bottom. A check of questions comes after each section.",
  },
  {
    title: "Listen (Access)",
    href: "/access/sound",
    where: "Access",
    body: "Move by heading, figure, question or table cell with the buttons. Press Speak and say a command such as next figure, explain this figure, read the table, or quiz me. Save bookmarks, and download the chapter as a book or as audio.",
  },
  {
    title: "Start reading (Foundation)",
    href: "/foundation",
    where: "Foundation",
    body: "For children in Classes 3 to 5. Add a child, take the one-minute placement, then read stories aloud. Every step uses pictures and large buttons. In a chapter you add, a story reaches a child only after a teacher has checked it.",
  },
  {
    title: "The teacher's desk",
    href: "/teacher",
    where: "Teacher's desk",
    body: "Teachers check the machine's translation, simpler English, questions, answers and stories before any student sees them. Approve each section, then publish. In a chapter you add, nothing unchecked reaches a student. The Sound sample is still waiting for its Telugu check, and says so.",
  },
  {
    title: "Add your own chapter",
    href: "/add",
    where: "Add a chapter",
    body: "Pick the language, then upload one chapter as a PDF or a clear photo of one page. Bridge finds the headings, paragraphs, figures and science words without AI. With an AI model or a Sarvam key, it also writes the translation and the questions. A teacher checks them afterwards.",
  },
  {
    title: "You are ready",
    href: "/",
    where: "Home",
    body: "Start with the sample chapter, or add your own. You can run this tour again at any time from the Tour button at the top of the page.",
  },
];

/** A short guided tour of the whole site. It opens by itself on the first visit, and from the Tour button after that. */
export function Tour() {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  const close = () => {
    localStorage.setItem(SEEN, "1");
    setOpen(false);
  };

  useEffect(() => {
    const show = () => {
      setAt(0);
      setOpen(true);
    };
    window.addEventListener("bridge:tour", show);
    const home = window.location.pathname.replace(/\/$/, "") === import.meta.env.BASE_URL.replace(/\/$/, "");
    const timer = !localStorage.getItem(SEEN) && home ? setTimeout(show, 600) : undefined;
    return () => {
      window.removeEventListener("bridge:tour", show);
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open, at]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  if (!open) return null;
  const step = STEPS[at]!;
  const last = at === STEPS.length - 1;
  return (
    <div className="tour-scrim">
      <section className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
        <p className="tour-count">
          Step {at + 1} of {STEPS.length} · {step.where}
        </p>
        <h2 id="tour-title" ref={heading} tabIndex={-1}>
          {step.title}
        </h2>
        <p className="tour-body">{step.body}</p>
        <p>
          <Link href={step.href} onClick={() => setOpen(true)} className="link">
            Open this page
          </Link>
        </p>
        <div className="tour-dots" aria-hidden="true">
          {STEPS.map((s, i) => (
            <i key={s.title} className={i === at ? "on" : ""} />
          ))}
        </div>
        <div className="row tour-actions">
          <button type="button" className="button quiet" disabled={at === 0} onClick={() => setAt(at - 1)}>
            Back
          </button>
          {last ? (
            <button type="button" className="button" onClick={close}>
              Finish
            </button>
          ) : (
            <button type="button" className="button" onClick={() => setAt(at + 1)}>
              Next
            </button>
          )}
          <button type="button" className="link" onClick={close}>
            Skip the tour
          </button>
        </div>
      </section>
    </div>
  );
}
