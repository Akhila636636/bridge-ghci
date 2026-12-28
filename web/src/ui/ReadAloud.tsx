import { second, SECOND_NAME } from "../lib/language";
import type { Lang } from "../lib/pack";
import { speak, stop, usePlaying, type Utterance } from "../lib/speech";
import { useWords } from "../lib/words";
import { Icon } from "./icons";

const NAME: Record<Lang, string> = { en: "English", te: "తెలుగు" };

/** Starts or stops reading one piece of text. `prefix` is the part of the key that this button owns. */
export function ReadAloud({ items, prefix, lang }: { items: () => Utterance[]; prefix: string; lang: Lang }) {
  const playing = usePlaying();
  const words = useWords();
  const on = playing.key?.startsWith(prefix) ?? false;
  return (
    <button type="button" className="icon-button read-aloud" aria-label={`${words(on ? "Stop" : "Read aloud")}, ${lang === "te" ? SECOND_NAME[second()] : NAME[lang]}`} onClick={() => (on ? stop() : void speak(items()))}>
      <Icon name={on ? "stop" : "sound"} size={22} />
    </button>
  );
}
