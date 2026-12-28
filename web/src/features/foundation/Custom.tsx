import { useEffect, useState } from "react";
import { Link } from "wouter";
import { api } from "../../lib/api";
import { isText, type Level, type Pack } from "../../lib/pack";
import { update, useStore, type SavedMode } from "../../lib/store";
import { download } from "../../lib/epub";
import { TermProvider } from "../../ui/Marked";
import { Failed, Loading } from "../../ui/States";
import { TopBar } from "../../ui/TopBar";
import { Paragraph } from "../reader/Paragraph";
import "../../styles/reader.css";
import "../../styles/home.css";
import "../../styles/add.css";
import "../../styles/foundation.css";

const LEVELS: [Level, string][] = [
  ["simple", "Simple"],
  ["standard", "Standard"],
  ["original", "As in the book"],
];

/**
 * Make a reading mode: the reading level, letter size and line spacing. It is saved on this device and
 * applied to the reader with one press. Sending a mode to a class needs a server, which is not built yet.
 */
export default function Custom() {
  const [pack, setPack] = useState<Pack | "failed" | null>(null);
  const modes = useStore((s) => s.modes);
  const [level, setLevel] = useState<Level>("simple");
  const [size, setSize] = useState(1.2);
  const [spacing, setSpacing] = useState(true);
  const [name, setName] = useState("Evening class");
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Your own mode · Bridge";
    api.chapter("sound").then(setPack, () => setPack("failed"));
  }, []);
  if (pack === null) return <Loading what="Opening the preview" />;
  if (pack === "failed") return <Failed message="The preview did not load." />;

  const text = pack.sections[0]!.blocks.filter(isText).slice(1, 3);
  const trimmed = name.trim() || "My mode";

  const save = () => {
    const mode: SavedMode = { id: `m${Date.now().toString(36)}`, name: trimmed, level, textSize: size, spacing };
    update((s) => ({ ...s, modes: [...s.modes, mode] }));
    setSaved(`Saved “${trimmed}” on this device.`);
  };
  const use = (mode: SavedMode) => {
    update((s) => ({ ...s, level: mode.level, textSize: mode.textSize, spacing: mode.spacing }));
    setSaved(`“${mode.name}” is now the reader's setting. Open a chapter to see it.`);
  };
  const remove = (mode: SavedMode) => update((s) => ({ ...s, modes: s.modes.filter((m) => m.id !== mode.id) }));
  const send = (mode: SavedMode) => {
    const file = JSON.stringify({ kind: "bridge-mode", version: 1, mode: { name: mode.name, level: mode.level, textSize: mode.textSize, spacing: mode.spacing } }, null, 2);
    download(`${mode.name.replace(/[^\w-]+/g, "-") || "mode"}.bridge-mode.json`, file, "application/json");
  };
  const receive = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as { kind?: unknown; version?: unknown; mode?: Partial<SavedMode> };
      const m = data.mode;
      const levels = ["simple", "standard", "original"];
      if (data.kind !== "bridge-mode" || data.version !== 1 || !m || typeof m.name !== "string" || !levels.includes(m.level as string) || typeof m.textSize !== "number" || m.textSize < 1 || m.textSize > 1.7 || typeof m.spacing !== "boolean")
        throw new Error("not a mode");
      const mode: SavedMode = { id: `m${Date.now().toString(36)}`, name: m.name.slice(0, 60), level: m.level as Level, textSize: m.textSize, spacing: m.spacing };
      update((s) => ({ ...s, modes: [...s.modes, mode] }));
      setSaved(`Added “${mode.name}” from the file.`);
    } catch {
      setSaved("That file is not a Bridge mode. Ask for a file saved with “Send this mode”.");
    }
  };

  return (
    <div className="custom">
      <TopBar>
        <Link href="/modes">All modes</Link>
      </TopBar>
      <main id="main" className="custom-main">
        <form className="custom-form" onSubmit={(e) => e.preventDefault()}>
          <h1>Your own mode</h1>
          <p>Choose the settings, look at the preview, then save it. Saved modes stay on this device.</p>
          <div>
            <label htmlFor="mode-name">Name this mode</label>
            <input id="mode-name" className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <fieldset className="choice">
            <legend>English reading level</legend>
            {LEVELS.map(([v, label]) => (
              <label key={v}>
                <input type="radio" name="level" checked={v === level} onChange={() => setLevel(v)} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <label>
            Letter size
            <input className="range" type="range" min={1} max={1.7} step={0.1} value={size} aria-valuetext={`${Math.round(size * 100)} percent`} onChange={(e) => setSize(Number(e.target.value))} />
          </label>
          <label className="switch">
            Extra space between lines
            <input type="checkbox" role="switch" checked={spacing} onChange={() => setSpacing(!spacing)} />
          </label>
          <div className="row">
            <button type="button" className="button" onClick={save}>
              Save this mode
            </button>
          </div>
          <label className="button quiet" htmlFor="mode-file">
            Add a mode from a file
          </label>
          <input id="mode-file" type="file" accept=".json,application/json" className="sr" onChange={(e) => e.target.files?.[0] && void receive(e.target.files[0])} />
          {saved && <p role="status">{saved}</p>}
          {modes.length > 0 && (
            <section aria-labelledby="saved-modes">
              <h2 id="saved-modes">Saved on this device</h2>
              <ul className="custom-saved">
                {modes.map((mode) => (
                  <li key={mode.id}>
                    <span>{mode.name}</span>
                    <button type="button" className="button quiet" onClick={() => use(mode)}>
                      Use in the reader
                    </button>
                    <button type="button" className="button quiet" onClick={() => send(mode)}>
                      Send this mode (file)
                    </button>
                    <button type="button" className="button quiet" onClick={() => remove(mode)}>
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </form>
        <section className="custom-preview" aria-label="Preview" style={{ "--size": size } as React.CSSProperties} data-spacing={spacing ? "wide" : "normal"}>
          <h2>{trimmed}</h2>
          <TermProvider value={{ glossary: pack.glossary, open: () => undefined }}>
            <div className="banks" data-support={2}>
              {text.map((b) => (
                <Paragraph key={b.id} pack={pack} block={b} level={level} support={2} found={false} />
              ))}
            </div>
          </TermProvider>
        </section>
      </main>
    </div>
  );
}
