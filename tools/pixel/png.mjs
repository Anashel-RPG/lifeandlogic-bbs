// follows: simple, proof
// Reads and writes the pictures that the browser takes: PNG, 8 bits, RGB or RGBA, not interlaced. Nothing else is needed here.
import { deflateSync, inflateSync } from 'node:zlib';

const MARK = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const nearest = (a, b, c) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };

/** The picture as RGBA, one byte for each value. */
export function readPng(file) {
  if (!file.subarray(0, 8).equals(MARK)) throw new Error('not a PNG');
  const parts = []; let width = 0, height = 0, step = 0;
  for (let at = 8; at < file.length;) {
    const size = file.readUInt32BE(at), kind = file.toString('latin1', at + 4, at + 8), body = file.subarray(at + 8, at + 8 + size);
    if (kind === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4); step = { 2: 3, 6: 4 }[body[9]] ?? 0;
      if (body[8] !== 8 || !step || body[12]) throw new Error('a PNG of another kind');
    }
    if (kind === 'IDAT') parts.push(body);
    at += size + 12;
  }
  const raw = inflateSync(Buffer.concat(parts)), wide = width * step, lines = Buffer.alloc(wide * height), data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const way = raw[y * (wide + 1)], from = y * (wide + 1) + 1, to = y * wide;
    for (let x = 0; x < wide; x++) {
      const left = x >= step ? lines[to + x - step] : 0, up = y ? lines[to + x - wide] : 0, corner = y && x >= step ? lines[to + x - wide - step] : 0;
      lines[to + x] = raw[from + x] + [0, left, up, (left + up) >> 1, nearest(left, up, corner)][way];
    }
  }
  for (let i = 0, o = 0; i < lines.length; i += step, o += 4) { data[o] = lines[i]; data[o + 1] = lines[i + 1]; data[o + 2] = lines[i + 2]; data[o + 3] = step === 4 ? lines[i + 3] : 255; }
  return { width, height, data };
}

const chunk = (kind, body) => {
  const out = Buffer.alloc(body.length + 12); out.writeUInt32BE(body.length, 0); out.write(kind, 4, 'latin1'); body.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, body.length + 8)), body.length + 8); return out;
};
export function writePng({ width, height, data }) {
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  return Buffer.concat([MARK, chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
