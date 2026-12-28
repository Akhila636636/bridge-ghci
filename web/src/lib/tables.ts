import type { FigureBlock } from "./pack";

/** The cells of a figure that is really a table, so it can be read one cell at a time. */
export function rowsOf(block: FigureBlock): string[][] {
  if (block.rows?.length) return block.rows;
  const data = block.data ?? [];
  if (!data.length) return [];
  return "low" in data[0]!
    ? [["Listener", "Lowest hertz", "Highest hertz"], ...data.map((r) => [String(r.en), String(r.low), String(r.high)])]
    : [["Material", "State", "Metres per second"], ...data.map((r) => [String(r.en), String(r.state), String(r.value)])];
}
