/** Chilaka, a parrot drawn for Bridge. Parrots learn by saying it again, and so do we. */
export function Mascot({ size = 120, cheer = false, label }: { size?: number; cheer?: boolean; label?: string }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={cheer ? "mascot cheer" : "mascot"} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d="M38 88 16 114l28-12Z" fill="#14532d" />
      <ellipse cx="60" cy="68" rx="32" ry="38" fill="#2f9e57" />
      <ellipse cx="68" cy="78" rx="19" ry="24" fill="#a8dd6f" />
      <path d="M32 58c-8 18 0 34 18 38-6-14-6-28 0-40Z" fill="#1c6838" />
      <circle cx="66" cy="40" r="25" fill="#2f9e57" />
      <path d="M50 17c4-12 16-14 20-4-8-2-14 0-20 4Z" fill="#1c6838" />
      <circle cx="72" cy="36" r="8" fill="#fff" />
      <circle cx="74" cy="37" r="4" fill="#1b1411" />
      <path d="M84 38c14 0 18 12 6 22-2-8-6-10-12-10Z" fill="#e4572e" />
      <path d="M46 60c12 8 28 8 40-2" stroke="#a3122e" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M52 104v8m18-8v8" stroke="#d99e00" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
