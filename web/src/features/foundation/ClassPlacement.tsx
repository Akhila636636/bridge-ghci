import { useState } from "react";
import { Link } from "wouter";
import { download } from "../../lib/epub";
import { logIt } from "../../lib/store";
import { TopBar } from "../../ui/TopBar";
import { LEVELS } from "./data";
import { Placement } from "./Placement";
import "../../styles/kids.css";

const KEY = "bridge.class";
const load = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
};

/** Place a whole class, one roll number at a time, and see who needs what. */
export default function ClassPlacement() {
  const [done, setDone] = useState(load);
  const [size, setSize] = useState(() => Math.max(30, ...Object.keys(load()).map(Number)));
  const [seat, setSeat] = useState<number | null>(null);
  const save = (next: Record<string, number>) => {
    localStorage.setItem(KEY, JSON.stringify(next));
    setDone(next);
  };
  return (
    <div className="kids">
      <TopBar>
        <Link href="/foundation/grownups">Parents and teachers</Link>
      </TopBar>
      <main id="main" className="wide stack">
        <h1>Class placement</h1>
        {seat !== null ? (
          <>
            <h2>Roll number {seat}</h2>
            <Placement
              key={seat}
              onDone={(level) => {
                logIt("foundation", "class placement", `roll ${seat} level ${level}`);
                save({ ...done, [seat]: level });
                setSeat(null);
              }}
            />
          </>
        ) : (
          <>
            <p>Tap a roll number, then sit with that child for one minute.</p>
            <label>
              Children in the class{" "}
              <input className="field seat" type="number" min={1} max={80} value={size} onChange={(e) => setSize(Math.min(80, Math.max(1, Number(e.target.value) || 1)))} />
            </label>
            <ul className="roll">
              {Array.from({ length: size }, (_, i) => i + 1).map((n) => (
                <li key={n}>
                  <button type="button" data-level={done[n] ?? 0} onClick={() => setSeat(n)} aria-label={`Roll number ${n}, ${LEVELS[(done[n] ?? 0) - 1]?.name ?? "not placed"}`}>
                    <b>{n}</b>
                    <span aria-hidden="true">{LEVELS[(done[n] ?? 0) - 1]?.face ?? ""}</span>
                  </button>
                </li>
              ))}
            </ul>
            <ul className="row">
              {LEVELS.map((l) => (
                <li key={l.level} className="tag">
                  {l.face} {l.name}: {Object.values(done).filter((v) => v === l.level).length}
                </li>
              ))}
            </ul>
            <div className="row">
              <button type="button" className="button" disabled={!Object.keys(done).length} onClick={() => download("class-levels.csv", `roll,level\r\n${Object.entries(done).map(([r, l]) => `${r},${LEVELS[l - 1]!.name}`).join("\r\n")}\r\n`, "text/csv")}>
                Save as a spreadsheet file
              </button>
              <button type="button" className="link" onClick={() => save({})}>
                Start a new class
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
