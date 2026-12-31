import { update, useStore, type Profile } from "../../lib/store";
import type { Level } from "../../lib/pack";
import { LanguagePick } from "../../ui/LanguagePick";
import { Sheet } from "../../ui/Sheet";

const set = (change: Partial<Profile>) => update((s) => ({ ...s, profile: { ...s.profile, ...change } }));

/** Four questions, all answerable by tapping. Everything stays on this device. */
export function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profile = useStore((s) => s.profile);
  const level = useStore((s) => s.level);
  return (
    <Sheet open={open} onClose={onClose} title="About me">
      <div className="stack profile">
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <LanguagePick id="profile-language" />
          <p className="soft small">Pick any of the 22 languages. The sample chapter is ready in Telugu and Hindi. Other languages show the English until their translation is ready.</p>
        </div>
        <Pick legend="English I like" value={level} options={[["simple", "🐣 Simple"], ["standard", "🐥 Standard"], ["original", "🦅 As in the book"]]} onPick={(l: Level) => update((s) => ({ ...s, level: l }))} />
        <Pick legend="I learn best by" value={profile.intake} options={[["read", "👀 Reading"], ["listen", "👂 Listening"], ["both", "👀👂 Both"]]} onPick={(intake) => set({ intake })} />
        <Pick legend="My internet" value={profile.saveData ? "low" : "ok"} options={[["ok", "📶 Fine"], ["low", "🐢 Little data"]]} onPick={(v) => set({ saveData: v === "low" })} />
        <button type="button" className="button" onClick={onClose}>
          Done
        </button>
      </div>
    </Sheet>
  );
}

function Pick<T extends string>({ legend, value, options, onPick }: { legend: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend>
        <b>{legend}</b>
      </legend>
      <div className="row">
        {options.map(([v, label]) => (
          <label key={v} className="choice-chip">
            <input type="radio" name={legend} checked={v === value} onChange={() => onPick(v)} /> {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
