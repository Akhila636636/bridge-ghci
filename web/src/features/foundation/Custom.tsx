import { useEffect, useState } from "react";
import { Link } from "wouter";
import { api } from "../../lib/api";
import { isText, type Level, type Pack, type Support } from "../../lib/pack";
import { TermProvider } from "../../ui/Marked";
import { Mockup } from "../../ui/Mockup";
import { Failed, Loading } from "../../ui/States";
import { TopBar } from "../../ui/TopBar";
import { FigureRow } from "../reader/FigureRow";
import { Paragraph } from "../reader/Paragraph";
import "../../styles/reader.css";
import "../../styles/home.css";
import "../../styles/add.css";
import "../../styles/foundation.css";

const SUPPORT: [Support, string][] = [
  [3, "Every sentence"],
  [2, "The key idea"],
  [1, "Hard words only"],
  [0, "Only when asked"],
];
const LEVELS: [Level, string][] = [
  ["simple", "Simple"],
  ["standard", "Standard"],
  ["original", "As in the book"],
];

/** A design for teachers and NGOs: put a mode together and see it on a real page at once. */
export default function Custom() {
  const [pack, setPack] = useState<Pack | "failed" | null>(null);
  const [support, setSupport] = useState<Support>(2);
  const [level, setLevel] = useState<Level>("simple");
  const [size, setSize] = useState(1.2);
  const [wide, setWide] = useState(true);
  const [figureFirst, setFigureFirst] = useState(true);
  const [name, setName] = useState("Evening class, Warangal");

  useEffect(() => {
    document.title = "Your own mode, mockup · Bridge";
    api.chapter("sound").then(setPack, () => setPack("failed"));
  }, []);
  if (pack === null) return <Loading what="Opening the preview" />;
  if (pack === "failed") return <Failed message="The preview did not load." />;

  const blocks = pack.sections[0]!.blocks;
  const text = blocks.filter(isText).slice(1, 3);
  const figure = blocks.find((b) => !isText(b));
  const picture = figure && !isText(figure) && <FigureRow pack={pack} block={figure} support={support} found={false} />;

  return (
    <div className="custom">
      <TopBar>
        <Link href="/modes">All modes</Link>
      </TopBar>
      <main id="main" className="custom-main">
        <form className="custom-form" onSubmit={(e) => e.preventDefault()}>
          <h1>Your own mode</h1>
          <Mockup>The preview is real. Saving a mode and giving it to a class is not built yet.</Mockup>
          <div>
            <label htmlFor="mode-name">Who is it for?</label>
            <input id="mode-name" className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <Choice name="support" title="Telugu" options={SUPPORT} value={support} onChange={setSupport} />
          <Choice name="level" title="English" options={LEVELS} value={level} onChange={setLevel} />
          <label>
            Letter size
            <input className="range" type="range" min={1} max={1.7} step={0.1} value={size} aria-valuetext={`${Math.round(size * 100)} percent`} onChange={(e) => setSize(Number(e.target.value))} />
          </label>
          <label className="switch">
            Extra space between lines
            <input type="checkbox" role="switch" checked={wide} onChange={() => setWide(!wide)} />
          </label>
          <label className="switch">
            Picture before words
            <input type="checkbox" role="switch" checked={figureFirst} onChange={() => setFigureFirst(!figureFirst)} />
          </label>
        </form>
        <section className="custom-preview" aria-label="Preview" style={{ "--size": size } as React.CSSProperties} data-spacing={wide ? "wide" : "normal"}>
          <h2>{name || "Your mode"}</h2>
          <TermProvider value={{ glossary: pack.glossary, open: () => undefined }}>
            <div className="banks" data-support={support}>
              {figureFirst && picture}
              {text.map((b) => (
                <Paragraph key={b.id} pack={pack} block={b} level={level} support={support} found={false} />
              ))}
              {!figureFirst && picture}
            </div>
          </TermProvider>
        </section>
      </main>
    </div>
  );
}

function Choice<T extends string | number>({ name, title, options, value, onChange }: { name: string; title: string; options: [T, string][]; value: T; onChange: (value: T) => void }) {
  return (
    <fieldset className="choice">
      <legend>{title}</legend>
      {options.map(([v, label]) => (
        <label key={v}>
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
