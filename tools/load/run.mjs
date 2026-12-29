// follows: proof, simple
// Measures the board with 100,000 members' worth of data, on Cloudflare's own runtime and on this computer. docs/capacity.md says what the figures mean.
//   node tools/load/run.mjs                      everything, in about an hour
//   node tools/load/run.mjs directory mail       some stores only: directory, conference, index, board, room, mail, readers, visitors
//   node tools/load/run.mjs people               the calls that real pages make, on the practice place
//   node tools/load/run.mjs bill                 the arithmetic alone, from the figures that figures.json holds
// `--keep` writes the figures in tools/load/figures.json, with the hour and the commit of each store. `--full` prints the statement that reads the most under each question.
// `--built` takes the pages of the last build, so that two measures can run at the same time.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bill } from './bill.mjs';

const ROOT = join(import.meta.dirname, '../..'), FIGURES = join(import.meta.dirname, 'figures.json'), STORES = ['directory', 'conference', 'index', 'board', 'room', 'mail', 'readers', 'visitors'];
const given = process.argv.slice(2), options = new Set(given.filter((a) => a.startsWith('--'))), names = given.filter((a) => !a.startsWith('--')), all = names.length === 0;
for (const name of names) if (![...STORES, 'people', 'bill'].includes(name)) { console.error(`« ${name} » is none of these: ${[...STORES, 'people', 'bill'].join(', ')}`); process.exit(2); }

const run = (list) => new Promise((done) => {
  const child = spawn(process.execPath, list, { cwd: ROOT, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' }, windowsHide: true });
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (b) => { out += b; });
  child.on('close', (code) => { done({ code: code ?? 1, out }); });
});
const git = (...list) => spawnSync('git', ['-c', 'core.fsmonitor=false', ...list], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
/** The run records its UTC start and short commit ID. The changed flag uses the tracked diff against HEAD under workers and hub-core only. */
const began = new Date().toISOString().slice(0, 16).replace('T', ' '), commit = git('rev-parse', '--short', 'HEAD').stdout?.trim() || 'no-commit';
const state = { began, commit, ...(git('diff', '--quiet', 'HEAD', '--', 'workers', 'hub-core').status && { changed: true }) };
const wide = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : String(n));

/** The lines that begin with « load: » hold the figures. Everything else is the runner's own talk. */
function read(out) {
  const found = { figure: [], store: [], fact: [] };
  for (const [, kind, text] of out.matchAll(/load:(figure|store|fact) (\{.*\})\s*$/gm)) found[kind].push(JSON.parse(text));
  return { figures: found.figure, stores: found.store, facts: found.fact };
}
function table(figures) {
  for (const store of new Set(figures.map((f) => f.store))) {
    console.log(`\n${store}\n| Question | Rows read | Rows written | Lines | Bytes | ms |\n|---|---:|---:|---:|---:|---:|`);
    for (const f of figures.filter((one) => one.store === store)) {
      console.log(`| ${f.ask} | ${wide(f.read)} | ${wide(f.written)} | ${wide(f.rows)} | ${wide(f.bytes)} | ${wide(f.ms)} |`);
      if (options.has('--full')) for (const m of f.most.slice(0, 2)) if (m.read > 500 || m.written > 50) {
        console.log(`    ${m.runs} × ${m.sql}\n      reads ${wide(m.read)}, writes ${wide(m.written)}, ${m.ms} ms${m.plan ? `\n      ${m.plan.join('\n      ')}` : ''}`);
      }
    }
  }
}

let failed = 0;
const fresh = { figures: [], stores: [], facts: [] }, files = (all ? STORES : names.filter((n) => STORES.includes(n))).map((n) => `test/load/${n}.load.ts`);
if (files.length) {
  const pages = options.has('--built') ? { code: 0 } : await run(['workers/bbs/build.mjs', '--without', 'a measure, and no release']);
  if (pages.code) { console.error(pages.out.slice(-3000)); process.exit(1); }
  // One file at a time, so that no store waits for another one while the clock runs.
  for (const file of files) {
    const { code, out } = await run(['node_modules/vitest/vitest.mjs', 'run', '--config', 'tools/load/settings.mts', file]), got = read(out);
    for (const key of Object.keys(fresh)) fresh[key].push(...got[key]);
    if (!code && !got.figures.length && !got.facts.length) { failed++; console.error(`${file} passed, and gave no figure:\n${out.slice(-2000)}`); }
    if (code) { failed++; console.error(`${file} failed:\n${out.replace(/^.*load:(figure|store|fact).*$/gm, '').replace(/\n{2,}/g, '\n').slice(-5000)}`); }
  }
}
if (all || names.includes('people')) {
  const { code, out } = await run(['tools/load/people.mjs']), got = read(out);
  for (const key of Object.keys(fresh)) fresh[key].push(...got[key]);
  if (code) { failed++; console.error(`people.mjs failed:\n${out.slice(-5000)}`); }
}
table(fresh.figures);
for (const s of fresh.stores) console.log(`\n${s.store}: ${wide(s.bytes)} bytes on disk`);
for (const f of fresh.facts) console.log(`\n${JSON.stringify(f)}`);

const stores = new Set([...fresh.figures, ...fresh.stores, ...fresh.facts].map((f) => f.store));
// A store that is not measured this time keeps its figures, with the hour and the commit that gave them. They are read now, because another run may have ended meanwhile.
const held = existsSync(FIGURES) ? JSON.parse(readFileSync(FIGURES, 'utf8')) : { figures: [], stores: [], facts: [] };
const kept = { measured: { ...held.measured, ...Object.fromEntries([...stores].map((name) => [name, state])) } };
for (const key of Object.keys(fresh)) kept[key] = [...held[key].filter((f) => !stores.has(f.store)), ...fresh[key]];
if (options.has('--keep') && !failed) writeFileSync(FIGURES, `${JSON.stringify(kept, null, 1)}\n`);
if (all || names.includes('bill')) bill(kept);
process.exitCode = failed ? 1 : 0;
