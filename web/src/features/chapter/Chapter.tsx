import { useEffect } from "react";
import { Link } from "wouter";
import { isText } from "../../lib/pack";
import { Failed, Loading } from "../../ui/States";
import { TopBar } from "../../ui/TopBar";
import { useChapter } from "../reader/useChapter";
import { ModeDoors } from "./ModeDoors";
import "../../styles/home.css";

/** One uploaded chapter, what was found in it, and the three ways into it. */
export default function Chapter({ id }: { id: string }) {
  const loaded = useChapter(id);
  useEffect(() => {
    document.title = "Chapter · Bridge";
  }, []);
  if (loaded.state === "loading") return <Loading what="Opening the chapter" />;
  if (loaded.state === "failed") return <Failed message={loaded.message} />;
  const { pack } = loaded;
  const blocks = pack.sections.flatMap((s) => s.blocks);
  const found = [
    [pack.sections.length, "sections"],
    [blocks.filter(isText).length, "paragraphs"],
    [blocks.filter((b) => !isText(b)).length, "figures and tables"],
    [Object.keys(pack.glossary).length, "key terms"],
    [pack.stories?.length ?? 0, pack.stories?.every((s) => pack.review.approved.includes(s.id)) ? "checked stories" : "stories, not checked yet"],
  ] as const;
  return (
    <div className="home">
      <TopBar>
        <Link href={`/teacher/${pack.id}`}>Teacher review</Link>
      </TopBar>
      <main id="main" className="doors wide">
        <h1>
          <span lang="en">{pack.title.en}</span> {pack.title.te && <span lang="te">{pack.title.te}</span>}
        </h1>
        <p>One chapter, read once, shared by all three modes. A teacher’s correction reaches every one of them.</p>
        <dl className="graph">
          {found.map(([n, name]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
        <ModeDoors id={pack.id} />
      </main>
    </div>
  );
}
