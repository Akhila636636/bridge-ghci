import { second } from "../lib/language";
import { useState } from "react";
import { PlayButton } from "./Figure";
import { useClock } from "./useClock";

const spaced = (n: number) => n.toLocaleString("en-US").replace(/,/g, "\u202f");

export function Race({ data }: { data: Record<string, string | number>[] }) {
  const [time, setTime] = useState(1);
  const { running, start, stop, seen } = useClock(2, (t) => setTime(t / 2), true);
  const most = Math.max(...data.map((d) => Number(d.value)));
  return (
    <div ref={seen}>
      <ul className="race">
        {data.map((row) => (
          <li key={String(row.en)}>
            <span className="race-name">
              <span lang="en">{row.en}</span> <span lang={second()}>{row.te}</span>
            </span>
            <span className="race-track" aria-hidden="true">
              <i data-state={row.state} style={{ transform: `scaleX(${(Number(row.value) / most) * time})` }} />
            </span>
            <span className="race-value">{spaced(Math.round(Number(row.value) * time))} m</span>
          </li>
        ))}
      </ul>
      <div className="figure-tools">
        <PlayButton running={running} onStart={start} onStop={stop} label="Run one second" />
      </div>
    </div>
  );
}
