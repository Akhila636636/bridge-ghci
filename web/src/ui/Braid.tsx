import type { Support } from "../lib/pack";

/**
 * Bridge's mark. Two lines weave around a row of dots, the way a muggu is drawn
 * on a doorstep. One line is English and never stops. The other is Telugu, and
 * it thins out as the reader needs it less.
 */
interface Props {
  /** One entry per dot. */
  spans: { support: Support; done?: boolean; here?: boolean }[];
  size?: number;
  className?: string;
}

const WIDTH: Record<Support, number> = { 3: 5, 2: 3.4, 1: 1.8, 0: 0 };

export function Braid({ spans, size = 44, className }: Props) {
  const height = size;
  const middle = height / 2;
  const swing = height * 0.32;
  const arc = (index: number, side: 1 | -1) => {
    const x = index * size;
    const peak = middle + side * swing * 1.33;
    return `M${x} ${middle}C${x + size * 0.3} ${peak} ${x + size * 0.7} ${peak} ${x + size} ${middle}`;
  };
  return (
    <svg className={className} viewBox={`-3 0 ${spans.length * size + 6} ${height}`} height={height} aria-hidden="true" focusable="false">
      {spans.map((span, i) => {
        const up = i % 2 === 0 ? -1 : 1;
        return (
          <g key={i} fill="none" strokeLinecap="round">
            {span.support > 0 && <path className="braid-telugu" d={arc(i, up === 1 ? -1 : 1)} strokeWidth={WIDTH[span.support]} />}
            <path className="braid-english" d={arc(i, up as 1 | -1)} strokeWidth={5} />
            <circle className={span.done ? "braid-dot done" : "braid-dot"} cx={i * size + size / 2} cy={middle} r={span.here ? size * 0.13 : size * 0.085} />
          </g>
        );
      })}
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <Braid size={22} spans={[{ support: 3 }, { support: 2 }, { support: 1 }]} />
      <span className="logo-name">Bridge</span>
    </span>
  );
}
