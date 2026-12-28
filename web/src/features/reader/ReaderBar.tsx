import { useState } from "react";
import { Link } from "wouter";
import { type Level, type Pack, type Section, type Support, levelsIn } from "../../lib/pack";
import { isLimited, supportFor } from "../../lib/support";
import { update, updateChapter, useProgress, useStore } from "../../lib/store";
import { useWords } from "../../lib/words";
import { Braid } from "../../ui/Braid";
import { Icon } from "../../ui/icons";
import { Sheet } from "../../ui/Sheet";
import { LanguagePick } from "../../ui/LanguagePick";

const LEVEL_NAMES = { simple: "Simple", standard: "Standard", original: "Original" } as const;
const SUPPORT_NAMES = { 3: "Beside", 2: "Key idea", 1: "Words", 0: "When I ask" } as const;

export function LevelSlider({ pack }: { pack: Pack }) {
  const level = useStore((s) => s.level);
  const words = useWords();
  const levels = levelsIn(pack);
  const at = Math.max(0, levels.indexOf(level));
  if (levels.length === 1) return <p className="level only">{words("Original")}</p>;
  return (
    <div className="level">
      <input
        className="range"
        type="range"
        min={0}
        max={levels.length - 1}
        step={1}
        value={at}
        aria-label={words("Reading level")}
        aria-valuetext={words(LEVEL_NAMES[levels[at]!])}
        onChange={(e) => update((s) => ({ ...s, level: levels[Number(e.target.value)]! }))}
      />
      <div className="level-names" aria-hidden="true">
        {levels.map((name) => (
          <button key={name} type="button" tabIndex={-1} className={name === levels[at] ? "on" : ""} onClick={() => update((s) => ({ ...s, level: name as Level }))}>
            {words(LEVEL_NAMES[name])}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Four settings for the section in view, plus handing the choice back to Bridge. */
export function SupportPicker({ pack, section, onDone }: { pack: Pack; section: Section; onDone?: () => void }) {
  const progress = useProgress(pack.id);
  const words = useWords();
  const current = supportFor(pack, progress, section.id);
  const pinned = progress.pinned[section.id] !== undefined;
  const pick = (support: Support | null) => {
    updateChapter(pack.id, (p) => {
      const { [section.id]: _, ...rest } = p.pinned;
      return { ...p, pinned: support === null ? rest : { ...rest, [section.id]: support } };
    });
    onDone?.();
  };
  return (
    <div className="stack">
      <fieldset className="support-picker">
        <legend className="sr">{words("Telugu support")}</legend>
        {([3, 2, 1, 0] as const).filter((value) => value < 2 || !isLimited(pack)).map((value) => (
          <label key={value} className="support-option">
            <input type="radio" name={`support-${section.id}`} checked={current === value} onChange={() => pick(value)} />
            <span className="support-sample" data-support={value} aria-hidden="true">
              <i />
              <i />
            </span>
            {words(SUPPORT_NAMES[value])}
          </label>
        ))}
      </fieldset>
      {pinned && (
        <button type="button" className="button quiet" onClick={() => pick(null)}>
          {words("Let Bridge decide")}
        </button>
      )}
    </div>
  );
}

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const words = useWords();
  const { ui, textSize, contrast, spacing } = useStore((s) => s);
  const flip = (key: "contrast" | "spacing") => () => update((s) => ({ ...s, [key]: !s[key] }));
  return (
    <Sheet open={open} onClose={onClose} title={words("Settings")}>
      <div className="stack">
        <label className="stack" style={{ "--gap": "0" } as React.CSSProperties}>
          {words("Text size")}
          <input className="range" type="range" min={0.9} max={1.8} step={0.1} value={textSize} aria-valuetext={`${Math.round(textSize * 100)} percent`} onChange={(e) => update((s) => ({ ...s, textSize: Number(e.target.value) }))} />
        </label>
        <label className="switch">
          {words("High contrast")}
          <input type="checkbox" role="switch" checked={contrast} onChange={flip("contrast")} />
        </label>
        <label className="switch">
          {words("Wider spacing")}
          <input type="checkbox" role="switch" checked={spacing} onChange={flip("spacing")} />
        </label>
        <LanguagePick id="settings-language" />
        <label className="switch">
          <span>
            {words("Interface in Telugu")} {ui === "en" && <span lang="te">(తెలుగు)</span>}
          </span>
          <input type="checkbox" role="switch" checked={ui === "te"} onChange={() => update((s) => ({ ...s, ui: s.ui === "te" ? "en" : "te" }))} />
        </label>
      </div>
    </Sheet>
  );
}

export function ReaderBar({ pack, here, onAsk }: { pack: Pack; here: Section; onAsk: () => void }) {
  const [sheet, setSheet] = useState<"support" | "settings" | null>(null);
  const progress = useProgress(pack.id);
  const words = useWords();
  const support = supportFor(pack, progress, here.id);
  const spans = pack.sections.map((s) => ({ support: supportFor(pack, progress, s.id), done: Boolean(progress.outcomes[s.id]), here: s.id === here.id }));

  return (
    <>
      <header className="reader-bar">
        <Link href="/" className="icon-button" aria-label={words("Chapters")}>
          <Icon name="back" />
        </Link>
        <Link href="/" className="reader-name">
          <span lang="en">{pack.title.en}</span>
        </Link>
        <nav className="reader-map" aria-label={words("Sections")}>
          <Braid spans={spans} size={36} />
          <ol>
            {pack.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} aria-current={s.id === here.id ? "true" : undefined}>
                  <span className="sr">{s.title.en}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <button type="button" className="icon-button" onClick={() => setSheet("settings")} aria-label={words("Settings")}>
          <Icon name="text" />
        </button>
      </header>

      <section className="dock" aria-label={words("Reading tools")}>
        <LevelSlider pack={pack} />
        <button type="button" className="ask" onClick={onAsk}>
          <Icon name="mic" size={26} />
          <span>{words("Ask a doubt")}</span>
        </button>
        <button type="button" className="support-button" onClick={() => setSheet("support")} aria-haspopup="dialog">
          <span className="support-sample" data-support={support} aria-hidden="true">
            <i />
            <i />
          </span>
          <span className="support-label">
            <span className="sr">{words("Telugu support")}: </span>
            {words(SUPPORT_NAMES[support])}
          </span>
        </button>
      </section>

      <Sheet open={sheet === "support"} onClose={() => setSheet(null)} title={words("Telugu support")}>
        <div className="stack">
          <p className="soft" lang="en">
            For “{here.title.en}”
          </p>
          <SupportPicker pack={pack} section={here} />
        </div>
      </Sheet>
      <SettingsSheet open={sheet === "settings"} onClose={() => setSheet(null)} />
    </>
  );
}
