// follows: simple
// Pictures, sounds and a film made for the tests, by code, at the moment of the test. None is kept in the repository.
import { crc32, deflateSync } from 'node:zlib';

const long = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const chunk = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]); return Buffer.concat([long(data.length), body, long(crc32(body))]); };
/** A night with a light over water. */
export function png(width = 1536, height = 1152) {
  const rows = Buffer.alloc((width * 3 + 1) * height), head = Buffer.alloc(13), sea = height * 0.6;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * (width * 3 + 1) + 1 + x * 3, far = Math.hypot(x - width * 0.7, y - height * 0.35) / width, light = Math.max(0, 1 - far * 4), wave = y > sea ? ((x >> 5) + (y >> 3)) % 3 * 8 : 0;
    rows[p] = 14 + light * 230; rows[p + 1] = 24 + light * 190 + wave; rows[p + 2] = (y > sea ? 60 : 46) + light * 90 + wave;
  }
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
export function wav(seconds = 7, rate = 8000) {
  const n = seconds * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 6) * 300), 44 + i * 2);
  return b;
}
/** An empty archive. */
export const zip = () => { const b = Buffer.alloc(22); b.write('PK\x05\x06', 'latin1'); return b; };
const hour = (_, i) => `${String(i % 24).padStart(2, '0')}:00  Wind from the west, ${8 + (i % 7)} knots. The light answers.`;
export const text = Buffer.from(`Station logs of the week.\n\n${Array.from({ length: 60 }, hour).join('\n')}\n`);
/** A film that the hidden browser itself draws and writes, in an empty page. */
export async function film(context, seconds = 3) {
  const page = await context.newPage();
  try {
    const got = await page.evaluate(async (time) => {
      const type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
      if (!type) return null;
      const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 240 }), pen = canvas.getContext('2d'), parts = [];
      let i = 0;
      const timer = setInterval(() => { pen.fillStyle = `hsl(${200 + (i++ % 40)} 60% 25%)`; pen.fillRect(0, 0, 320, 240); pen.fillStyle = '#fd6'; pen.fillRect((i * 4) % 320, 90, 30, 50); }, 40);
      const writer = new MediaRecorder(canvas.captureStream(25), { mimeType: type }), ended = new Promise((ok) => { writer.onstop = ok; });
      writer.ondataavailable = (e) => parts.push(e.data);
      writer.start(); await new Promise((ok) => { setTimeout(ok, time * 1000); }); writer.stop(); await ended; clearInterval(timer);
      const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
      let out = '';
      for (let k = 0; k < bytes.length; k += 8192) out += String.fromCharCode(...bytes.subarray(k, k + 8192));
      return btoa(out);
    }, seconds);
    if (!got) throw new Error('this browser writes no MP4');
    return Buffer.from(got, 'base64');
  } finally { await page.close(); }
}

