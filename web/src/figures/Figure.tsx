import type { FigureBlock } from "../lib/pack";
import { Compression } from "./Compression";
import { Race } from "./Race";
import { Ranges } from "./Ranges";
import { Sonar } from "./Sonar";
import { WaveLab } from "./WaveLab";

/** Drawn figures by name. A chapter that was uploaded uses the picture cut from its page. */
export function Figure({ block }: { block: FigureBlock }) {
  switch (block.figure) {
    case "compression":
      return <Compression />;
    case "race":
      return <Race data={block.data ?? []} />;
    case "sonar":
      return <Sonar />;
    case "wavelab":
      return <WaveLab />;
    case "ranges":
      return <Ranges data={block.data ?? []} />;
    default:
      return block.image ? <img className="figure-image" src={block.image} alt={block.description.en || block.caption.en || block.title.en} loading="lazy" /> : null;
  }
}

export function PlayButton({ running, onStart, onStop, label }: { running: boolean; onStart: () => void; onStop: () => void; label: string }) {
  return (
    <button type="button" className="button quiet play" onClick={running ? onStop : onStart}>
      {running ? "Stop" : label}
    </button>
  );
}
