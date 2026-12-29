// follows: proof, simple, place
// The full run checks ACCEPT.md on the live board and in practice. Independent scripts can overlap.
//   node tools/accept.mjs --live --fresh --private <folder>     the whole proof
// Exit 0 requires a fresh live run that passes all 78 required lines, any extra lines, all six figures and cleanup. Partial runs and rehearsals exit with 1.
//   --only 12,13        these lines alone
//   --practice          the part that is proved in the practice place, alone
//   --rehearse          every line, with a practice board in the place of the live address
//   --at <address>      a board that already runs on this computer, in the place of the one that a rehearsal starts
//   --from <folder>     shows again what an earlier run passed on this same commit, in place of doing it. Its rows say « replayed », and no figure counts them
// Red when: ACCEPT.md lacks a line, a script is missing, a result was not made by this run, or a line makes more conferences than its header says.
// The private folder holds ACCEPT.md, accept/live.json { site, people: { a, b, c: { email } } }, scan/names.txt, samples/,
// settings/model-names.json, records/ and accept/<run>/.
// A letter of the live board: the run writes accept/wants/<id>.json and prints « WANTS <id> … », then waits for accept/links/<id>.json, ten minutes at most.
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Fault, Place, Turn, git, same } from './accept/kit.mjs';
import { finish } from './accept/last.mjs';
import { MOST, jobsOf, lettersOf, makesOf, minutesOf, runAll, scripts } from './accept/order.mjs';
import { LINES, PRINT, Record, figureText, figuresOf, readLines, rowText, rowsOf } from './accept/table.mjs';

const args = process.argv.slice(2), has = (name) => args.includes(`--${name}`),
  value = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]; };
const usage = (why) => {
  console.log(`${why}\n  node tools/accept.mjs --live --fresh --private <folder>\n  node tools/accept.mjs --practice|--rehearse [--at <address>] [--only 12,13] [--from <folder>] --private <folder>`);
  process.exit(2); };
const KNOWN = new Set(['live', 'fresh', 'private', 'only', 'practice', 'rehearse', 'at', 'from']), odd = args.find((a) => a.startsWith('--') && !KNOWN.has(a.slice(2)));
if (odd) usage(`${odd} is not known.`);
const given = value('private') ?? process.env.BBS_PRIVATE; if (!given || !existsSync(given)) usage('--private names the private folder.');
if ([has('live'), has('practice'), has('rehearse')].filter(Boolean).length !== 1) usage('Choose one of --live, --practice and --rehearse.');
if (has('fresh') && has('from')) usage('--fresh uses no earlier result, so it does not go with --from.');
if (has('at') && has('live')) usage('--at goes with a rehearsal: the live address is in the private folder.');

const folder = resolve(given), text = join(folder, 'ACCEPT.md'); if (!existsSync(text)) usage('ACCEPT.md is not in the private folder.');
// The folder of a run has the second of its start as its name. A run that finds it taken by another one starts a moment later.
mkdirSync(join(folder, 'accept'), { recursive: true }); let started = null, run = '', out = '';
while (!run) { started = new Date(); const name = started.toISOString().replace(/[-:]/g, '').slice(0, 15); out = join(folder, 'accept', name);
  try { mkdirSync(out); run = name; } catch (e) { if (e.code !== 'EEXIST') throw e; await new Promise((go) => { setTimeout(go, 300); }); } }
const record = new Record(out),
  say = (line) => console.log(`${new Date().toISOString().slice(11, 19)}  ${line}`);
const { numbers, wrong, print } = readLines(text); console.log(`${print}  the lines 1 to 64 of ACCEPT.md${print === PRINT ? '' : `\nWRONG: they must give ${PRINT}`}`);
for (const [n, why] of wrong) console.log(`WRONG: line ${n}. ${why}.`);

const only = value('only')?.split(',').map(Number), strange = only?.find((n) => !numbers.includes(n)); if (strange !== undefined) usage(`There is no line ${strange}.`);
const head = await git('rev-parse', 'HEAD').catch(() => null), all = await scripts(numbers), whole = has('live') && !only, proof = whole && has('fresh') && !has('from');
for (const [n, fault] of wrong) all.set(n, { line: n, fault });
const kept = value('from') ? Record.passed(resolve(value('from')), head) : [],
  jobs = jobsOf(all, { practice: has('practice') }).filter((j) => (!only || only.includes(j.line)) && !kept.some((k) => k.line === j.line && k.where === j.where));
const letters = has('live') ? lettersOf(jobs) : 0, makes = makesOf(jobs), much = Object.entries(makes).find(([, n]) => n > MOST);
console.log(`run ${run} · commit ${head?.slice(0, 10) ?? 'unknown'} · ${numbers.length} lines in the file, ${jobs.length} parts to prove now${kept.length
  ? `, ${kept.length} replayed from an earlier run, which proves nothing` : ''} · letters to open: ${letters}, 29 at most · conferences to make: ${Object.entries(makes)
  .map(([who, n]) => `${who.toUpperCase()} ${n}`).join(', ') || 'none'}, ${MOST} at most for one person · about ${await minutesOf(jobs)} minutes`);
record.write('run.json', { run, started, args, head, print, letters, lines: numbers.length }); const results = kept.map((k) => ({ ...k, kept: true }));
for (const k of results) record.line(k);
if (letters > 29) usage(`This run would ask ${letters} letters, and the limit is 29.`);
if (much) usage(`${much[0].toUpperCase()} would make ${much[1]} conferences, and the board allows ${MOST} a day to one person.`);

