// follows: proof
// This checks pictures and fonts in workers/bbs/art. The User Guide has separate assets. Only --write updates the recorded digests.
//   node tools/art/check.mjs                      sizes, digests, sets, written data, and the letters
//   node tools/art/check.mjs --list               also prints each file with its size and its digest
//   node tools/art/check.mjs --write              writes tools/art/digests.json after a change that you wanted
//   node tools/art/check.mjs --words words.json   also looks for the words of a private list: { "names": [], "marks": [] }
//   node tools/art/check.mjs --font old.woff2 --model <folder>
//        also compares with an earlier font, and with an earlier set of pictures, point by point in a hidden Chrome
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import sharp from 'sharp';
import { ROLES } from '../../workers/bbs/art/roles.ts';
import { open, serve } from './chrome.mjs';

const HERE = import.meta.dirname, ROOT = join(HERE, '../..'), ART = join(ROOT, 'workers/bbs/art'), DIGESTS = join(HERE, 'digests.json');
const SETS = ['workshop', 'enamel', 'deepspace', 'sodapop', 'commands'], SIDE = 96;
/** The size that each other picture must have. */
const SIZES = {
  'mark-16.png': [16, 16], 'mark-32.png': [32, 32], 'mark-192.png': [192, 192], 'apple-touch-icon.png': [180, 180], 'social.jpg': [1200, 630], 'letter.jpg': [1120, 480],
  'splash/harbour.jpg': [1536, 1152], 'splash/harbour.webp': [1536, 1152], 'splash/harbour-small.webp': [768, 576],
};
/** These two came from the image model with a signed record. They have no written data now: tools/art/bare.py takes it out. */
const BARE = ['splash/harbour.jpg', 'tools/art/lighthouses.jpg'];
/** The pictures of the first set that we drew again later. */
const DRAWN_AGAIN = [
  'account', 'administrator', 'application', 'arrange', 'background', 'designer', 'find-users', 'guest', 'interface', 'local', 'logoff', 'mark', 'media-save', 'moderation',
  'palette', 'personal-list', 'preferences', 'priority', 'register', 'remote', 'reply-sender', 'service-hours', 'shortcut', 'task-urgent', 'urgent', 'user',
];
const given = (name) => { const at = process.argv.indexOf(name); return at < 0 ? '' : process.argv[at + 1] ?? ''; };
const faults = [], fault = (text) => faults.push(text), digest = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 24);

/** For PNG files the check flags unexpected chunks. For other formats it scans runs of at least six printable ASCII characters. */
function written(path, bytes) {
  if (BARE.includes(path)) {
    for (let at = 2; bytes[at + 1] !== 0xDA && at + 4 < bytes.length; at += 2 + bytes.readUInt16BE(at + 2))
      if ((bytes[at + 1] & 0xF0) === 0xE0 || bytes[at + 1] === 0xFE) fault(`${path} has written data`);
  }
  if (!path.endsWith('.png')) return (bytes.toString('latin1').match(/[\x20-\x7e]{6,}/g) ?? []).join('\n');
  const parts = [];
  for (let at = 8; at + 8 <= bytes.length;) { const size = bytes.readUInt32BE(at), kind = bytes.toString('latin1', at + 4, at + 8);
    if (!['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND', 'pHYs'].includes(kind)) parts.push(kind); at += 12 + size; }
  if (parts.length) fault(`${path} has written data: ${parts}`);
  return '';
}

const files = readdirSync(ART, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(ART, join(e.parentPath, e.name)).replaceAll('\\', '/')).sort();
const words = given('--words') ? JSON.parse(readFileSync(given('--words'), 'utf8')) : null, forbidden = words ? [...words.names, ...words.marks].map((w) => w.toLowerCase()) : [];
const refuse = (text, where) => { for (const w of forbidden) if (text.toLowerCase().includes(w)) fault(`${where} contains a word of the private list (${w.length} letters)`); };
const groups = {}, texts = readdirSync(HERE).filter((name) => /\.(py|mjs|json|md|jpg)$/.test(name));

// 1. Each picture: its size, its digest, its written data, its name.
for (const path of files) {
  const bytes = readFileSync(join(ART, path)), mark = digest(bytes), folder = /^icons\/[^/]+/.exec(path)?.[0], picture = /\.(png|jpg|webp)$/.test(path);
  const { width = 0, height = 0 } = picture ? await sharp(bytes).metadata() : {}, wanted = folder ? [SIDE, SIDE] : SIZES[path];
  if (picture && !wanted) fault(`${path} is not in the list of pictures`); else if (picture && (width !== wanted[0] || height !== wanted[1])) fault(`${path} is ${width} × ${height}`);
  if (process.argv.includes('--list')) console.log(`${path}\t${picture ? `${width}×${height}\t` : ''}${bytes.length}\t${mark}`);
  refuse(path, 'a file name'); refuse(written(path, bytes), path);
  const g = groups[folder ?? path] ??= { files: 0, bytes: 0, all: [] }; g.files += 1; g.bytes += bytes.length; g.all.push(`${path} ${mark}`);
}
for (const name of texts) { refuse(name, 'a file name'); refuse(readFileSync(join(HERE, name), 'latin1'), `tools/art/${name}`); }
written(BARE[1], readFileSync(join(ROOT, BARE[1])));
for (const path of Object.keys(SIZES)) if (!files.includes(path)) fault(`${path} is missing`);
const now = Object.fromEntries(Object.entries(groups).map(([name, g]) => [name, { files: g.files, bytes: g.bytes, digest: digest(g.all.join('\n')) }]));
if (process.argv.includes('--write')) writeFileSync(DIGESTS, `${JSON.stringify(now, null, 1)}\n`);
const kept = existsSync(DIGESTS) ? JSON.parse(readFileSync(DIGESTS, 'utf8')) : {};
for (const name of new Set([...Object.keys(kept), ...Object.keys(now)])) if (kept[name]?.digest !== now[name]?.digest) fault(`${name} is not the one of digests.json`);

