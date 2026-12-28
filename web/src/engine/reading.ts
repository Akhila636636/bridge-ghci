/** Read-along marking: which of the words on the page did the microphone hear? */
export type Mark = "read" | "nearly" | "missed";

export const words = (text: string) => text.split(/\s+/).filter(Boolean);
const bare = (word: string) => word.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

function distance(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  let row = y.map((_, i) => i + 1);
  for (let i = 0; i < x.length; i++) {
    let corner = i;
    let left = i + 1;
    row = row.map((up, j) => {
      left = Math.min(up + 1, left + 1, corner + (x[i] === y[j] ? 0 : 1));
      corner = up;
      return left;
    });
  }
  return row.at(-1) ?? x.length;
}

const score = (want: string, got: string): number => {
  if (want === got) return 2;
  const close = 1 - distance(want, got) / Math.max([...want].length, [...got].length);
  return close >= 0.5 ? 1 : 0;
};

/** Line the heard words up with the page in order, so one skipped word does not spoil the rest. */
export function mark(page: string, heard: string): Mark[] {
  const want = words(page).map(bare);
  const got = words(heard).map(bare);
  const best = Array.from({ length: want.length + 1 }, () => new Array<number>(got.length + 1).fill(0));
  for (let i = want.length - 1; i >= 0; i--)
    for (let j = got.length - 1; j >= 0; j--) {
      const s = score(want[i]!, got[j]!);
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, s ? s + best[i + 1]![j + 1]! : 0);
    }
  const out: Mark[] = want.map(() => "missed");
  for (let i = 0, j = 0; i < want.length && j < got.length; ) {
    const s = score(want[i]!, got[j]!);
    if (s && best[i]![j] === s + best[i + 1]![j + 1]!) {
      out[i] = s === 2 ? "read" : "nearly";
      i++;
      j++;
    } else if (best[i]![j] === best[i + 1]![j]!) i++;
    else j++;
  }
  return out;
}

export const share = (marks: Mark[]) => (marks.length ? marks.filter((m) => m !== "missed").length / marks.length : 0);
