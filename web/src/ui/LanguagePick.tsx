import { LANGUAGES } from "../lib/language";
import { update, useStore } from "../lib/store";

/** Every language Bridge offers for the second column. Changing it applies to every page at once. */
export function LanguagePick({ id = "language-pick", compact = false }: { id?: string; compact?: boolean }) {
  const language = useStore((s) => s.profile.language);
  return (
    <label className={compact ? "lang-pick compact" : "lang-pick"} htmlFor={id}>
      <span className={compact ? "sr" : "lang-label"}>Language</span>
      <select
        id={id}
        value={language}
        onChange={(e) => update((s) => ({ ...s, profile: { ...s.profile, language: e.target.value } }))}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.native} · {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}