// 2. Each set has each role, and nothing else.
const keys = ROLES.map((r) => r.key);
if (new Set(keys).size !== keys.length || new Set(ROLES.map((r) => r.label)).size !== keys.length) fault('a key or a label is there twice');
for (const set of SETS) { const has = files.filter((f) => f.startsWith(`icons/${set}/`)).map((f) => f.split('/')[2]), want = keys.map((k) => `${k}.png`);
  for (const f of has) if (!want.includes(f)) fault(`${set}/${f} has no role`); for (const f of want) if (!has.includes(f)) fault(`${set}/${f} is missing`); }
if (files.some((f) => f.startsWith('icons/') && !SETS.includes(f.split('/')[1]))) fault('a sixth set');
console.log(`${files.length} files, ${keys.length} roles in ${SETS.length} sets. Private list read: ${words ? `${forbidden.length} words` : 'no'}`);

// 3. The letters, the drawings made of two others, the sign.
for (const [name, ...more] of [['face.py', ...(given('--font') ? [given('--font')] : [])], ['icons.py'], ['lighthouses.py']]) {
  const r = spawnSync(process.env.PYTHON ?? 'python', ['-I', '-B', join(HERE, name), '--check', ...more], { encoding: 'utf8', windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf8' } });
  console.log((r.stdout || r.stderr || `${r.error}`).trim()); if (name === 'face.py') refuse(r.stdout ?? '', 'the font'); if (r.status !== 0) fault(`${name} --check`);
}

// 4. The same points on the screen as the earlier pictures and letters.
if (given('--model')) await screen(given('--model'), given('--font'));
async function screen(model, font) {
  const both = keys.filter((k) => existsSync(join(model, `${k}.png`)));
  console.log(`${both.length} roles have an earlier picture of the same name. No earlier one: ${keys.filter((k) => !both.includes(k)).join(' ')}`);
  const place = { '/new/': join(ART, 'icons/workshop'), '/old/': model, '/page/': (path) => page(path), ...(font ? { '/font/old': () => ({ type: 'font/woff2',
    body: readFileSync(font) }) } : {}), '/font/new': () => ({ type: 'font/woff2', body: readFileSync(join(ART, 'font/harbour-system.woff2')) }) };
  const page = (path) => {
    const [, , what, when, size] = path.split('/'), at = (i) => `left:${(i % 20) * 60 + 4}px;top:${Math.floor(i / 20) * 60 + 4}px`;
    const text = ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789 : . , \' ’ ‘ ! ? - • · / ( ) & …', 'File Edit Message Conference Service View Help'];
    const icons = () => both.map((k, i) => `<img style="${at(i)};width:${size}px;height:${size}px" src="/${when}/${k}.png">`).join('');
    const letters = () => text.map((t) => `<p>${t.replace('&', '&amp;')}</p>`).join('');
    const css = `@font-face{font-family:F;src:url(/font/${when})}body{margin:0;background:#ccc}img{position:absolute}p{margin:4px;font:${size}px/1.3 F,serif;-webkit-font-smoothing:none}`;
    return { type: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><style>${css}</style>${what === 'icons' ? icons() : letters()}` };
  };
  const server = await serve(place), points = async (p, path) => { await p.go(server.url + path); return sharp(await p.picture()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); };
  try {
    for (const scale of [1, 2]) {
      const p = await open({ width: 1210, height: 970, scale });
      try {
        for (const size of [48, 21, 19]) {
          const a = await points(p, `/page/icons/old/${size}`), b = await points(p, `/page/icons/new/${size}`), other = new Set(), { width } = a.info;
          for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) { const n = Math.floor(i / 3), x = (n % width) / scale, y = Math.floor(n / width) / scale;
            other.add(both[Math.floor((y - 4) / 60) * 20 + Math.floor((x - 4) / 60)]); }
          const surprise = [...other].filter((k) => !DRAWN_AGAIN.includes(k));
          console.log(`Chrome, icons at ${size} px, scale ${scale}: ${both.length - other.size} of ${both.length} the same. Others: ${[...other].sort().join(' ')}`);
          if (surprise.length) fault(`at ${size} px: ${surprise}`);
        }
        if (font) for (const size of [14, 28]) { const [a, b] = [await points(p, `/page/text/old/${size}`), await points(p, `/page/text/new/${size}`)], same = a.data.equals(b.data);
          console.log(`Chrome, letters at ${size} px, scale ${scale}: ${same ? 'the same' : 'different'}`); if (!same) fault(`letters at ${size} px`); }
      } finally { await p.stop(); }
    }
  } finally { await server.stop(); }
}
for (const f of faults) console.log(`FAULT ${f}`);
console.log(faults.length ? `${faults.length} faults` : 'PASS');
process.exitCode = faults.length ? 1 : 0;
