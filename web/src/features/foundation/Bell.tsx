/** A temple bell that shakes and pushes the air. Drawn for Bridge. */
export function Bell({ ringing }: { ringing: boolean }) {
  return (
    <svg viewBox="0 0 640 420" className={ringing ? "bell ringing" : "bell"} role="img" aria-label="A girl rings a big bell. Lines in the air spread from the bell to her ear.">
      <path d="M0 0h640v26H0z" className="b-kumkum" />
      <g className="b-waves" fill="none" strokeWidth="7" strokeLinecap="round">
        <path d="M352 132c26 34 26 92 0 126" />
        <path d="M388 108c42 52 42 122 0 174" />
        <path d="M426 84c58 68 58 154 0 222" />
      </g>
      <g className="b-swing">
        <path d="M212 26v52" className="b-line" strokeWidth="10" />
        <path d="M212 74c-22 0-30 16-30 34-6 76-34 116-66 148h192c-32-32-60-72-66-148 0-18-8-34-30-34Z" className="b-bell" />
        <path d="M108 256h208" className="b-line" strokeWidth="14" strokeLinecap="round" />
        <path d="M168 176h88" className="b-line" strokeWidth="6" />
        <circle cx="212" cy="284" r="18" className="b-kumkum" />
      </g>
      <g>
        <path d="M476 420c0-70 26-112 74-112s74 42 74 112Z" className="b-leaf" />
        <circle cx="550" cy="232" r="60" className="b-skin" />
        <path d="M486 236c-8-62 24-88 64-88s72 30 66 92c-12-26-30-44-54-50-20 22-46 34-76 46Z" className="b-hair" />
        <path d="M604 210c30 24 30 120 8 176-16-8-26-24-28-44Z" className="b-hair" />
        <circle cx="528" cy="238" r="5" className="b-hair" />
        <circle cx="566" cy="238" r="5" className="b-hair" />
        <path d="M534 262c8 8 20 8 28 0" className="b-line" fill="none" strokeWidth="4" strokeLinecap="round" />
        <circle cx="547" cy="214" r="4.5" className="b-kumkum" />
        <path d="M492 236c-12-6-20 6-14 18 4 8 12 10 18 6" className="b-ear" strokeWidth="4" />
      </g>
    </svg>
  );
}