// The place where the live lines are done. It opens at the first line that needs it, once.
const profiles = has('fresh') || !has('live') ? join(out, 'profiles', 'people') : join(folder, 'accept/profiles'); let main = null;
const place = () => (main ??= Place.open(has('live') ? 'live' : 'practice', { folder, run, say, at: value('at'), profiles }));

/** Proves one line in one place, and writes what came of it. It never throws. */
async function prove(job) {
  const { line, where } = job, start = new Date(), row = { line, where, run, head, started: start, passed: false, commit: null }; record.line({ ...row, state: 'running' });
  let turn = null, alarm, here = null; const made = (who) => here?.made.by[who] ?? 0;
  try {
    if (job.fault) throw new Fault(job.fault);
    here = where === 'live' || (where === 'record' && has('live')) ? await place() : null; const had = Object.fromEntries((job.needs ?? []).map((who) => [who, made(who)]));
    row.commit = where === 'live' ? await here.commit() : head;
    if (whole && where === 'live' && !same(row.commit, head))
      throw new Fault(`the live address runs the commit ${row.commit.slice(0, 10)}, and this one is ${head?.slice(0, 10)}`);
    if (where === 'live' && same(row.commit, head)) row.commit = head;
    turn = new Turn({ line, where, place: here, at: value('at'), folder, run, out, head, say, settings: main ? (await main).settings : undefined });
    const most = (Math.max(10, (job.minutes ?? 1) * 5) + 11 * Object.values(job.letters ?? {}).reduce((a, b) => a + b, 0)) * 60_000,
      late = new Promise((_, no) => { alarm = setTimeout(() => no(new Fault(`it did not end in ${most / 60_000} minutes`)), most); });
    const said = await Promise.race([job.run(turn), late]), broken = turn.broken();
    if (broken.length) throw new Fault(`not true: no page of this line broke. Found ${broken.length}: ${broken.slice(0, 3).join(' · ').slice(0, 500)}`);
    if (!turn.truths.length) throw new Fault('the script found nothing true and nothing false');
    for (const [who, before] of Object.entries(had)) if (made(who) - before > (job.makes?.[who] ?? 0))
      throw new Fault(`${who.toUpperCase()} made ${made(who) - before} conferences here, and the header of the script says ${job.makes?.[who] ?? 0}`);
    row.passed = true; row.said = said;
  } catch (error) {
    row.said = error instanceof Fault ? error.message : `${error?.name ?? 'Error'}: ${String(error?.message ?? error).split('\n').slice(0, 3).join(' ')}`;
    row.stack = error instanceof Fault ? undefined : String(error?.stack ?? '').split('\n').filter((l) => /^\s+at /.test(l)).slice(0, 4).map((l) => l.trim().replace(/\(?file:.*\/tools\//, '(tools/'));
  }
  clearTimeout(alarm); await turn?.end(!row.passed).catch(() => {});
  Object.assign(row, { ended: new Date(), seconds: Math.round((Date.now() - start) / 1000), truths: turn?.truths ?? [], figures: turn?.figures ?? {} });
  const done = JSON.parse(JSON.stringify(row)); results.push(done); record.line(done);
  say(`${String(line).padStart(3)} ${row.passed ? 'passed' : 'FAILED'} ${where} in ${row.seconds} s`);
}
await runAll(jobs, prove);

// The end: what the test made is removed, and after a whole run the accounts too.
let cleaned = 'nothing to remove'; if (main) cleaned = await main.then((it) => finish(it, { accounts: whole })).catch((error) => `NOT removed: ${error.message}`);
const live = has('live') && main ? await main.then((it) => it.commit()).then((c) => (same(c, head) ? head : c)).catch(() => null) : null;
await main?.then((it) => it.close()).catch(() => {});
// A rehearsal asks nothing of the network, so it does not know what is pushed.
const state = { head, live, pushed: has('live') ? await git('ls-remote', 'origin', 'refs/heads/main').then((l) => l.split(/\s/)[0] || null).catch(() => null) : null,
  clean: await git('status', '--porcelain').then((s) => s === '').catch(() => null) };
const rows = rowsOf(numbers, all, results), figures = figuresOf({ rows, results, print, state }),
  own = results.length === jobs.length && results.every((r) => !r.kept && r.run === run),
  code = proof && own && rows.length >= LINES && rows.every((r) => r.passed) && figures.every((f) => f.right) && !cleaned.startsWith('NOT') ? 0 : 1;
const table = [...(kept.length ? [`REPLAYED, PROVES NOTHING: ${kept.length} results below come from an earlier run.`, ''] : []), ...rows.map(rowText), '', ...figures.map(figureText), '',
  `end: ${cleaned}`, ...(proof ? [] : ['This run is no proof. The proof is: node tools/accept.mjs --live --fresh --private <folder>']),
  `node tools/accept.mjs ${args.join(' ').replace(folder, '<folder>').replace(given, '<folder>')}`,
  `${new Date().toISOString()} · commit ${head?.slice(0, 10) ?? 'unknown'} · exit code ${code}`].join('\n');
record.write('table.json', { run, ended: new Date(), code, state, cleaned, rows, figures }); record.write('table.txt', `${table}\n`); console.log(`\n${table}`);
process.exit(code);
