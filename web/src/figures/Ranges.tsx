import { second } from "../lib/language";
const LOW = 1;
const HIGH = 200_000;
const at = (hz: number) => (Math.log10(Math.max(hz, LOW)) / Math.log10(HIGH / LOW)) * 100;
const spaced = (n: number) => n.toLocaleString("en-US").replace(/,/g, "\u202f");

/** Hearing ranges on a scale where each step is ten times the one before. */
export function Ranges({ data }: { data: Record<string, string | number>[] }) {
  return (
    <div className="ranges" style={{ "--edge": `${at(20_000)}%` } as React.CSSProperties}>
      <ul>
        {data.map((row) => (
          <li key={String(row.en)}>
            <span className="range-name">
              <span lang="en">{row.en}</span> <span lang={second()}>{row.te}</span>
            </span>
            <span className="range-track" aria-hidden="true">
              <i style={{ left: `${at(Number(row.low))}%`, right: `${100 - at(Number(row.high))}%` }} />
            </span>
            <span className="range-value">
              {spaced(Number(row.low))} to {spaced(Number(row.high))} Hz
            </span>
          </li>
        ))}
      </ul>
      <p className="ranges-edge" aria-hidden="true">
        <span>20&#8239;000 Hz, then ultrasound</span>
      </p>
    </div>
  );
}
