import { Link } from "wouter";
import { download } from "../../lib/epub";
import { update, useStore, type Child } from "../../lib/store";
import { TopBar } from "../../ui/TopBar";
import { clipUrl, LEVELS, play, week, weekClips } from "./data";
import "../../styles/kids.css";

/** The week as one Telugu voice message that can be sent on. The clips are joined end to end. */
async function send(child: Child) {
  const parts = await Promise.all(weekClips(child).map(async (name) => (await fetch(clipUrl(name))).arrayBuffer()));
  const file = new File(parts, "this-week.mp3", { type: "audio/mpeg" });
  if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => undefined);
  else download(file.name, file, file.type);
}

const name = (level: number) => LEVELS[level - 1]?.name ?? "Not placed yet";

export default function Grownups() {
  const children = useStore((s) => s.children);
  return (
    <div className="kids">
      <TopBar>
        <Link href="/foundation">Back to the children</Link>
        <Link href="/foundation/class">Place a class</Link>
      </TopBar>
      <main id="main" className="narrow add-main stack">
        <h1>For parents and teachers</h1>
        {children.length === 0 && <p>Add a child on the first screen.</p>}
        {children.map((child) => {
          const w = week(child);
          const first = child.placements[0];
          return (
            <section key={child.id} className="kid-report" aria-label={`Child ${child.face}`}>
              <h2>
                {child.face} {name(child.level)} ⭐ {child.stars}
              </h2>
              <p>
                This week: {w.days} {w.days === 1 ? "day" : "days"}, {w.minutes} {w.minutes === 1 ? "minute" : "minutes"}. Stories read: {w.stories}.
              </p>
              <p>{first ? `Level on ${first.date}: ${name(first.level)}. Now: ${name(child.level)}.` : "No placement yet."}</p>
              {child.missed.length > 0 && (
                <p>
                  Words to practise: <span lang="te">{child.missed.slice(-8).join(", ")}</span>
                </p>
              )}
              <div className="row">
                <button type="button" className="button quiet" onClick={() => void play(...weekClips(child))}>
                  Hear the message
                </button>
                <button type="button" className="button" onClick={() => void send(child)}>
                  Send it in Telugu
                </button>
                <button type="button" className="link" onClick={() => update((s) => ({ ...s, children: s.children.filter((c) => c.id !== child.id) }))}>
                  Remove
                </button>
              </div>
            </section>
          );
        })}
        <p className="soft small">Only a picture stands for each child. No names, no recordings, and nothing leaves this phone unless you send it.</p>
      </main>
    </div>
  );
}
