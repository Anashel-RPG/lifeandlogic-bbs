// follows: simple, proof
// Compares the page with the model, pixel for pixel: 24 scenes × 3 looks at 960 × 680, scale 1, a new profile for each picture and a clock that does not move.
// The model is the first drawing of the board, made before the code. It is not in this repository, so this comparison does not run on a copy of it.
//   node tools/pixel.mjs model  --private <folder>                    the model with itself, twice
//   node tools/pixel.mjs sheets --private <folder>                    the model's nodes dressed with our style sheets
//   node tools/pixel.mjs page   --private <folder> --page <address>   the real page of the practice place. {look} and {scene} stand in the address
// Options: --scene mail,read · --look office · --out <folder> · --library <file> · --only-faults · --takes <n>
//   --computed (sheets only: says which value differs, node by node) · --contrast (says which text a person reads badly)
// The explained differences are in tools/pixel/reasons.json. <folder> holds model/, redrawn/ (the scenes that no longer follow the model) and settings/model-names.json, and the pictures are written in <folder>/pixel/<way>.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hidden, profile, settled, shoot } from './pixel/browser.mjs';
import { compare, faultsOf, mostOf, reasonsFor, redrawnOf } from './pixel/compare.mjs';
import { computed, unlike } from './pixel/computed.mjs';
import { measure } from './pixel/measure.mjs';
import { LOOKS, SCENES, SIZE, copyModel, sceneOf, serve } from './pixel/model.mjs';
import { readPng, writePng } from './pixel/png.mjs';
import { sheets } from './pixel/sheets.mjs';
import { dressed, snapshot } from './pixel/snapshot.mjs';

const HERE = import.meta.dirname, ROOT = join(HERE, '..'), args = process.argv.slice(2), way = args.shift();
const say = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]; }, has = (name) => args.includes(`--${name}`);
const own = say('private') ?? process.env.BBS_PRIVATE, address = say('page');
if (!['model', 'sheets', 'page'].includes(way) || !own || (way === 'page' && !address)) {
  console.log(readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 9).map((l) => l.slice(3)).join('\n')); process.exit(2);
}
const pick = (name, all) => { const list = say(name)?.split(',') ?? all, no = list.find((x) => !all.includes(x)); if (no) throw new Error(`no ${name} « ${no} »`); return list; };
const scenes = pick('scene', SCENES), looks = pick('look', LOOKS), out = say('out') ?? join(own, 'pixel', way);
// The list explains the real page. Our sheets alone must need no explanation, unless a line says « sheets ».
const reasons = JSON.parse(readFileSync(join(HERE, 'pixel/reasons.json'), 'utf8')).filter((r) => way === 'page' || r.sheets === true);
const wrong = faultsOf(reasons, SCENES, LOOKS, SIZE);
if (wrong.length) { console.log(`reasons.json:\n${wrong.join('\n')}`); process.exit(2); }

const place = mkdtempSync(join(tmpdir(), 'pixel-')), pages = new Map();
const drawn = copyModel(join(own, 'model'), join(place, 'model'), join(own, 'settings/model-names.json'), say('library'));
const weight = way === 'sheets' ? await sheets(ROOT, join(place, 'made'), { font: join(place, 'model/prototype', readdirSync(join(place,
  'model/prototype')).find((n) => n.endsWith('.woff2')) ?? '') }) : null;
const { base, close } = await serve({ '/model/': join(place, 'model'), '/code/': ROOT, '/made/': join(place, 'made') }, pages);
let browser = hidden(), falls = 0;
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
/** The ring of the focus is proved by the sampler. A scene opens without it on both sides: the model never moves the focus, and the board does for a person who types. */
const calm = (page) => page.evaluate(async () => { document.activeElement?.blur(); for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done)); });
const seen = async (url, more) => {
  const one = await profile(await browser);
  try { await one.page.goto(url); await settled(one.page); await calm(one.page); return await more(one); } finally { await one.close(); }
};

