import { useEffect, useState } from "react";
import { mark, words, type Mark } from "../../engine/reading";
import { canListen, useListener } from "../../lib/listen";
import { Mascot } from "../../ui/Mascot";
import type { Pack, Story } from "../../lib/pack";
import { hush, play, sayLine } from "./data";

/** Read along: hear a line, say it, and see which words were heard. */
export function StoryView({ pack, story, onDone, onBack }: { pack: Pack; story: Story; onDone: (missed: string[]) => void; onBack: () => void }) {
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<Mark[] | null>(null);
  const [missed, setMissed] = useState<string[]>([]);
  const [end, setEnd] = useState(false);
  const line = story.lines[at]!;
  const listener = useListener((text) => {
    const result = mark(line, text);
    setMarks(result);
    void play(result.every((m) => m !== "missed") ? "good" : "again");
  });
  useEffect(() => hush, []);

  const next = () => {
    const now = [...missed, ...words(line).filter((_, i) => marks?.[i] === "missed")];
    setMissed(now);
    setMarks(null);
    listener.cancel();
    if (at + 1 < story.lines.length) return setAt(at + 1);
    setEnd(true);
    void play("good");
    onDone(now);
  };

  if (end)
    return (
      <section className="kid-card" aria-label="Finished">
        <Mascot size={180} cheer label="Well done" />
        <p className="kid-stars" aria-label="One star">
          ⭐
        </p>
        <button type="button" className="kid-button main" aria-label="Back to the stories" onClick={onBack}>
          🏠
        </button>
      </section>
    );

  return (
    <section className="kid-card" aria-label={story.title}>
      <p className="kid-face" aria-hidden="true">
        {story.face}
      </p>
      <p className="kid-read" lang="te" aria-live="polite">
        {words(line).map((word, i) => (
          <span key={i} className={marks?.[i]}>
            {word}
            {marks?.[i] === "missed" && <span className="sr"> (missed)</span>}{" "}
          </span>
        ))}
      </p>
      <div className="kid-row">
        <button type="button" className="kid-button" aria-label="Hear it" onClick={() => sayLine(pack, story, at)}>
          🔊
        </button>
        {canListen() && (
          <button type="button" className={`kid-button main${listener.listening ? " live" : ""}`} aria-label="Read it aloud" onClick={() => (hush(), listener.listening ? listener.finish() : (setMarks(null), listener.start("te", "te-IN")))}>
            🎤
          </button>
        )}
        <button type="button" className="kid-button" aria-label="Next" onClick={next}>
          ➡️
        </button>
      </div>
      {listener.problem && (
        <p role="alert" className="kid-alert">
          🎤✖ <span className="sr">The microphone did not work. Listen and read, then tap next.</span>
        </p>
      )}
      <p className="kid-dots" role="img" aria-label={`Line ${at + 1} of ${story.lines.length}`}>
        {story.lines.map((_, i) => (
          <i key={i} className={i <= at ? "on" : ""} />
        ))}
      </p>
    </section>
  );
}
