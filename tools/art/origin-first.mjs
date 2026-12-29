// follows: proof
// The first pictures of each set, 59 in all, cut again out of the sheets that an image model drew for us, then compared with what we publish.
//   node tools/art/origin-first.mjs <folder of the sheets> [--write]
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const [folder, how] = process.argv.slice(2), HERE = import.meta.dirname, ICONS = join(HERE, '../../workers/bbs/art/icons');
const { first } = JSON.parse(readFileSync(join(HERE, 'cuts.json'), 'utf8'));
let same = 0, near = 0; const other = [];
for (const { sheet, set, boxes } of first) {
  const file = readdirSync(folder).filter((f) => f.startsWith(`${sheet}-`) && f.endsWith('.jpg'));
  if (file.length !== 1) throw new Error(`sheet ${sheet}: ${file.length} files`);
  for (const [role, [left, top, width, height]] of Object.entries(boxes)) {
    const raw = await sharp(join(folder, file[0])).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer(), next = [];
    // Only the white that touches the border goes. The white inside a drawing stays.
    const clear = (i) => { const p = i * 4; if (raw[p + 3] && Math.min(raw[p], raw[p + 1], raw[p + 2]) >= 207) { raw[p + 3] = 0; next.push(i); } };
    for (let x = 0; x < width; x++) { clear(x); clear(x + width * (height - 1)); }
    for (let y = 0; y < height; y++) { clear(y * width); clear(y * width + width - 1); }
    while (next.length) { const i = next.pop(); if (i % width) clear(i - 1); if (i % width !== width - 1) clear(i + 1); if (i >= width) clear(i - width);
      if (i < width * (height - 1)) clear(i + width); }
    const made = await sharp(raw, { raw: { width, height, channels: 4 } }).resize(96, 96, { fit: 'contain', background: '#00000000' }).raw().toBuffer();
    for (let i = 0; i < made.length; i += 4) if (!made[i + 3]) made.fill(0, i, i + 3);
    const path = join(ICONS, set, `${role}.png`);
    if (how === '--write') { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, await sharp(made, { raw: { width: 96, height: 96,
      channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()); }
    const ours = await sharp(path).ensureAlpha().raw().toBuffer();
    let most = 0, points = 0; for (let i = 0; i < made.length; i++) { const d = Math.abs(made[i] - ours[i]); if (d) { points++; most = Math.max(most, d); } }
    if (!most) same++; else if (most <= 16 && points < 400) { near++; other.push(`${set}/${role} (${points} values, ${most} of 255 at most)`);
      } else { other.push(`${set}/${role} DIFFERENT`); process.exitCode = 1; }
  }
}
console.log(`The same, point for point: ${same} of ${same + near + other.length}. Almost the same, because the library that makes them smaller has changed: ${near}`, other.join(', '));
