// follows: rule, need
// A camera writes in a photo where, when and with what it was taken, in more ways than anybody can list. So the photo keeps what its picture needs, and every other block leaves.
// This happens on the device, before the first byte goes. A photo that the walk cannot follow stays as it is, and the page says so.

type Bytes = Uint8Array<ArrayBuffer>;
/** What stays, in order. `null`: the walk is lost. */
type Kept = Uint8Array[] | null;
const word = (b: Uint8Array, from: number, size: number): string => String.fromCharCode(...b.subarray(from, from + size));
const letters = (text: string): number[] => Array.from(text, (c) => c.charCodeAt(0));
const viewOf = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);

// ── The one thing that stays of what the camera wrote: how it was held. Without it, a photo taken upright would lie on its side ──
/** How the camera was held, 1 to 8, from the lists of EXIF. 1 when the block does not say it. */
function turnOf(b: Uint8Array): number {
  const view = viewOf(b), little = word(b, 0, 2) === 'II', list = b.length < 8 ? b.length : view.getUint32(4, little);
  if (list + 2 > b.length) return 1;
  for (let i = 0, n = view.getUint16(list, little), at = list + 2; i < n && at + 12 <= b.length; i++, at += 12) {
    if (view.getUint16(at, little) !== 0x0112) continue;
    const turn = view.getUint16(at + 2, little) === 4 ? view.getUint32(at + 8, little) : view.getUint16(at + 8, little);
    return turn >= 1 && turn <= 8 ? turn : 1;
  }
  return 1;
}
/** Lists of our own, with that one value. */
const turned = (turn: number): number[] => [...letters('MM'), 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0];

// ── JPEG ──
/** What decodes the picture: the frame, the tables, the scans. */
const draws = (mark: number): boolean => (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc8) || (mark >= 0xda && mark <= 0xdd);
const jpegTurned = (turn: number): Uint8Array => Uint8Array.from([0xff, 0xe1, 0, 34, ...letters('Exif\0\0'), ...turned(turn)]);
function jpeg(b: Uint8Array): Kept {
  const kept = [b.subarray(0, 2)];
  let at = 2, scans = false, turn = 1;
  while (at < b.length) {
    if (b[at] !== 0xff) return null;
    while (b[at + 1] === 0xff) at++;
    const mark = b[at + 1]!;
    // The end of the picture. A second photo or a film can stand after it.
    if (mark === 0xd9) { kept.push(b.subarray(at, at + 2)); return scans ? kept : null; }
    const size = b[at + 2]! << 8 | b[at + 3]!, from = at + 4, to = at + 2 + size;
    if (at + 4 > b.length || size < 2 || to > b.length) return null;
    const head = word(b, from, Math.min(14, size - 2));
    if (draws(mark)) kept.push(b.subarray(at, to));
    // The size of a point. The small picture that may follow it stays out.
    else if (mark === 0xe0 && head.startsWith('JFIF\0') && size >= 16) kept.push(Uint8Array.from([0xff, 0xe0, 0, 16, ...b.subarray(from, from + 12), 0, 0]));
    // The colours: the profile, and how the three layers are written.
    else if (mark === 0xe2 && head.startsWith('ICC_PROFILE\0')) kept.push(b.subarray(at, to));
    else if (mark === 0xee && head.startsWith('Adobe') && size === 14) kept.push(b.subarray(at, to));
    else if (mark === 0xe1 && head.startsWith('Exif\0\0') && turn === 1 && !scans) { turn = turnOf(b.subarray(from + 6, to)); if (turn > 1) kept.push(jpegTurned(turn)); }
    at = to;
    if (mark !== 0xda) continue;
    // The points of the picture go to the next mark. FF 00 is a point, FF D0 to FF D7 are rests.
    scans = true;
    for (;;) {
      at = b.indexOf(0xff, at);
      if (at < 0 || at + 1 >= b.length) { kept.push(b.subarray(to)); return kept; }
      const next = b[at + 1]!;
      if (next !== 0 && next !== 0xff && (next < 0xd0 || next > 0xd7)) break;
      at += next === 0xff ? 1 : 2;
    }
    kept.push(b.subarray(to, at));
  }
  return scans ? kept : null;
}

// ── PNG ──
const POINTS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'pHYs', 'cICP', 'acTL', 'fcTL', 'fdAT']);
/** The sum that ends a block of a PNG. */
function sumOf(bytes: readonly number[]): number {
  let sum = -1;
  for (const one of bytes) { sum ^= one; for (let k = 0; k < 8; k++) sum = sum >>> 1 ^ (sum & 1 ? 0xedb88320 : 0); }
  return ~sum;
}
function pngTurned(turn: number): Uint8Array {
  const body = [...letters('eXIf'), ...turned(turn)], out = new Uint8Array(body.length + 8), view = viewOf(out);
  out.set(body, 4);
  view.setUint32(0, body.length - 4);
  view.setInt32(body.length + 4, sumOf(body));
  return out;
}
function png(b: Uint8Array): Kept {
  const kept = [b.subarray(0, 8)], view = viewOf(b);
  let turn = 1;
  for (let at = 8; at < b.length;) {
    const to = at + 12 <= b.length ? at + 12 + view.getUint32(at) : Infinity, kind = word(b, at + 4, 4);
    if (to > b.length) return null;
    if (POINTS.has(kind)) kept.push(b.subarray(at, to));
    else if (kind === 'eXIf' && turn === 1) { turn = turnOf(b.subarray(at + 8, to - 4)); if (turn > 1) kept.push(pngTurned(turn)); }
    if (kind === 'IEND') break;
    at = to;
  }
  return kept;
}

