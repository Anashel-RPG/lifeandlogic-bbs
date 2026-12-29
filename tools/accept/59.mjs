// follows: proof
// 59 · Types, tests and the one check, all at zero. Each table, each bucket and each door of the code has its line, and each Worker has its card.
// Red when: a class takes one more table in its STEPS and stores.txt stays as it was, or a door joins the table of src/index.ts and doors.txt does not have it.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { ROOT, program } from './kit.mjs';
export const line = 59, place = 'code', needs = [], letters = {}, after = [], minutes = 15, heavy = true;

export async function run(t) {
  const codes = {}, last = (out) => out.trim().split('\n').filter((l) => l.trim()).at(-1)?.trim().slice(0, 140) ?? '';
  for (const [name, list] of [['types', ['run', 'types']], ['tests', ['test']], ['check', ['run', 'check', ...(t.head ? ['--', '--commit', t.head] : [])]]]) {
    const { code, out } = await program('npm', list, { minutes: 20, env: { CI: '1', NODE_NO_WARNINGS: '1' } }); codes[name] = code; t.figures.codes = codes;
    t.same(code, 0, `${name}: exit code 0, « ${last(out)} »`);
    if (name === 'tests') {
      const [, passed] = /Tests\s+.*?(\d+) passed/.exec(out) ?? []; t.must(Number(passed) > 100, `${passed} tests passed, and a finished board has more than that`);
      t.must(!/Tests\s+.*(skipped|todo|failed)/.test(out), 'none is skipped, left for later or failed');
    }
    if (name === 'check') t.must(/^passed · commit [\da-f]{12} · rules, card, types, tests, dry build$/.test(last(out)), 'the check read the whole commit: rules, card, types, tests and a dry build');
  }
  const { projectAt } = await import('../../hub-core/check/cards.mjs'), all = { tables: 0, buckets: 0, doors: 0 };
  const workers = readdirSync(join(ROOT, 'workers'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const lines = (path) => (existsSync(path) ? readFileSync(path, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')) : []);
  for (const w of workers) {
    const folder = join(ROOT, 'workers', w), code = await codeOf(folder), { configs: [set] } = projectAt(folder),
      stores = lines(join(folder, 'stores.txt')).map((l) => l.split('|')[0].trim());
    const own = (set.durable_objects?.bindings ?? []).filter((b) => !b.script_name).map((b) => b.class_name);
    t.same(own.filter((name) => typeof code[name] !== 'function'), [], `${w}: each class of its settings is in its code`);
    const tables = Object.entries(code).flatMap(([name, c]) => (c?.STEPS ?? []).flatMap((step) => tablesIn(step.sql).map((table) => `${name}.${table}`)));
    const written = readdirSync(join(folder, 'src'), { recursive: true }).filter((f) => `${f}`.endsWith('.ts')).flatMap((f) => tablesIn(readFileSync(join(folder, 'src', `${f}`), 'utf8')));
    t.same(written.filter((name) => !tables.some((one) => one.endsWith(`.${name}`))), [], `${w}: a table is made by the numbered steps of its class only`);
    t.same(tables.filter((name) => !stores.includes(name)), [], `${w}: each of its ${tables.length} tables has its line in stores.txt`);
    const buckets = (set.r2_buckets ?? []).map((b) => b.bucket_name);
    t.same(buckets.filter((name) => !stores.some((where) => where.startsWith(`${name}/`))), [], `${w}: each of its ${buckets.length} buckets too`);
    const doors = lines(join(folder, 'doors.txt')), real = code.door?.lines;
    if (real) t.same([real.filter((l) => !doors.includes(l)), doors.filter((l) => !real.includes(l))], [[], []], `${w}: each of its ${real.length} doors has its line in doors.txt`);
    else t.must(set.workers_dev === false && !set.routes?.length && !set.route && !doors.length, `${w}: it has no address, so no door`);
    t.same(JSON.parse(readFileSync(join(folder, 'pattern.json'), 'utf8')).worker, set.name, `${w} has its card`);
    all.tables += tables.length; all.buckets += buckets.length; all.doors += doors.length;
  }
  t.must(workers.length === 3 && all.tables > 50 && all.buckets === 2 && all.doors > 100, `the three Workers were read: ${all.tables} tables, ${all.buckets} buckets, ${all.doors} doors`);
  const { code, out } = await program('npm', ['run', 'card'], { minutes: 5 }); t.same(code, 0, `each card says what the code does: « ${last(out)} »`);
  return `types 0, tests 0, check 0. ${all.tables} tables, ${all.buckets} buckets and ${all.doors} doors have their line, and ${workers.length} Workers have their card`;
}
const tablesIn = (text) => [...`${text}`.matchAll(/CREATE (?:VIRTUAL )?TABLE (?:IF NOT EXISTS )?"?(\w+)/g)].map((m) => m[1]);
/** What a Worker is made of, read in its code: its classes with their steps, and its table of doors. Empty modules play the platform, since nothing runs here. */
const EMPTY = 'export class DurableObject {} export class WorkerEntrypoint {} export class RpcTarget {} export const waitUntil = () => {}; export const env = {};';
const platform = { name: 'platform', setup(b) {
  b.onResolve({ filter: /^cloudflare:/ }, ({ path }) => ({ path, namespace: 'platform' })); b.onLoad({ filter: /.*/, namespace: 'platform' }, () => ({ contents: EMPTY }));
} };
async function codeOf(folder) {
  const { outputFiles: [made] } = await build({ entryPoints: [join(folder, 'src/index.ts')], bundle: true, format: 'esm', platform: 'node', write: false, plugins: [platform], logLevel: 'error',
    loader: { '.txt': 'text' } });
  return import(`data:text/javascript;base64,${Buffer.from(made.contents).toString('base64')}`);
}
