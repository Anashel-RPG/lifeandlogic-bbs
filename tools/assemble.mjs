// follows: need, shape, proof
// Joins what each area wrote on its own: the ways in, the stores, the planted faults, the names that the telemetry counts. Nobody edits the joined files.
//   node tools/assemble.mjs            writes them
//   node tools/assemble.mjs --check    says whether they are up to date
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const ROOT = join(import.meta.dirname, '..'), SRC = join(ROOT, 'workers/bbs/src'), check = process.argv.includes('--check'), quiet = process.argv.includes('--quiet');
const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8').replaceAll('\r\n', '\n') : ''), folders = (path) => readdirSync(path, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const old = [];
function put(path, text) {
  if (read(join(ROOT, path)) === text) return;
  old.push(path);
  if (!check) writeFileSync(join(ROOT, path), text);
}

// The table of the ways in is made by the code itself. The platform's own modules are played by empty ones, since nothing runs here.
const EMPTY = 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } } export class WorkerEntrypoint {} export class RpcTarget {} export const waitUntil = () => {}; export const env = {}; export const exports = {};';
const platform = { name: 'platform', setup(b) { b.onResolve({ filter: /^cloudflare:/ }, (a) => ({ path: a.path, namespace: 'platform' })); b.onLoad({ filter: /.*/, namespace: 'platform' }, () => ({ contents: EMPTY })); } };
const made = await build({ entryPoints: [join(SRC, 'index.ts')], bundle: true, format: 'esm', platform: 'node', write: false, plugins: [platform], logLevel: 'error', loader: { '.txt': 'text' } });
const worker = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].contents).toString('base64')}`);
const { door } = worker, classes = Object.keys(worker).filter((name) => typeof worker[name] === 'function').sort();
put('workers/bbs/doors.txt', `# Every way in of ll-bbs: address · class · right · count. Made by tools/assemble.mjs from the table of src/index.ts.\n${door.lines.join('\n')}\n`);

// The words that the listener of the telemetry may keep. A name that is not in this list is counted under « other » there.
const ways = door.lines.map((line) => line.split(' · ')[0]);
put('workers/telemetry/src/lists.json', `${JSON.stringify({ doors: [...ways, 'page', 'none'], classes }, null, 2)}\n`);

const stores = [read(join(SRC, 'stores.txt')), ...folders(SRC).map((area) => read(join(SRC, area, 'stores.txt')))].flatMap((text) => text.split('\n')).filter((l) => l.trim() && !l.startsWith('#'));
put('workers/bbs/stores.txt', `# where | kind | what it is | who reads it | how long | what an erase does with it\n${[...new Set(stores)].join('\n')}\n`);

const bites = folders(join(ROOT, 'test')).flatMap((area) => { const text = read(join(ROOT, 'test', area, 'bites.json')); return text ? JSON.parse(text) : []; });
put('test/bites.json', `[\n${bites.map((one) => `  ${JSON.stringify(one)}`).join(',\n')}\n]\n`);

// A planted fault proves nothing once its line has moved or changed.
const held = new Map(), textOf = (file) => { if (!held.has(file)) held.set(file, read(join(ROOT, file))); return held.get(file); };
const lost = bites.filter((one) => textOf(one.file).split(one.from).length !== 2);
for (const one of lost) console.error(`must be found once in ${one.file}: ${one.from.slice(0, 120)}   (${one.why})`);
if (lost.length) process.exitCode = 1;

if (check && old.length) { console.error(`run « node tools/assemble.mjs »: ${old.join(', ')}`); process.exit(1); }
if (!quiet) console.log(`${door.lines.length} ways in, ${stores.length} stores, ${bites.length} planted faults${old.length ? `. Written: ${old.join(', ')}` : ''}`);
