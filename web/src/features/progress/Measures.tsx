import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { download } from "../../lib/epub";
import { update, useStore } from "../../lib/store";
import { TopBar } from "../../ui/TopBar";
import "../../styles/home.css";
import "../../styles/kids.css";

const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n") + "\r\n";

function Page({ title, children }: { title: string; children: React.ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Bridge`;
  }, [title]);
  return (
    <div>
      <TopBar>
        <Link href="/study">Reading test</Link>
      </TopBar>
      <main id="main" className="narrow add-main stack">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}

/** The same kinds of task on the original PDF and then in Access: find a place, then answer about a figure. */
const ROUNDS = [
  {
    name: "Original PDF",
    href: `${import.meta.env.BASE_URL}packs/sound/sound-chapter.pdf`,
    find: "Find the part about echoes and sonar.",
    questions: [
      { q: "In the sonar picture, how long does the sound take to go down and come back?", options: ["1.5 seconds", "0.5 seconds", "5 seconds"], answer: 0 },
      { q: "In the picture of the tuning fork, what are the crowded bands called?", options: ["Rarefactions", "Compressions", "Echoes"], answer: 1 },
    ],
  },
  {
    name: "Access",
    href: `${import.meta.env.BASE_URL}access/sound`,
    find: "Find the part about sounds we cannot hear.",
    questions: [
      { q: "In the speed figure, where does sound travel fastest?", options: ["Air", "Sea water", "Aluminium"], answer: 2 },
      { q: "In the hearing figure, sounds above 20 000 hertz are called", options: ["Ultrasound", "Infrasound", "Echo"], answer: 0 },
    ],
  },
];

interface AccessRow {
  tester: number;
  blindfolded: string;
  round: string;
  find_seconds: number;
  correct: number;
}
const KEY = "bridge.access-test";
const load = () => JSON.parse(localStorage.getItem(KEY) ?? "[]") as AccessRow[];

export function AccessTest() {
  const [rows, setRows] = useState(load);
  const [round, setRound] = useState(0);
  const [blind, setBlind] = useState("blind or low vision");
  const [found, setFound] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const from = useRef(0);
  const [running, setRunning] = useState(false);
  const task = ROUNDS[round]!;
  const tester = Math.floor(rows.length / ROUNDS.length) + 1;

  const save = () => {
    const row = { tester, blindfolded: blind, round: task.name, find_seconds: found!, correct: picked.filter((p, i) => p === task.questions[i]!.answer).length };
    const all = [...rows, row];
    localStorage.setItem(KEY, JSON.stringify(all));
    setRows(all);
    setRound((round + 1) % ROUNDS.length);
    setFound(null);
    setPicked([]);
    setRunning(false);
  };

  return (
    <Page title="Access test">
      <p>The helper reads the task aloud and runs the timer. The tester uses a screen reader (TalkBack or NVDA). Say openly if testers are blindfolded volunteers.</p>
      <label>
        Tester is{" "}
        <select className="field" value={blind} onChange={(e) => setBlind(e.target.value)}>
          <option>blind or low vision</option>
          <option>sighted and blindfolded</option>
        </select>
      </label>
      <h2>
        Tester {tester}, part {round + 1}: {task.name}
      </h2>
      <p>
        <a href={task.href} target="_blank" rel="noreferrer">
          Open the {task.name}
        </a>
      </p>
      <p>
        <b>{task.find}</b>
      </p>
      {found === null ? (
        <button type="button" className="button" onClick={() => (running ? setFound(Math.round((performance.now() - from.current) / 1000)) : ((from.current = performance.now()), setRunning(true)))}>
          {running ? "They found it" : "Start the timer"}
        </button>
      ) : (
        <>
          <p>Found in {found} seconds.</p>
          {task.questions.map((q, i) => (
            <fieldset key={q.q} className="stack">
              <legend>{q.q}</legend>
              {q.options.map((o, n) => (
                <label key={o} className="choice-chip">
                  <input type="radio" name={`q${i}`} checked={picked[i] === n} onChange={() => setPicked(Object.assign([...picked], { [i]: n }))} /> {o}
                </label>
              ))}
            </fieldset>
          ))}
          <button type="button" className="button" disabled={task.questions.some((_, i) => picked[i] === undefined)} onClick={save}>
            Save this part
          </button>
        </>
      )}
      {rows.length > 0 && (
        <button type="button" className="button quiet" onClick={() => download("access-test.csv", csv([["tester", "tester_is", "version", "seconds_to_find", "figure_questions_right"], ...rows.map((r) => [r.tester, r.blindfolded, r.round, r.find_seconds, r.correct])]), "text/csv")}>
          Save {rows.length} results as a spreadsheet file
        </button>
      )}
    </Page>
  );
}

/** Foundation's test is the placement itself: day 1 beside the latest day. */
export function Levels() {
  const children = useStore((s) => s.children).filter((c) => c.placements.length);
  const rows = children.map((c) => {
    const first = c.placements[0]!;
    const last = c.placements.at(-1)!;
    return [c.face, first.date, first.level, last.date, last.level, last.level - first.level];
  });
  const head = ["child", "first_day", "first_level", "latest_day", "latest_level", "change"];
  return (
    <Page title="Level change">
      {rows.length === 0 ? (
        <p>
          No child has been placed yet. <Link href="/foundation">Open Foundation</Link>.
        </p>
      ) : (
        <>
          <table className="plain-table">
            <thead>
              <tr>
                {["Child", "First day", "Level", "Latest day", "Level", "Change"].map((h, i) => (
                  <th key={i} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((v, n) => (
                    <td key={n}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="button" onClick={() => download("levels.csv", csv([head, ...rows]), "text/csv")}>
            Save as a spreadsheet file
          </button>
        </>
      )}
    </Page>
  );
}

export function SessionLog() {
  const log = useStore((s) => s.log);
  return (
    <Page title="Session log">
      <p>What was done on this device, newest first. It stays here unless you save it.</p>
      <div className="row">
        <button type="button" className="button" disabled={!log.length} onClick={() => download("session-log.csv", csv([["date", "time", "mode", "what", "detail"], ...log.map((e) => [e.date, e.time, e.mode, e.what, e.detail])]), "text/csv")}>
          Save as a spreadsheet file
        </button>
        <button type="button" className="link" onClick={() => update((s) => ({ ...s, log: [] }))}>
          Clear the log
        </button>
      </div>
      <table className="plain-table">
        <tbody>
          {log
            .slice(-60)
            .reverse()
            .map((e, i) => (
              <tr key={i}>
                <td>
                  {e.date} {e.time.slice(0, 5)}
                </td>
                <td>{e.mode}</td>
                <td>{e.what}</td>
                <td>{e.detail}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </Page>
  );
}
