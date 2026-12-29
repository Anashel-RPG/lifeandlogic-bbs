// follows: simple, proof
// Every file that the repository ever held, read one by one from Git itself.
import { spawn } from 'node:child_process';
import { readPng } from '../pixel/png.mjs';
import { git } from './kit.mjs';

/** Gives each file of the whole history to `read({ id, paths, bytes })`, and the number of files. The history is what a clone receives: every version that a name of the repository reaches. */
export async function everyFile(cwd, read) {
  const paths = new Map();
  for (const row of (await git('-C', cwd, 'rev-list', '--all', '--objects')).split('\n')) { const at = row.indexOf(' ');
    if (at > 0) { const id = row.slice(0, at); paths.set(id, [...(paths.get(id) ?? []), row.slice(at + 1)]); } }
  const child = spawn('git', ['-C', cwd, 'cat-file', '--batch'], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); let held = Buffer.alloc(0), files = 0;
  child.stdin.on('error', () => {}); child.stdin.end(`${[...paths.keys()].join('\n')}\n`);
  for await (const part of child.stdout) {
    held = Buffer.concat([held, part]);
    for (;;) {
      const end = held.indexOf(10); if (end < 0) break;
      const [id, kind, size] = held.toString('latin1', 0, end).split(' '), stop = end + 1 + Number(size); if (held.length < stop + 1) break;
      if (kind === 'blob') { files += 1; await read({ id, paths: paths.get(id) ?? [], bytes: held.subarray(end + 1, stop) }); }
      held = held.subarray(stop + 1);
    }
  }
  return { files, names: [...new Set([...paths.values()].flat())] };
}
/** What somebody wrote in a picture or a font, and never its pixels. A text file gives all of itself. */
export function written(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    let text = '';
    for (let at = 8; at + 8 <= bytes.length;) { const size = bytes.readUInt32BE(at), kind = bytes.toString('latin1', at + 4, at + 8);
      if (/^(tEXt|iTXt|zTXt|eXIf|iCCP)$/.test(kind)) text += `${kind} ${bytes.toString('utf8', at + 8, at + 8 + size)}\n`; at += 12 + size; }
    return { kind: 'picture', text };
  }
  if (/^RIFF[\s\S]{4}WEBP/.test(bytes.toString('latin1', 0, 12))) {
    let text = '';
    for (let at = 12; at + 8 <= bytes.length;) { const kind = bytes.toString('latin1', at, at + 4), size = bytes.readUInt32LE(at + 4);
      if (/^(EXIF|XMP )$/.test(kind)) text += `${kind} ${bytes.toString('utf8', at + 8, at + 8 + size)}\n`; at += 8 + size + (size % 2); }
    return { kind: 'picture', text };
  }
  if (bytes.includes(0)) return { kind: 'binary', text: (bytes.toString('latin1').match(/[\x20-\x7e]{8,}/g) ?? []).join('\n') };
  const text = bytes.toString('utf8'); return { kind: /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/.test(text) ? 'drawing' : 'text', text };
}
/** The colours that a person names, each with the points that the word can mean: the place on the wheel (0 to 360), the strength and the light (0 to 1). They are wide on purpose. */
const on = (h, a, b) => (a <= b ? h >= a && h <= b : h >= a || h <= b);
const NAMED = {
  red: (h, s, v) => on(h, 338, 18) && s > 0.45 && v > 0.3, blue: (h, s, v) => on(h, 185, 262) && s > 0.2 && v > 0.15, green: (h, s, v) => on(h, 70, 175) && s > 0.2 && v > 0.2,
  yellow: (h, s, v) => on(h, 36, 70) && s > 0.3 && v > 0.55, orange: (h, s, v) => on(h, 12, 44) && s > 0.45 && v > 0.5, pink: (h, s, v) => on(h, 290, 20) && s > 0.12 && v > 0.55,
  turquoise: (h, s, v) => on(h, 150, 205) && s > 0.2 && v > 0.25, gold: (h, s, v) => on(h, 24, 62) && s > 0.3 && v > 0.45, brown: (h, s, v) => on(h, 0, 48) && s > 0.25 && v < 0.8,
  violet: (h, s, v) => on(h, 235, 325) && s > 0.12 && v > 0.2, navy: (h, s, v) => on(h, 195, 265) && s > 0.25 && v < 0.6,
  cream: (h, s, v) => on(h, 18, 75) && s > 0.03 && s < 0.45 && v > 0.75, beige: (h, s, v) => on(h, 18, 75) && s > 0.03 && s < 0.5 && v > 0.6,
  grey: (h, s, v) => s < 0.25 && v > 0.2 && v < 0.95, white: (h, s, v) => s < 0.12 && v > 0.88, black: (h, s, v) => v < 0.3,
};
const NAMES = Object.keys(NAMED), WORD = new RegExp(`\\b(${NAMES.join('|')})`, 'g');
/** What share of a PNG's points each of these colours can name. */
export function coloursOf(bytes) {
  const { data } = readPng(bytes), n = Object.fromEntries(NAMES.map((name) => [name, 0])); let all = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 100) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]], v = Math.max(r, g, b), d = v - Math.min(r, g, b); all += 1;
    const h = 60 * (!d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4); for (const name of NAMES) if (NAMED[name](h, v ? d / v : 0, v / 255)) n[name] += 1;
  }
  return Object.fromEntries(NAMES.map((name) => [name, n[name] / (all || 1)]));
}
/** The colours in somebody's words that the picture does not have. One point in a thousand is enough. */
export const strange = (words, shares) => [...new Set(words.toLowerCase().match(WORD) ?? [])].filter((name) => !(shares[name] >= 0.001));
