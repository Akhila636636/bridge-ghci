import { useEffect, useRef } from "react";
import { PlayButton } from "./Figure";
import { useClock } from "./useClock";

const ROWS = 11;
/** The one particle that is coloured, to show that it never leaves its place. */
const MARKED = { share: 0.47, row: 5 };

/** The same small offset for a particle every time, between -0.5 and 0.5, so the air does not look like a grid. */
const scatter = (n: number) => (((Math.sin(n * 127.1) * 43758.5453) % 1) + 1) % 1 - 0.5;

export function Compression() {
  const canvas = useRef<HTMLCanvasElement>(null);

  const draw = (time: number) => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const ratio = Math.min(devicePixelRatio, 2);
    const { clientWidth: width, clientHeight: height } = el;
    if (el.width !== Math.round(width * ratio)) {
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
    }
    const style = getComputedStyle(el);
    const ink = style.color;
    const accent = style.getPropertyValue("--kumkum");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const shake = Math.sin(time * 5) * 4;
    ctx.fillStyle = ink;
    const middle = height / 2;
    ctx.beginPath();
    ctx.roundRect(14 + shake, middle - 62, 7, 96, 4);
    ctx.roundRect(34 + shake * 0.4 - shake, middle - 62, 7, 96, 4);
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.arc(27.5, middle + 30, 10, 0, Math.PI);
    ctx.moveTo(27.5, middle + 40);
    ctx.lineTo(27.5, middle + 66);
    ctx.stroke();

    const left = 62;
    const columns = Math.round((width - left - 8) / 9);
    const gap = (width - left - 8) / columns;
    const rise = (height - 24) / (ROWS - 1);
    for (let c = 0; c < columns; c++) {
      const home = left + c * gap;
      const x = home + Math.sin((c / columns) * Math.PI * 9 - time * 5) * gap * 2.5;
      for (let r = 0; r < ROWS; r++) {
        const marked = c === Math.round(columns * MARKED.share) && r === MARKED.row;
        ctx.fillStyle = marked ? accent : ink;
        ctx.beginPath();
        const drift = scatter(c * ROWS + r);
        ctx.arc(x + drift * gap * 1.6, 12 + r * rise + scatter(r * 90 + c + 7) * rise * 0.7, marked ? 6 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const { running, start, stop, seen } = useClock(9, draw, true);
  useEffect(() => {
    draw(0);
    const again = () => draw(0);
    addEventListener("resize", again);
    return () => removeEventListener("resize", again);
  }, []);

  return (
    <div ref={seen}>
      <canvas ref={canvas} className="figure-air" aria-hidden="true" />
      <div className="figure-tools">
        <PlayButton running={running} onStart={start} onStop={stop} label="Watch the air move" />
        <p className="soft small">Follow the red particle. It shakes, but it stays home.</p>
      </div>
    </div>
  );
}
