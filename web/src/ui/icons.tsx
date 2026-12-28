/** Icons drawn for Bridge on one 24 by 24 grid with a 2 px line. */
const PATHS = {
  mic: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7",
  sound: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11",
  stop: "M7 7h10v10H7z",
  pause: "M8.5 6v12M15.5 6v12",
  play: "M8 5.5v13l10.5-6.5z",
  back: "M14.5 5.5 8 12l6.5 6.5",
  next: "M9.5 5.5 16 12l-6.5 6.5",
  close: "M6 6l12 12M18 6 6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  text: "M3.5 18 8.5 6l5 12M5.2 14h6.6M15.5 18v-7.5M15.5 14.5a3 3 0 1 1 5 0 3 3 0 0 1-5 0M20.5 10.5V18",
  page: "M6 3.5h8l4 4v13H6zM14 3.5v4h4",
  upload: "M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19.5h14",
  bin: "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13",
  down: "M6 9.5l6 6 6-6",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
