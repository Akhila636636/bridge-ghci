import { speakFormula } from "../engine/mathspeak";
import { plain } from "./marks";
import { isText, type Pack } from "./pack";
import { rowsOf } from "./tables";
import { zip } from "./zip";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const page = (title: string, body: string) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>${esc(title)}</title></head><body>${body}</body></html>`;

/** The chapter as an EPUB 3 book: real headings, page numbers, figures in words and true tables. */
export function epub(pack: Pack): Uint8Array<ArrayBuffer> {
  const sections = pack.sections.map((s, i) => {
    const blocks = s.blocks.map((b) => {
      const mark = `<span epub:type="pagebreak" role="doc-pagebreak" id="${b.id}-page" aria-label="${b.page}"></span>`;
      if (isText(b)) {
        const formula = b.equation ? `<p><span aria-hidden="true">${esc(b.equation.text)}</span> (${esc(b.equation.spoken.en || speakFormula(b.equation.text))})</p>` : "";
        return `<p id="${b.id}">${mark}${esc(plain(b.original, pack.glossary))}</p>${formula}`;
      }
      const rows = rowsOf(b);
      const table = rows.length ? `<table><caption>${esc(b.title.en)}</caption>${rows.map((r, n) => `<tr>${r.map((c) => (n ? `<td>${esc(c)}</td>` : `<th scope="col">${esc(c)}</th>`)).join("")}</tr>`).join("")}</table>` : "";
      return `<aside id="${b.id}">${mark}<h2>Figure: ${esc(b.title.en)}</h2><p>${esc(b.brief?.en ?? "")}</p><p>${esc(b.description.en || b.caption.en)}</p>${table}</aside>`;
    });
    return { file: `s${i + 1}.xhtml`, title: s.title.en, body: page(s.title.en, `<section><h1>${esc(s.title.en)}</h1>${blocks.join("")}</section>`) };
  });
  const nav = page("Contents", `<nav epub:type="toc" role="doc-toc"><h1>Contents</h1><ol>${sections.map((s) => `<li><a href="${s.file}">${esc(s.title)}</a></li>`).join("")}</ol></nav>`);
  const features = ["tableOfContents", "structuralNavigation", "alternativeText", "readingOrder", "printPageNumbers"];
  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:bridge:${esc(pack.id)}</dc:identifier><dc:title>${esc(pack.title.en)}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta><meta property="schema:accessMode">textual</meta><meta property="schema:accessModeSufficient">textual</meta>${features.map((f) => `<meta property="schema:accessibilityFeature">${f}</meta>`).join("")}<meta property="schema:accessibilityHazard">none</meta><meta property="schema:accessibilitySummary">Headings, reading order and figure descriptions. Not yet checked with a blind reader.</meta></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${sections.map((s, i) => `<item id="s${i}" href="${s.file}" media-type="application/xhtml+xml"/>`).join("")}</manifest>
<spine>${sections.map((_, i) => `<itemref idref="s${i}"/>`).join("")}</spine></package>`;
  return zip([
    { name: "mimetype", data: "application/epub+zip" },
    { name: "META-INF/container.xml", data: `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>` },
    { name: "EPUB/package.opf", data: opf },
    { name: "EPUB/nav.xhtml", data: nav },
    ...sections.map((s) => ({ name: `EPUB/${s.file}`, data: s.body })),
  ]);
}

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