// ── WebP ──
const FRAMES = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
const chunk = (kind: string, body: readonly Uint8Array[]): Uint8Array[] => {
  const size = body.reduce((n, one) => n + one.length, 0), head = new Uint8Array(8);
  head.set(letters(kind));
  viewOf(head).setUint32(4, size, true);
  return [head, ...body, new Uint8Array(size % 2)];
};
function chunks(b: Uint8Array, from: number): Kept {
  const kept: Uint8Array[] = [], view = viewOf(b);
  let first: Uint8Array | null = null;
  for (let at = from; at < b.length;) {
    const size = at + 8 <= b.length ? view.getUint32(at + 4, true) : Infinity, kind = word(b, at, 4), to = at + 8 + size;
    if (to > b.length) return null;
    const body = b.slice(at + 8, to);
    at = to + size % 2;
    // The head says which blocks follow: none of EXIF or XMP, unless the photo is turned.
    if (kind === 'VP8X' && size > 0) { body[0]! &= ~0x0c; first ??= body; }
    if (kind === 'EXIF' && first && !(first[0]! & 0x08)) {
      const turn = turnOf(body.subarray(word(body, 0, 6) === 'Exif\0\0' ? 6 : 0));
      if (turn > 1) { first[0]! |= 0x08; kept.push(...chunk(kind, [Uint8Array.from(turned(turn))])); }
    }
    if (!FRAMES.has(kind)) continue;
    // A frame of a moving picture has blocks of its own, after sixteen bytes.
    const inside = kind === 'ANMF' ? size < 16 ? null : chunks(body, 16) : [];
    if (!inside) return null;
    kept.push(...chunk(kind, kind === 'ANMF' ? [body.subarray(0, 16), ...inside] : [body]));
  }
  return kept;
}
function webp(b: Uint8Array): Kept {
  const size = viewOf(b).getUint32(4, true) + 8, inside = chunks(b.subarray(0, Math.min(size, b.length)), 12);
  return inside && inside.length > 0 ? chunk('RIFF', [b.subarray(8, 12), ...inside]) : null;
}

// ── GIF ──
function gif(b: Uint8Array): Kept {
  const table = (flags: number): number => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0);
  /** The end of a chain of small blocks, or -1 when the file is cut. */
  const past = (from: number): number => { let at = from; while (b[at]) at += b[at]! + 1; return at < b.length ? at + 1 : -1; };
  if (b.length < 13) return null;
  let at = 13 + table(b[10]!);
  const kept = [b.subarray(0, at)];
  while (at < b.length) {
    const mark = b[at], label = b[at + 1];
    if (mark === 0x3b) { kept.push(b.subarray(at, at + 1)); return kept; }
    if (mark !== 0x2c && mark !== 0x21) return null;
    const to = past(mark === 0x2c ? at + 11 + table(b[at + 9] ?? 0) : at + 2);
    if (to < 0) return null;
    if (mark === 0x2c || label === 0xf9) kept.push(b.subarray(at, to));
    // The one block of a program that a picture needs: how many times it plays.
    else if (label === 0xff && word(b, at + 3, 11) === 'NETSCAPE2.0' && b[at + 14] === 3 && b[at + 15] === 1) kept.push(b.subarray(at, at + 18), new Uint8Array(1));
    at = to;
  }
  return kept;
}

/** How to walk through a photo, from its first bytes. A film and every other file have no walk. */
function walkOf(b: Uint8Array): ((b: Uint8Array) => Kept) | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return jpeg;
  if (word(b, 0, 8) === '\x89PNG\r\n\x1a\n') return png;
  if (word(b, 0, 4) === 'RIFF' && word(b, 8, 4) === 'WEBP') return webp;
  return /^GIF8[79]a$/.test(word(b, 0, 6)) ? gif : null;
}
export interface Photo {
  readonly bytes: Bytes;
  /** False when the walk was lost: the photo then leaves as it is, and the page says it. */
  readonly read: boolean;
}
/** The picture and nothing else. A file that is no photo, or a photo with nothing to take away, comes back itself. */
export function withoutPlace(bytes: Bytes): Photo {
  const walk = walkOf(bytes);
  if (!walk) return { bytes, read: true };
  const kept = walk(bytes);
  if (!kept) return { bytes, read: false };
  const out = new Uint8Array(kept.reduce((n, one) => n + one.length, 0));
  let at = 0;
  for (const one of kept) { out.set(one, at); at += one.length; }
  return { bytes: out.length === bytes.length && out.every((n, i) => n === bytes[i]) ? bytes : out, read: true };
}
