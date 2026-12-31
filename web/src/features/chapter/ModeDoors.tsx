import { useStore } from "../../lib/store";
import { Link } from "wouter";
import { MODES } from "./modes";

/** Three big doors onto one chapter. Bridge comes first and is the largest: it is the main mode. */
export function ModeDoors({ id }: { id: string }) {
  const telugu = useStore((state) => state.profile.language === "te");
  return (
    <ul>
      {MODES.map((mode) => (
        <li key={mode.key}>
          <Link href={mode.path(id)} className={`door ${mode.key}`}>
            <span className="door-face" aria-hidden="true">
              {mode.face}
            </span>
            <b>
              {mode.name} {telugu && <span lang="te">{mode.te}</span>}
            </b>
            <span>{mode.who}</span>
            <span className="door-barrier">{mode.barrier}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
