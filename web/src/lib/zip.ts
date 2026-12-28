/** A small zip writer (files stored, not squeezed), enough for EPUB books and audio packs. */
const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export const crc32 = (data: Uint8Array) => (data.reduce((c, byte) => TABLE[(c ^ byte) & 255]! ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

export function zip(files: { name: string; data: Uint8Array | string }[]): Uint8Array<ArrayBuffer> {
  const encode = new TextEncoder();
  const parts: Uint8Array[] = [];
  const index: Uint8Array[] = [];
  let at = 0;
  const header = (size: number, fill: (view: DataView) => void) => {
    const bytes = new Uint8Array(size);
    fill(new DataView(bytes.buffer));
    return bytes;
  };
  for (const file of files) {
    const name = encode.encode(file.name);
    const data = typeof file.data === "string" ? encode.encode(file.data) : file.data;
    const sum = crc32(data);
    const common = (v: DataView, o: number) => {
      v.setUint16(o, 20, true);
      v.setUint16(o + 2, 0x0800, true);
      v.setUint32(o + 8, 0x00210000, true);
      v.setUint32(o + 10, sum, true);
      v.setUint32(o + 14, data.length, true);
      v.setUint32(o + 18, data.length, true);
      v.setUint16(o + 22, name.length, true);
    };
    const local = header(30, (v) => (v.setUint32(0, 0x04034b50, true), common(v, 4)));
    const entry = header(46, (v) => (v.setUint32(0, 0x02014b50, true), v.setUint16(4, 20, true), common(v, 6), v.setUint32(42, at, true)));
    parts.push(local, name, data);
    index.push(entry, name);
    at += local.length + name.length + data.length;
  }
  const size = index.reduce((n, p) => n + p.length, 0);
  const end = header(22, (v) => (v.setUint32(0, 0x06054b50, true), v.setUint16(8, files.length, true), v.setUint16(10, files.length, true), v.setUint32(12, size, true), v.setUint32(16, at, true)));
  const all = [...parts, ...index, end];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  all.reduce((o, p) => (out.set(p, o), o + p.length), 0);
  return out;
}
