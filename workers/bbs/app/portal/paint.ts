// follows: simple
// What a film shows, drawn on its canvas: the mark, the title, the flight over the map, the pictures, the documents and the words.
import type { Cite, Place, PortalFile, Shot } from '../../src/shapes/agent';
import { onMap, type Dot } from './rules';

export const W = 1248, H = 800, CLIP = 12;
const TYPE = '"Harbour System", Geneva, sans-serif', BODY = 'Geneva, Arial, sans-serif', PAPER = 'Georgia, "Times New Roman", serif', LAMP = '#8dfbb0', DARK = '#04110a';
export const between = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
const soft = (x: number): number => x * x * (3 - 2 * x);
type Pen = CanvasRenderingContext2D;
export interface Slide { readonly shot: Shot; readonly img: HTMLImageElement; t0: number; readonly k: number }

function lines(g: Pen, text: string, most: number): readonly string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) { const longer = line ? `${line} ${word}` : word; if (line && g.measureText(longer).width > most) { out.push(line); line = word; } else line = longer; }
  return line ? [...out, line] : out;
}
export function dark(g: Pen): void { g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
/** A picture fills the screen when it can, and a tall one is never cut to a strip. */
export function picture(g: Pen, { img, t0, k }: Slide, alpha: number, now: number, moves: boolean): void {
  const age = moves ? Math.min(40, (now - t0) / 1_000) : 0, across = W / img.naturalWidth, down = H / img.naturalHeight;
  const z = Math.min(Math.max(across, down), Math.min(across, down) * 1.16) * (1 + age * 0.0032), w = img.naturalWidth * z, high = img.naturalHeight * z;
  g.globalAlpha = alpha;
  g.drawImage(img, (W - w) / 2 + (k % 2 ? 1 : -1) * age * W * 0.0007, (H - high) / 2, w, high);
  g.globalAlpha = 1;
}
export function mark(g: Pen, img: HTMLImageElement, at: number, whole: number, moves: boolean): void {
  const w = W * 0.6 * (1 + (moves ? at / whole : 0) * 0.04), high = (w * img.naturalHeight) / img.naturalWidth;
  g.globalAlpha = Math.min(between(at / 1_400), between((whole - at) / 1_000));
  g.drawImage(img, (W - w) / 2, (H - high) / 2, w, high);
  g.globalAlpha = 1;
}
export function title(g: Pen, { name, place, year }: PortalFile, at: number, whole: number): void {
  g.globalAlpha = Math.min(between(at / 600), between((whole - at) / 500));
  g.textAlign = 'center'; g.font = `84px ${TYPE}`;
  const all = lines(g, name, W * 0.86), y = H / 2 - (all.length - 1) * 50;
  g.fillStyle = '#fff';
  all.forEach((line, i) => g.fillText(line, W / 2, y + i * 100));
  g.fillStyle = LAMP; g.font = `44px ${TYPE}`;
  g.fillText([place, year].filter(Boolean).join(', '), W / 2, y + all.length * 100 + 6);
  g.textAlign = 'left'; g.globalAlpha = 1;
}
/** From the whole world down to the place of the story. */
export function flight(g: Pen, land: readonly Dot[], place: Place, file: PortalFile, at: number, moves: boolean): void {
  const [x, y] = onMap(place), way = moves ? soft(between((at - 1_900) / 3_400)) : 1, z = 0.86 + way * 3.4, cx = 704 + (x - 704) * way, cy = 262 + (y - 262) * way, r = 2.4 * z * 0.9;
  g.fillStyle = DARK; g.fillRect(0, 0, W, H); g.fillStyle = '#2f9a5c';
  for (const [a, b] of land) {
    const u = W / 2 + (a - cx) * z, v = H / 2 + (b - cy) * z;
    if (u < -20 || v < -20 || u > W + 20 || v > H + 20 || (moves && a / 1_400 > between(at / 1_500) * 1.1)) continue;
    g.fillRect(u - r, v - r, r * 2, r * 2);
  }
  if (at < 1_500 && moves) return;
  const px = W / 2 + (x - cx) * z, py = H / 2 + (y - cy) * z, ring = moves ? (at / 1_400) % 1 : 0.4;
  g.strokeStyle = `rgba(233,255,240,${1 - ring})`; g.lineWidth = 5; g.beginPath(); g.arc(px, py, 14 + ring * 60, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.fillRect(px - 10, py - 10, 20, 20);
  const alpha = moves ? between((at - 5_000) / 500) : 1;
  if (!alpha) return;
  const places = file.place.split(', '), words = [places[0] ?? '', [places.length > 1 ? places.at(-1) : '', file.year].filter(Boolean).join(', ')];
  const wide = Math.max(...words.map((one, i) => { g.font = `${i ? 40 : 60}px ${TYPE}`; return g.measureText(one).width; })) + 64, left = (W - wide) / 2, top = H * 0.6;
  g.globalAlpha = alpha; g.fillStyle = DARK; g.strokeStyle = LAMP; g.lineWidth = 4;
  g.fillRect(left, top, wide, 168); g.strokeRect(left, top, wide, 168);
  g.textAlign = 'center';
  g.fillStyle = '#fff'; g.font = `60px ${TYPE}`; g.fillText(words[0]!, W / 2, top + 76);
  g.fillStyle = LAMP; g.font = `40px ${TYPE}`; g.fillText(words[1]!, W / 2, top + 134);
  g.textAlign = 'left'; g.globalAlpha = 1;
}
/** The name of the part, at its beginning. */
export function label(g: Pen, words: string, at: number): void {
  const alpha = between(Math.min(at / 0.25, (2.6 - at) / 0.4));
  if (alpha <= 0) return;
  g.globalAlpha = alpha; g.font = `40px ${TYPE}`;
  const wide = g.measureText(words).width + 48;
  g.fillStyle = DARK; g.fillRect(46, 42, wide, 66); g.strokeStyle = LAMP; g.lineWidth = 3; g.strokeRect(46, 42, wide, 66);
  g.fillStyle = LAMP; g.fillText(words, 70, 89);
  g.globalAlpha = 1;
}
/** The document that the voice names, on its paper. */
export function clipping(g: Pen, { kind, paper, title: said, date, lang }: Cite, at: number): void {
  const alpha = between(Math.min(at / 0.6, (CLIP - at) / 0.8)), wide = W * 0.4, in0 = 34;
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha; g.translate(W * 0.57, H * 0.09); g.rotate(-0.022); g.font = `700 25px ${PAPER}`;
  const all = lines(g, said, wide - in0 * 2), high = 190 + all.length * 31;
  const write = (font: string, colour: string, text: string, y: number): void => { g.font = `${font} ${PAPER}`; g.fillStyle = colour; g.fillText(text, in0, y); };
  g.fillStyle = '#00000080'; g.fillRect(9, 11, wide, high); g.fillStyle = '#ece3cc'; g.fillRect(0, 0, wide, high);
  g.fillStyle = '#5b4c33'; g.font = `18px ${TYPE}`; g.fillText(kind, in0, 42);
  write('700 33px', '#1c1a16', paper, 82); g.fillRect(in0, 98, wide - in0 * 2, 3);
  write('italic 19px', '#1c1a16', date, 128);
  all.forEach((line, i) => write('700 25px', '#1c1a16', line, 166 + i * 31));
  write('italic 19px', '#5b4c33', lang, high - 26);
  g.restore();
}
export function caption(g: Pen, text: string): void {
  let size = 40;
  g.font = `${size}px ${BODY}`;
  let all = lines(g, text, W * 0.8);
  if (all.length > 3) { size = 33; g.font = `${size}px ${BODY}`; all = lines(g, text, W * 0.86); }
  const step = size * 1.32, wide = Math.max(...all.map((line) => g.measureText(line).width)) + 48, top = H - all.length * step - 52;
  g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect((W - wide) / 2, top - 14, wide, all.length * step + 28);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  all.forEach((line, i) => g.fillText(line, W / 2, top + (i + 0.78) * step));
  g.textAlign = 'left';
}
/** The vote, pressed on the picture. */
export function stamped(g: Pen, img: HTMLImageElement): void { g.save(); g.translate(W - 176, H - 168); g.rotate(-0.16); g.drawImage(img, -104, -104, 208, 208); g.restore(); }
