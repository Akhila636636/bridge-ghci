import { plain } from "./marks";
import { isText, type Pack } from "./pack";
import { rowsOf } from "./tables";
import { zip } from "./zip";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const page = (title: string, body: string) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" lang="en" xml:lang="en"><head><meta charset="utf-8"/><title>${esc(title)}</title></head><body>${body}</body></html>`;

/**
 * The chapter as a DAISY 3 text-only book: a navigation file (ncc.html), one content file per section,
 * and a package file (book.opf). Headings, page numbers, figure descriptions and worked examples are kept.
 * It is not yet checked with a DAISY validator or a blind reader.
 */
export function daisy(pack: Pack): Uint8Array<ArrayBuffer> {
  const sections = pack.sections.map((s, i) => {
    const body = s.blocks.map((b) => {
      if (isText(b)) return `<p id="${b.id}"><span class="pagenum" id="${b.id}-page">Page ${b.page}.</span> ${esc(plain(b.original, pack.glossary))}</p>`;
      const rows = rowsOf(b);
      const table = rows.length ? `<table><caption>${esc(b.title.en)}</caption>${rows.map((r, n) => `<tr>${r.map((c) => (n ? `<td>${esc(c)}</td>` : `<th scope="col">${esc(c)}</th>`)).join("")}</tr>`).join("")}</table>` : "";
      return `<div id="${b.id}"><h3>Figure: ${esc(b.title.en)}</h3><p>${esc(b.brief?.en ?? "")}</p><p>${esc(b.description.en || b.caption.en)}</p>${table}</div>`;
    });
    const examples = (s.examples ?? []).map(
      (ex) => `<div id="${ex.id}"><h3>Worked example</h3><p>${esc(ex.problem.en)}</p><ol>${ex.steps.map((st) => `<li>${esc(st.en)}</li>`).join("")}</ol><p>Answer: ${esc(ex.answer)}</p></div>`,
    );
    return { file: `s${i + 1}.html`, title: s.title.en, body: page(s.title.en, `<h1 id="h${i + 1}">${esc(s.title.en)}</h1>${body.join("")}${examples.join("")}`) };
  });
  const ncc = page(
    pack.title.en,
    `<meta name="dtb:uid" content="urn:bridge:${esc(pack.id)}"/><h1>${esc(pack.title.en)}</h1><ol>${sections.map((s, i) => `<li><a href="${s.file}#h${i + 1}">${esc(s.title)}</a></li>`).join("")}</ol>`,
  );
  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:bridge:${esc(pack.id)}</dc:identifier><dc:title>${esc(pack.title.en)}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata>
<manifest><item id="ncc" href="ncc.html" media-type="application/xhtml+xml"/>${sections.map((s, i) => `<item id="s${i}" href="${s.file}" media-type="application/xhtml+xml"/>`).join("")}</manifest>
<spine>${sections.map((_, i) => `<itemref idref="s${i}"/>`).join("")}</spine></package>`;
  return zip([
    { name: "ncc.html", data: ncc },
    { name: "book.opf", data: opf },
    ...sections.map((s) => ({ name: s.file, data: s.body })),
  ]);
}
