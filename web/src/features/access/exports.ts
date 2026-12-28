import { download } from "../../lib/epub";
import { plain } from "../../lib/marks";
import { isText, type Pack } from "../../lib/pack";
import { zip } from "../../lib/zip";

const base = import.meta.env.BASE_URL;

/** The chapter's recordings, numbered in reading order, with a list saying what each one is. */
export async function mp3Pack(pack: Pack) {
  const order = pack.sections.flatMap((s) => [
    { id: s.id, label: s.title.en },
    ...s.blocks.map((b) => ({ id: b.id, label: isText(b) ? plain(b.original, pack.glossary).slice(0, 70) : `Figure: ${b.title.en}` })),
  ]);
  const files: { name: string; data: Uint8Array | string }[] = [];
  let list = "";
  for (const { id } of order) {
    const response = pack.origin === "sample" ? await fetch(`${base}packs/${pack.id}/en/${id}.mp3`).catch(() => null) : null;
    if (response?.ok) files.push({ name: `english/${id}.mp3`, data: new Uint8Array(await response.arrayBuffer()) });
  }
  for (const { id, label } of order) {
    const clip = pack.audio[id];
    const response = clip ? await fetch(base + clip).catch(() => null) : null;
    if (!response?.ok) continue;
    const name = `telugu/${String(order.findIndex((o) => o.id === id) + 1).padStart(3, "0")}-${id}.mp3`;
    files.push({ name, data: new Uint8Array(await response.arrayBuffer()) });
    list += `${name}  ${label}\n`;
  }
  download(`${pack.id}-mp3.zip`, zip([...files, { name: "contents.txt", data: list }]), "application/zip");
}

/** Braille files are made with liblouis when the chapter is built, so only prepared chapters have them. */
export const brailleFiles = (pack: Pack) =>
  pack.origin === "sample"
    ? [
        { name: "Braille, English (BRF)", href: `${base}packs/${pack.id}/${pack.id}.en.brf` },
        { name: "Braille, Telugu (BRF)", href: `${base}packs/${pack.id}/${pack.id}.te.brf` },
      ]
    : [];
