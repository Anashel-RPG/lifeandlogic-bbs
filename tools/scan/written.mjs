// follows: proof, simple
// What somebody wrote in a file that is not text: the notes of a picture, the names in a font, the tags of a sound. The pixels and the samples are never read.
import { brotliDecompressSync, inflateRawSync, inflateSync } from 'node:zlib';

const MOST = { maxOutputLength: 64 * 2 ** 20 }, ascii = (b, from, to) => b.toString('latin1', from, to);
const packed = (open, b) => { try { return open(b, MOST); } catch { return Buffer.from('?'); } };

/** The words in some bytes, read three ways: as they are, and with two bytes a letter in both orders. */
export function wordsOf(b) {
  const runs = (t, least) => (t.match(new RegExp(`(?:(?!\\ufffd)[\\p{L}\\p{N}\\p{P}\\p{S} ]){${least},}`, 'gu')) ?? []).join('\n');
  const even = b.subarray(0, b.length & ~1), odd = Buffer.concat([b.subarray(1), Buffer.alloc(1 + (b.length & 1 ? 1 : 0))]).subarray(0, b.length & ~1),
    wide = [even, odd].flatMap((p) => (p.length > 1 ? [p.toString('utf16le')] : []));
  // Bytes that are not letters of two bytes read as rare signs. Only the ordinary Latin ones are taken from there.
  return [runs(b.toString('utf8'), 3), ...wide.map((t) => (t.match(/[\u0020-\u024f]{3,}/g) ?? []).join('\n'))].filter(Boolean).join('\n');
}

const all = (parts) => ({ text: parts.map((p) => (typeof p === 'string' ? p : wordsOf(p))).filter(Boolean).join('\n') });

function png(b) {
  const parts = [];
  for (let at = 8; at + 12 <= b.length;) {
    const size = b.readUInt32BE(at), kind = ascii(b, at + 4, at + 8), body = b.subarray(at + 8, at + 8 + size); at += 12 + size;
    if (kind === 'IEND') { if (at < b.length) parts.push(b.subarray(at)); return { ...all(parts), place: hasPlace(parts) }; }
    if (/^(?:IDAT|fdAT|PLTE|tRNS|IHDR|hIST|bKGD|cHRM|gAMA|sRGB|sBIT|pHYs|acTL|fcTL)$/.test(kind)) continue;
    const name = body.indexOf(0);
    if (kind === 'zTXt' || kind === 'iCCP') parts.push(body.subarray(0, name), packed(inflateSync, body.subarray(name + 2)));
    else if (kind === 'iTXt' && body[name + 1] === 1) { const start = body.indexOf(0, body.indexOf(0, name + 3) + 1) + 1; parts.push(body.subarray(0,
      start), packed(inflateSync, body.subarray(start))); } else parts.push(body);
  }
  return null;
}
function jpeg(b) {
  const parts = [];
  for (let at = 2; at + 4 <= b.length;) {
    if (b[at] !== 0xff || b[at + 1] === 0 || b[at + 1] === 0xff || (b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7)) { at += 1; continue; }
    const mark = b[at + 1], size = b.readUInt16BE(at + 2);
    if ((mark >= 0xe0 && mark <= 0xef) || mark === 0xfe) parts.push(b.subarray(at + 4, at + 2 + size));
    at += 2 + size;
  }
  const end = b.lastIndexOf(Buffer.from([0xff, 0xd9])); if (end < 0) return null;
  if (end + 2 < b.length) parts.push(b.subarray(end + 2));
  return { ...all(parts), place: hasPlace(parts) };
}
/** The pieces of a RIFF file, without the drawing of a picture and the samples of a sound. */
function riff(b) {
  const parts = [];
  for (let at = 12; at + 8 <= b.length;) { const kind = ascii(b, at, at + 4), size = b.readUInt32LE(at + 4);
    if (!/^(?:VP8[ LX]|ALPH|ANIM|ANMF|data|fmt )$/.test(kind)) parts.push(b.subarray(at + 8, at + 8 + size)); at += 8 + size + (size % 2); }
  return { ...all(parts), place: hasPlace(parts) };
}
function gif(b) {
  const parts = [], table = (flags) => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0); let at = 13 + table(b[10]);
  const blocks = () => { const own = []; while (b[at]) { own.push(b.subarray(at + 1, at + 1 + b[at])); at += 1 + b[at]; } at += 1; return Buffer.concat(own); };
  while (at < b.length && b[at] !== 0x3b) {
    if (b[at] === 0x21) { const kind = b[at + 1]; at += 2; const body = blocks(); if (kind !== 0xf9) parts.push(body); }
    else if (b[at] === 0x2c) { at += 10 + table(b[at + 9]) + 1; blocks(); } else return null;
  }
  return all([...parts, b.subarray(at + 1)]);
}
function ico(b) {
  const parts = [];
  for (let i = 0; i < b.readUInt16LE(4); i++) { const size = b.readUInt32LE(6 + i * 16 + 8), from = b.readUInt32LE(6 + i * 16 + 12), one = b.subarray(from, from + size);
    if (one[0] === 137) { const own = png(one); if (!own) return null; parts.push(own.text); } }
  return all(parts);
}