// ── A JPEG with a place in it ──
const two = (n) => [n >> 8 & 255, n & 255], four = (n) => [n >> 24 & 255, n >> 16 & 255, n >> 8 & 255, n & 255];
const marker = (kind, body) => [0xff, kind, ...two(body.length + 2), ...body], letters = (s) => [...Buffer.from(s, 'latin1')];
/** One block of EXIF, big end first: the camera's name, how it was held, then the place 44° 38' 55" N, whose three numbers stand after the list. `datum`: the type of its text. */
export function tiff({ camera = 'Lamp 3', gps = true, turn = 0, datum = 2 } = {}) {
  const name = letters(`${camera}\0`).concat([0, 0]).slice(0, 8), count = 1 + (turn ? 1 : 0) + (gps ? 1 : 0), after = 8 + 2 + count * 12 + 4, place = after + 8, values = place + 2 + 3 * 12 + 4;
  const entry = (tag, type, many, value) => [...two(tag), ...two(type), ...four(many), ...value];
  const body = [...letters('MM'), ...two(42), ...four(8), ...two(count), ...entry(0x0110, 2, 8, four(after)), ...(turn ? entry(0x0112, 3, 1, [0, turn, 0, 0]) : []),
    ...(gps ? entry(0x8825, 4, 1, four(place)) : []), ...four(0), ...name];
  if (gps) {
    body.push(...two(3), ...entry(1, 2, 2, letters('N\0\0\0')), ...entry(2, 5, 3, four(values)), ...entry(0x12, datum, 10, four(values + 24)), ...four(0));
    body.push(...[44, 38, 55].flatMap((n) => [...four(n), ...four(1)]), ...letters('Pier-datum'));
  }
  return body;
}
export const exif = (how) => marker(0xe1, [...letters('Exif\0\0'), ...tiff(how)]);
export const xmp = (words) => marker(0xe1, [...letters('http://ns.example.com/xap/1.0/\0'), ...letters(words)]);
/** Any block of a JPEG. */
export const block = (kind, words) => marker(kind, letters(words));
/** What makes the picture of a JPEG here: a table, and a scan with a point FF 00 and a rest. */
export const SCAN = [...marker(0xdb, Array(65).fill(1)), ...marker(0xda, [1, 1, 0, 0, 63, 0]), 7, 7, 0xff, 0, 7, 0xff, 0xd0, 7];
export const jpeg = (...blocks) => Uint8Array.from([0xff, 0xd8, ...blocks.flat(), ...SCAN, 0xff, 0xd9]);
/** The same blocks, set at the head of a real JPEG. */
export const into = (photo, ...blocks) => Buffer.concat([photo.subarray(0, 2), Buffer.from(blocks.flat()), photo.subarray(2)]);
/** The same picture, with more blocks after the head of a PNG. */
export const intoPng = (photo, ...blocks) => Buffer.concat([photo.subarray(0, 33), ...blocks.map(([kind, body]) => chunk(kind, Buffer.from(body))), photo.subarray(33)]);
const little = (n) => [n & 255, n >> 8 & 255, n >> 16 & 255, n >> 24 & 255];
/** One block of a WebP, filled to an even length. */
export const piece = (kind, body) => [...letters(kind), ...little(body.length), ...body, ...(body.length % 2 ? [0] : [])];
export const webp = (...pieces) => Uint8Array.from(piece('RIFF', [...letters('WEBP'), ...pieces.flat()]));
/** A small moving picture: how often it plays, a pause, one frame. `more` stands before the frame. */
export const gif = (more = []) => Uint8Array.from([...letters('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255, 0x21, 0xff, 11, ...letters('NETSCAPE2.0'), 3, 1, 0, 0, 0,
  ...more, 0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0, 0x3b]);
/** The blocks of a WebP that a browser wrote that a frame can hold: the picture, and what is transparent in it. */
export function partsOf(photo) {
  const parts = [];
  for (let at = 12; at < photo.length;) {
    const size = photo.readUInt32LE(at + 4), to = at + 8 + size + size % 2;
    if (/^(ALPH|VP8 |VP8L)$/.test(photo.toString('latin1', at, at + 4))) parts.push(...photo.subarray(at, to));
    at = to;
  }
  return parts;
}
const three = (n) => little(n).slice(0, 3);
/** The pictures of a browser, one after the other, three times. `notes` stand in each frame too. */
export const movingWebp = (photos, width, height, notes = []) => webp(
  piece('VP8X', [0x12 | (notes.length ? 0x0c : 0), 0, 0, 0, ...three(width - 1), ...three(height - 1)]), piece('ANIM', [0, 0, 0, 0, 3, 0]),
  ...photos.map((one, i) => piece('ANMF', [...three(0), ...three(0), ...three(width - 1), ...three(height - 1), ...three(80 + i * 40), 2, ...partsOf(one), ...notes])), notes);
/** A GIF of 16 by 16 points: a bar that moves, a table of colours for each frame, five times. `notes` stand between the frames. */
export function movingGif(notes = []) {
  const frame = (step) => {
    const bits = [], put = (code) => { for (let k = 0; k < 3; k++) bits.push(code >> k & 1); };
    for (let p = 0; p < 256; p++) { if (p % 2 === 0) put(4); put((p % 16 >> 2) === step ? 1 + step % 3 : 0); }
    put(5);
    const data = Array.from({ length: Math.ceil(bits.length / 8) }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, bit, k) => n | bit << k, 0)), blocks = [];
    for (let i = 0; i < data.length; i += 255) blocks.push(Math.min(255, data.length - i), ...data.slice(i, i + 255));
    return [0x21, 0xf9, 4, 4, 10 + step, 0, 0, 0, 0x2c, 0, 0, 0, 0, 16, 0, 16, 0, 0x81, 20, 30, 60, 255, 210, 90, 90, 210, 255, 210, 90, 160, 2, ...blocks, 0];
  };
  return Uint8Array.from([...letters('GIF89a'), 16, 0, 16, 0, 0, 0, 0, 0x21, 0xff, 11, ...letters('NETSCAPE2.0'), 3, 1, 5, 0, 0, ...[0, 1, 2, 3].flatMap((step) => [...notes, ...frame(step)]), 0x3b]);
}
