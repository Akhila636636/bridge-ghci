import { useState } from "react";
import { PlayButton } from "./Figure";
import { useClock } from "./useClock";

const TOP = 92;
const BED = 268;
/** The chapter's example: 1.5 seconds there and back. Shown at one third of the real speed. */
const TRIP = 1.5;
const SLOW = 3;

export function Sonar() {
  const [time, setTime] = useState(TRIP);
  const { running, start, stop, seen } = useClock(TRIP * SLOW, (t) => setTime(t / SLOW), true);
  const down = time <= TRIP / 2;
  const share = down ? time / (TRIP / 2) : (time - TRIP / 2) / (TRIP / 2);
  const y = down ? TOP + share * (BED - TOP) : BED - share * (BED - TOP);
  const waves = [0, 1, 2].map((i) => y + (down ? -1 : 1) * i * 13).filter((v) => v >= TOP && v <= BED);

  return (
    <div ref={seen}>
      <svg viewBox="0 0 640 310" className="sonar" aria-hidden="true">
        <rect x="0" y="78" width="640" height="232" className="sea" />
        <path d="M0 276C70 262 130 288 210 274S360 262 430 276 570 284 640 268V310H0Z" className="bed" />
        <path d="M246 58H394L372 92H268Z" className="ship" />
        <path d="M282 58V34H344V58M300 34V16H314V34" className="ship" />
        {time > 0 && time < TRIP && waves.map((v, i) => {
          const half = 14 + ((v - TOP) / (BED - TOP)) * 34 - i * 3;
          const bend = down ? 9 : -9;
          return <path key={i} className={down ? "ping" : "ping back"} d={`M${320 - half} ${v}Q320 ${v + bend * 2} ${320 + half} ${v}`} />;
        })}
        <g className="measure">
          <path d={`M470 ${TOP}V${BED}M462 ${TOP}H478M462 ${BED}H478`} />
          <text x="488" y="186">1 087.5 m</text>
        </g>
        <g className={`trip${down || time === TRIP ? " on" : ""}`}>
          <text x="152" y="176" textAnchor="end">down</text>
          <text x="152" y="202" textAnchor="end">0.75 s</text>
          <path d="M176 156V210M168 200L176 211L184 200" />
        </g>
        <g className={`trip${!down || time === TRIP ? " on" : ""}`}>
          <path d="M208 212V158M200 168L208 157L216 168" />
          <text x="230" y="176">up</text>
          <text x="230" y="202">0.75 s</text>
        </g>
      </svg>
      <div className="figure-tools">
        <PlayButton running={running} onStart={start} onStop={stop} label="Send a sound" />
        <p className="figure-clock">
          {time.toFixed(2)} s <span className="soft small">shown slower than real life</span>
        </p>
      </div>
    </div>
  );
}