// ── Fonts ──
const TAGS = ('cmap head hhea hmtx maxp name OS/2 post cvt_ fpgm glyf loca prep CFF_ VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB '
  + 'EBSC JSTF MATH CBDT CBLC COLR CPAL SVG_ sbix acnt avar bdat bloc '
  + 'bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill').split(' ').map((t) => t.replace('_', ' '));
const DRAWN = /^(?:glyf|loca|hmtx|vmtx|cmap|head|hhea|maxp|cvt |fpgm|prep|gasp|kern|GPOS|GSUB|GDEF|OS\/2|EBDT|CBDT|sbix|hdmx|LTSH|VDMX)$/;
function woff2(b) {
  let at = 48; const count = b.readUInt16BE(12), tables = [];
  const number = () => { let n = 0; for (let i = 0; i < 5; i++) { const c = b[at++]; n = n * 128 + (c & 127); if (!(c & 128)) break; } return n; };
  for (let i = 0; i < count; i++) {
    const flags = b[at++], tag = (flags & 63) === 63 ? ascii(b, at, (at += 4)) : TAGS[flags & 63], version = flags >> 6, size = number(), changed = tag === 'glyf'
      || tag === 'loca' ? version !== 3 : version !== 0;
    tables.push({ tag, size: changed ? number() : size });
  }
  if (ascii(b, 4, 8) === 'ttcf') return null;
  const body = packed(brotliDecompressSync, b.subarray(at, at + b.readUInt32BE(20))); let from = 0; if (body.length < 2) return null;
  const parts = tables.map(({ tag, size }) => ({ tag, body: body.subarray(from, (from += size)) })).filter((t) => !DRAWN.test(t.tag)).map((t) => t.body);
  const [meta, metaSize, , own, ownSize] = [28, 32, 36, 40, 44].map((o) => b.readUInt32BE(o));
  if (metaSize) parts.push(packed(brotliDecompressSync, b.subarray(meta, meta + metaSize))); if (ownSize) parts.push(b.subarray(own, own + ownSize));
  return all(parts);
}
function font(b, wide) {
  const parts = [], count = b.readUInt16BE(wide ? 12 : 4);
  for (let i = 0; i < count; i++) {
    const row = wide ? 44 + i * 20 : 12 + i * 16, tag = ascii(b, row, row + 4), from = b.readUInt32BE(row + (wide ? 4 : 8)), size = b.readUInt32BE(row + (wide
      ? 8 : 12)), body = b.subarray(from, from + size);
    if (!DRAWN.test(tag)) parts.push(wide && size < b.readUInt32BE(row + 12) ? packed(inflateSync, body) : body);
  }
  if (wide) { const [meta, size, , own, ownSize] = [24, 28, 32, 36, 40].map((o) => b.readUInt32BE(o)); if (size) parts.push(packed(inflateSync, b.subarray(meta, meta + size)));
    if (ownSize) parts.push(b.subarray(own, own + ownSize)); }
  return all(parts);
}

