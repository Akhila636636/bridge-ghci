import { useCallback, useEffect, useRef, useState } from "react";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A clock that runs for a few seconds and then rests, so nothing on the page
 * moves for long unless the reader asks. `draw` gets the seconds since the start.
 */
export function useClock(seconds: number, draw: (time: number) => void, auto = false) {
  const [running, setRunning] = useState(false);
  const frame = useRef(0);
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setRunning(false);
  }, []);

  const start = useCallback(() => {
    cancelAnimationFrame(frame.current);
    if (still()) {
      latest.current(seconds);
      return;
    }
    setRunning(true);
    let begun: number | null = null;
    const tick = (now: number) => {
      begun ??= now;
      const time = (now - begun) / 1000;
      latest.current(Math.min(time, seconds));
      if (time < seconds) frame.current = requestAnimationFrame(tick);
      else setRunning(false);
    };
    frame.current = requestAnimationFrame(tick);
  }, [seconds]);

  /** Give the returned ref to the figure to start it the first time it is seen. */
  const seen = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = seen.current;
    if (!auto || !target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [auto, start]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return { running, start, stop, seen };
}
