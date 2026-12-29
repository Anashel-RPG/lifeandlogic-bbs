// follows: simple
// A picture, a film and a sound made for the test, at the moment of the test. None is kept in the repository.
import { crc32, deflateSync } from 'node:zlib';

/** A sound of some seconds: a very quiet note, in the simplest form of a WAV. */
export function wav(seconds = 8, rate = 8000) {
  const n = seconds * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 6) * 300 + Math.random() * 8), 44 + i * 2);
  return b;
}
/** A large PNG, white, with a colour of its own in each corner: a viewer that cuts it loses one. */
const INK = { 'top left': [220, 0, 0], 'top right': [0, 160, 0], 'bottom left': [0, 0, 220], 'bottom right': [160, 0, 160] }, SIDE = 300;
export function corners(width = 1600, height = 1200) {
  const rows = Buffer.alloc((width * 3 + 1) * height, 255);
  for (let y = 0; y < height; y++) { rows[y * (width * 3 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const side = x < SIDE ? 'left' : x >= width - SIDE ? 'right' : null, end = y < SIDE ? 'top' : y >= height - SIDE ? 'bottom' : null;
      if (side && end) for (const [k, v] of INK[`${end} ${side}`].entries()) rows[y * (width * 3 + 1) + 1 + x * 3 + k] = v; } }
  const size = Buffer.alloc(13); size.writeUInt32BE(width, 0); size.writeUInt32BE(height, 4); size[8] = 8; size[9] = 2;
  const part = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]), all = Buffer.alloc(body.length + 8); all.writeUInt32BE(data.length, 0); body.copy(all, 4);
    all.writeUInt32BE(crc32(body), body.length + 4); return all; };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', size), part('IDAT', deflateSync(rows)), part('IEND', Buffer.alloc(0))]);
}
/** The corners of that picture that a person sees, read in a picture of the viewer. */
export async function cornersIn(shot) {
  const { readPng } = await import('../pixel/png.mjs'), { data } = readPng(shot), seen = new Set();
  for (let i = 0; i < data.length; i += 4) for (const [name, ink] of Object.entries(INK)) if (ink.every((v, k) => Math.abs(data[i + k] - v) < 10)) seen.add(name);
  return Object.keys(INK).filter((name) => seen.has(name));
}
/** A film of some seconds, drawn and written by the hidden browser itself, in an empty page. */
export async function film(seat, seconds = 5) {
  const page = await seat.browser.context.newPage();
  try {
    await page.goto('about:blank');
    const text = await page.evaluate(async (time) => {
      const type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4'].find((x) => MediaRecorder.isTypeSupported(x)); if (!type) return null;
      const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 120 }), pen = canvas.getContext('2d'), parts = []; document.body.append(canvas);
      let i = 0;
      const draw = setInterval(() => { pen.fillStyle = `hsl(${(i += 7) % 360} 60% 50%)`; pen.fillRect(0, 0, 160, 120); pen.fillStyle = '#fff';
        pen.fillRect(i % 160, 40, 20, 40); },
        40);
      const writer = new MediaRecorder(canvas.captureStream(25), { mimeType: type }); writer.ondataavailable = (e) => parts.push(e.data);
      const ended = new Promise((done) => { writer.onstop = done; });
      writer.start(); await new Promise((done) => { setTimeout(done, time * 1000); }); writer.stop(); await ended; clearInterval(draw);
      const bytes = new Uint8Array(await new Blob(parts).arrayBuffer()); let out = '';
      for (let k = 0; k < bytes.length; k += 8192) out += String.fromCharCode(...bytes.subarray(k, k + 8192)); return btoa(out);
    }, seconds);
    if (!text) throw new Error('this browser writes no MP4');
    return Buffer.from(text, 'base64');
  } finally { await page.close(); }
}
/** What the player of a window does now. Runs in the page. */
export const player = (seat, win) => seat.page.eval((key) => {
  const all = [...document.querySelectorAll(`.window[data-win="${key}"]`)], box = all.find((w) => w.classList.contains('active')) ?? all.at(-1), // one window for each file
    m = box?.querySelector('video, audio'), p = box?.querySelector('.media-body img') ?? box?.querySelector('img');
  if (m) return { kind: m.tagName, paused: m.paused, at: m.currentTime, long: m.duration, ready: m.readyState, wrong: !!m.error, from: m.currentSrc.split(':')[0] };
  return p &&
    { kind: 'IMG', width: p.naturalWidth, box: [p.getBoundingClientRect().width, p.getBoundingClientRect().height],
      room: [p.parentElement.getBoundingClientRect().width, p.parentElement.getBoundingClientRect().height], from: p.currentSrc.split(':')[0] };
}, win);
/** Puts the focus on the player of a window, as Tab does. */
export const onPlayer = async (seat, win) => {
  for (let i = 0; i < 60; i++) {
    if (await seat.page.eval((key) => !!document.activeElement?.closest(`[data-win="${key}"]`) && /^(VIDEO|AUDIO)$/.test(document.activeElement.tagName), win)) return true;
    await seat.key('Tab'); }
  return false; };
