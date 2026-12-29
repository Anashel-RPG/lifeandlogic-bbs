// follows: simple, need
// The few bytes that make one ZIP of pieces written on different days. Nothing is compressed: a picture already is, and a piece can then be written, read again and counted on its own.

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
/** The sum that a ZIP asks for. `before` is the sum of what came first, so a long text is counted a piece at a time. */
export function crcOf(bytes: Uint8Array, before = 0): number {
  let c = ~before;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]!) & 255]! ^ (c >>> 8);
  return ~c >>> 0;
}

/** One file of the ZIP. `path` is its name inside, with « / » between folders. */
export interface Entry { readonly path: string; readonly size: number; readonly crc: number }
/** From these numbers on, the field of the first form is full. It then holds the mark « look further », and the number is written with 8 bytes in the form named ZIP64. */
const FULL = 0xffffffff, MANY = 0xffff;
const UTF8 = 0x0800, VERSION = 20, LARGE = 45, PIECE = 1_000_000, text = new TextEncoder();
type Field = readonly [size: 2 | 4 | 8, value: number];

/** The date of a ZIP has no zone and goes by two seconds. Ours is UTC. */
function stampOf(at: number): [time: number, day: number] {
  const d = new Date(at);
  return [(d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1), ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate()];
}
function bytesOf(fields: readonly Field[], ...after: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(fields.reduce((sum, [n]) => sum + n, 0)), view = new DataView(out.buffer);
  let at = 0;
  for (const [n, value] of fields) {
    if (n === 2) view.setUint16(at, value, true); else if (n === 4) view.setUint32(at, value, true); else view.setBigUint64(at, BigInt(value), true);
    at += n;
  }
  return after.length ? joined([out, ...after]) : out;
}
/** The numbers that pass their field, in the order that the form asks for. Nothing at all for a small file. */
const further = (...numbers: readonly number[]): Uint8Array => {
  const large = numbers.filter((n) => n >= FULL);
  return large.length ? bytesOf([[2, 1], [2, large.length * 8], ...large.map((n): Field => [8, n])]) : new Uint8Array();
};
const short = (n: number): Field => [4, Math.min(n, FULL)];
const about = ({ path, size, crc }: Entry, more: Uint8Array, at: number): readonly Field[] => {
  const [time, day] = stampOf(at);
  return [[2, more.length ? LARGE : VERSION], [2, UTF8], [2, 0], [2, time], [2, day], [4, crc], short(size), short(size), [2, text.encode(path).length], [2, more.length]];
};
/** What stands before the bytes of one file. */
export function headOf(entry: Entry, at: number): Uint8Array {
  const more = further(entry.size, entry.size);
  return bytesOf([[4, 0x04034b50], ...about(entry, more, at)], text.encode(entry.path), more);
}
export const headSize = ({ path, size }: Entry): number => 30 + text.encode(path).length + further(size, size).length;

/** The list at the end of the ZIP, in pieces. The files are given in the order of their bytes, and read one at a time: there may be hundreds of thousands of them. */
export function* endOf(entries: Iterable<Entry>, at: number): Generator<Uint8Array<ArrayBuffer>, void> {
  let rows: Uint8Array[] = [], held = 0, count = 0, offset = 0, listed = 0;
  for (const entry of entries) {
    const more = further(entry.size, entry.size, offset);
    const row = bytesOf([[4, 0x02014b50], [2, more.length ? LARGE : VERSION], ...about(entry, more, at), [2, 0], [2, 0], [2, 0], [4, 0], short(offset)], text.encode(entry.path), more);
    rows.push(row);
    held += row.length; listed += row.length; count++;
    offset += headSize(entry) + entry.size;
    if (held < PIECE) continue;
    yield joined(rows);
    rows = []; held = 0;
  }
  if (count >= MANY || offset >= FULL || listed >= FULL) {
    rows.push(bytesOf([[4, 0x06064b50], [8, 44], [2, LARGE], [2, LARGE], [4, 0], [4, 0], [8, count], [8, count], [8, listed], [8, offset]]),
      bytesOf([[4, 0x07064b50], [4, 0], [8, offset + listed], [4, 1]]));
  }
  const few = Math.min(count, MANY);
  yield joined([...rows, bytesOf([[4, 0x06054b50], [2, 0], [2, 0], [2, few], [2, few], short(listed), short(offset), [2, 0]])]);
}
export function joined(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

/** A name that every computer can write, with its number in front so that two files never meet. */
export function pathFor(n: number, name: string): string {
  const clean = name.toWellFormed().normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '_').replace(/^[. ]+|[. ]+$/g, '');
  const dot = clean.lastIndexOf('.'), end = dot > 0 && clean.length - dot <= 6 ? clean.slice(dot) : '', start = end ? clean.slice(0, dot) : clean;
  return `files/${String(n).padStart(4, '0')} ${[...start].slice(0, 80).join('') || 'file'}${end}`;
}