const lines = [], notes = [], TAKES = Number(say('takes') ?? 8);
async function once(scene, look) {
  const name = `${scene}-${look}`, said = [], first = await seen(sceneOf(base, drawn, scene, look), async (one) => {
    if (one.said.length) said.push(`model ${name}: ${one.said.join(' | ')}`);
    return { png: await shoot(one.page), html: way === 'sheets' && await snapshot(one.page, look), values: has('computed') && await computed(one.page) };
  });
  let url = sceneOf(base, drawn, scene, look);
  if (way === 'sheets') { url = `/shot/${name}`; pages.set(url, { html: dressed(first.html), strict: true }); url = base + url; }
  if (way === 'page') url = address.replaceAll('{look}', look).replaceAll('{scene}', scene);
  const second = await seen(url, async (one) => {
    if (one.said.length) said.push(`${way} ${name}: ${one.said.join(' | ')}`);
    if (has('contrast')) for (const l of await one.page.evaluate(measure, { finger: false })) if (l.startsWith('contrast')) said.push(`${look}: ${l}`);
    return { png: await shoot(one.page), values: has('computed') && await computed(one.page) };
  });
  // Without its own picture, the scene is compared with the model, and the difference is a fault.
  const again = way === 'page' && redrawnOf(reasons, scene) !== null, kept = join(own, 'redrawn', `${name}.png`);
  if (again && existsSync(kept)) first.png = readFileSync(kept); else if (again) said.push(`${name}: its own picture is missing, ${kept}`);
  const mine = again ? [] : reasonsFor(reasons, scene, look), got = compare(readPng(first.png), readPng(second.png), mine.map((r) => r.rect));
  if (first.values) for (const l of unlike(first.values, second.values)) said.push(`${name}: ${l}`);
  return { name, first, second, said, got, line: { scene, look, different: got.different, outside: got.outside, covered: got.covered, reasons: mine.length, box: got.box } };
}
/** A browser that dies or that answers too late, on a computer with too much to do, is started again. Another fault stops the run. */
async function kept(scene, look) {
  const mine = browser;
  try { return await once(scene, look); } catch (e) {
    if (((await mine).isConnected() && e.name !== 'TimeoutError' && !/crashed/.test(e.message)) || falls > 5) throw e;
    if (browser === mine) { falls++; browser = hidden(); void (await mine).close().catch(() => {}); }
    return kept(scene, look);
  }
}
/** The model against itself is not always the same, because the player of the browser fades. So a pair with a fault is taken again, both sides,
    and only what comes back each time is a fault. The line keeps the number of takes, and the tool prints it. */
async function pair(scene, look) {
  let one; for (let takes = 1; takes <= TAKES; takes++) { const now = await kept(scene, look); if (!one || now.got.outside < one.got.outside) one = now; one.line.takes = takes;
    if (!now.got.outside) break; }
  writeFileSync(join(out, `${one.name}.model.png`), one.first.png); writeFileSync(join(out, `${one.name}.png`), one.second.png);
  if (one.got.different) writeFileSync(join(out, `${one.name}.difference.png`), writePng(one.got.picture));
  notes.push(...one.said); lines.push(one.line);
}
const todo = scenes.flatMap((scene) => looks.map((look) => [scene, look]));
try { await Promise.all(Array.from({ length: 4 }, async () => { for (let one; (one = todo.shift());) await pair(...one); })); }
finally { await (await browser).close(); close(); if (existsSync(place)) rmSync(place, { recursive: true, force: true }); }

lines.sort((a, b) => SCENES.indexOf(a.scene) - SCENES.indexOf(b.scene) || a.look.localeCompare(b.look));
for (const l of lines) if (l.outside || !has('only-faults')) {
  const where = l.box ? `, between ${l.box.slice(0, 2)} and ${l.box.slice(2)}` : '';
  const why = `${l.different - l.outside} explained by ${l.reasons} reasons over ${(l.covered * 100).toFixed(1)} % of the picture`;
  console.log(`${l.outside ? 'FAULT' : 'same '} ${l.scene.padEnd(10)} ${l.look.padEnd(8)} ${String(l.outside).padStart(6)} pixels unexplained, ${why}${where}`);
}
if (notes.length) console.log(`\n${[...new Set(notes)].slice(0, 200).join('\n')}`);
writeFileSync(join(out, 'result.json'), `${JSON.stringify(lines, null, 1)}\n`);
if (weight) console.log(`\nThe style sheets: ${weight.plain} bytes, ${weight.small} after gzip`);
const again = lines.filter((l) => l.takes > 1); if (again.length) console.log(`\nTaken more than once: ${again.map((l) => `${l.scene}-${l.look} (${l.takes})`).join(', ')}`);
// A list that covers a scene explains nothing: each scene has the most that its explained places may cover.
const wide = lines.filter((l) => l.covered > mostOf(reasons, l.scene));
for (const l of wide) console.log(`\nFAULT ${l.scene} ${l.look}: the explained places cover ${(l.covered * 100).toFixed(1)} %, and ${mostOf(reasons, l.scene) * 100} % is the most`);
const faults = lines.filter((l) => l.outside).length;
console.log(`\n${lines.length} pairs, ${lines.length - faults} the same, ${faults} with a fault, ${lines.reduce((n, l) => n + l.outside, 0)} unexplained pixels. Pictures: ${out}`);
process.exitCode = faults || wide.length ? 1 : 0;
