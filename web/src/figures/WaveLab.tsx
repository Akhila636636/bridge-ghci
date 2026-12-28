import { useEffect, useId, useRef, useState } from "react";
import { stop as stopSpeaking } from "../lib/speech";

const WIDTH = 640;
const HEIGHT = 200;

/** Two sliders, one wave, and a button to hear it. Works with the ear alone. */
export function WaveLab() {
  const id = useId();
  const [frequency, setFrequency] = useState(300);
  const [amplitude, setAmplitude] = useState(50);
  const [on, setOn] = useState(false);
  const sound = useRef<{ context: AudioContext; tone: OscillatorNode; volume: GainNode } | null>(null);

  const silence = () => {
    const live = sound.current;
    sound.current = null;
    setOn(false);
    if (!live) return;
    live.volume.gain.setTargetAtTime(0, live.context.currentTime, 0.02);
    setTimeout(() => void live.context.close(), 120);
  };

  const play = () => {
    if (sound.current) return silence();
    stopSpeaking();
    const context = new AudioContext();
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = frequency;
    volume.gain.value = 0;
    volume.gain.setTargetAtTime(loudness(amplitude), context.currentTime, 0.02);
    tone.connect(volume).connect(context.destination);
    tone.start();
    sound.current = { context, tone, volume };
    setOn(true);
  };

  useEffect(() => {
    const live = sound.current;
    if (!live) return;
    live.tone.frequency.setTargetAtTime(frequency, live.context.currentTime, 0.02);
    live.volume.gain.setTargetAtTime(loudness(amplitude), live.context.currentTime, 0.02);
  }, [frequency, amplitude]);

  useEffect(() => {
    const hide = () => document.hidden && silence();
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      silence();
    };
  }, []);

  const turns = frequency / 80;
  const swing = (amplitude / 100) * (HEIGHT / 2 - 12);
  const points = Array.from({ length: 321 }, (_, i) => `${(i * WIDTH) / 320},${(HEIGHT / 2 - Math.sin((i / 320) * Math.PI * 2 * turns) * swing).toFixed(1)}`);

  return (
    <div className="wavelab">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" preserveAspectRatio="none">
        <path d={`M0 ${HEIGHT / 2}H${WIDTH}`} className="rest" />
        <polyline points={points.join(" ")} className="wave" />
      </svg>
      <div className="wavelab-tools">
        <div>
          <label htmlFor={`${id}-f`}>
            Frequency <output>{frequency} Hz</output>
          </label>
          <input id={`${id}-f`} className="range" type="range" min={200} max={800} step={20} value={frequency} aria-valuetext={`${frequency} hertz`} onChange={(e) => setFrequency(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor={`${id}-a`}>
            Amplitude <output>{amplitude < 35 ? "small" : amplitude < 70 ? "medium" : "large"}</output>
          </label>
          <input id={`${id}-a`} className="range" type="range" min={10} max={100} step={5} value={amplitude} aria-valuetext={`${amplitude} percent`} onChange={(e) => setAmplitude(Number(e.target.value))} />
        </div>
        <button type="button" className="button" onClick={play} aria-pressed={on}>
          {on ? "Stop the sound" : "Hear it"}
        </button>
      </div>
    </div>
  );
}

/** Kept low on purpose: many students will be wearing earphones. */
const loudness = (amplitude: number) => 0.005 + (amplitude / 100) ** 2 * 0.16;