// ── Sounds and films ──
function mp3(b) {
  const parts = []; if (ascii(b, 0, 3) === 'ID3') parts.push(b.subarray(10, 10 + b.subarray(6, 10).reduce((n, c) => n * 128 + (c & 127), 0)));
  if (ascii(b, b.length - 128, b.length - 125) === 'TAG') parts.push(b.subarray(b.length - 128));
  return all(parts);
}
function mp4(b) {
  const parts = [];
  for (let at = 0; at + 8 <= b.length;) { const small = b.readUInt32BE(at), size = small === 1 ? Number(b.readBigUInt64BE(at + 8)) : small || b.length - at;
    if (size < 8) return null; if (!/^(?:mdat|free)$/.test(ascii(b, at + 4, at + 8))) parts.push(b.subarray(at + 8, at + size)); at += size; }
  return all(parts);
}
/** The names and the contents of a ZIP. Each one is read as a file of its own by `read`. */
function zip(b) {
  const files = []; let end = b.lastIndexOf('PK\x05\x06', undefined, 'latin1'); if (end < 0) return null;
  for (let i = b.readUInt16LE(end + 10), at = b.readUInt32LE(end + 16); i > 0; i--) {
    const way = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), name = b.readUInt16LE(at + 28), more = b.readUInt16LE(at + 30),
      note = b.readUInt16LE(at + 32), head = b.readUInt32LE(at + 42);
    const from = head + 30 + b.readUInt16LE(head + 26) + b.readUInt16LE(head + 28), body = b.subarray(from, from + size);
    files.push({ name: b.toString('utf8', at + 46, at + 46 + name), bytes: way === 8 ? packed(inflateRawSync, body) : body }); at += 46 + name + more + note;
  }
  return { text: '', files };
}
function pdf(b) {
  const flat = b.toString('latin1'), parts = [flat.replace(/stream\r?\n[^]*?endstream/g, '')];
  for (const m of flat.matchAll(/(?<!end)stream\r?\n/g)) { const from = m.index + m[0].length, to = flat.indexOf('endstream', from), body = b.subarray(from, to < 0
    ? b.length : to), open = packed(inflateSync, body); parts.push(open.length > 1 ? open : body); }
  return all(parts);
}

/** The mark of a place in the notes of a photo: the tag 0x8825 in the first list of a TIFF block. */
function hasPlace(parts) {
  return parts.some((p) => {
    if (typeof p === 'string') return false;
    const at = Math.max(p.indexOf('II*\0', 0, 'latin1'), p.indexOf('MM\0*', 0, 'latin1')); if (at < 0 || at + 8 > p.length) return false;
    const small = p[at] === 0x49, two = (o) => (small ? p.readUInt16LE(o) : p.readUInt16BE(o)), list = at + (small ? p.readUInt32LE(at + 4) : p.readUInt32BE(at + 4));
      if (list + 2 > p.length) return false;
    for (let i = 0; i < two(list) && list + 14 + i * 12 <= p.length; i++) if (two(list + 2 + i * 12) === 0x8825) return true;
    return false;
  });
}

const FORMS = [
  ['picture', (b) => b.readUInt32BE(0) === 0x89504e47, png], ['picture', (b) => b.readUInt16BE(0) === 0xffd8, jpeg], ['picture', (b) => /^RIFF[^]{4}WEBP/.test(ascii(b,
    0, 12)), riff], ['picture', (b) => /^GIF8[79]a/.test(ascii(b, 0, 6)), gif],
  ['picture', (b) => b.readUInt32BE(0) === 0x100, ico], ['font', (b) => ascii(b, 0, 4) === 'wOF2', woff2], ['font', (b) => ascii(b, 0, 4) === 'wOFF', (b) => font(b, true)],
  ['font', (b) => b.readUInt32BE(0) === 0x10000 || /^(?:OTTO|true)$/.test(ascii(b, 0, 4)), (b) => font(b, false)],
  ['sound', (b) => /^RIFF[^]{4}WAVE/.test(ascii(b, 0, 12)), riff], ['sound', (b) => ascii(b, 0, 3) === 'ID3' || (b.readUInt16BE(0) & 0xffe0) === 0xffe0,
    mp3], ['film', (b) => ascii(b, 4, 8) === 'ftyp', mp4],
  ['zip', (b) => ascii(b, 0, 2) === 'PK', zip], ['paper', (b) => ascii(b, 0, 5) === '%PDF-', pdf],
];

/** Gives { kind, text }, with `files` for a ZIP and `place` for a photo that says where. `broken` means that nobody can vouch for this file. */
export function written(bytes) {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (!b.includes(0) && !/^(?:%PDF-|ID3|GIF8|PK)/.test(ascii(b, 0, 5))) { try { return { kind: 'text', text: new TextDecoder('utf-8', { fatal: true }).decode(b) };
    } catch { /* a file of bytes */ } }
  if (b.length > 12) for (const [kind, is, read] of FORMS) if (is(b)) { let own = null; try { own = read(b); } catch { /* broken */ } return own
    ? { kind, ...own } : { kind, text: wordsOf(b), broken: true }; }
  return { kind: 'unknown', text: wordsOf(b), broken: true };
}
