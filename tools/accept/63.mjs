// follows: proof
// 63 · Five faults put in the code, and the tests that must see them. The record 63-faults gives the five changes and the name of the test that fell.
// This script believes no result of the record. In a copy of this version it runs the five tests on the clean code, then puts each fault in, alone, and wants the named test red.
// Red when: a named test of the record no longer sees its fault, or it fails on the clean code. A fault that no test saw keeps the line red until a test sees it.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Fault, ROOT, git, program } from './kit.mjs';
import { removeCopy } from '../practice/build.mjs';
export const line = 63, place = 'record', needs = [], letters = {}, after = [], minutes = 8, heavy = true;
const PLACES = ['sign-in', 'rights', 'deletion', 'files', 'unread'], APART = { GIT_DIR: undefined, GIT_WORK_TREE: undefined };
/** « sign > the end of a session > leaves at once » and « the end of a session leaves at once » are the same name. */
const plain = (name) => name.replace(/\s*[>›·]\s*/g, ' ').replace(/\s+/g, ' ').trim();
export async function run(t) {
  const { proof } = t.record('faults'), all = proof.faults ?? []; t.same(all.map((f) => f.area).sort(), [...PLACES].sort(), 'one fault in each of the five places');
  t.must(proof.by && proof.built === false, `they were planted by ${proof.by}, who built nothing`); t.same(new Set(all.map((f) => f.patch?.trim())).size, 5, 'five different changes');
  t.same(all.filter((f) => !f.patch || !f.test).map((f) => f.area), [], 'the record gives each change, and the test that saw it');
  for (const f of all) {
    const files = touched(f);
    t.must(files.length > 0 && files.every((name) => name.startsWith('workers/')), `${f.area}: the change is in the code of a Worker or of the page, and no test was touched: ${files.join(', ')}`);
  }
  const at = await copyOf(t), tests = all.map((f) => ({ ...f, name: plain(f.test), files: whereIs(at, f) }));
  t.figures.caught = 0;
  try {
    const clean = await testsOf(at, [...new Set(tests.flatMap((f) => f.files))], 'clean');
    for (const f of tests) t.same(clean.of(f.name), ['passed'], `${f.area}: on the clean code, « ${f.name} » passes`);
    t.same(clean.failed, [], `on the clean code, nothing falls among ${clean.all} tests`);
    for (const f of tests) {
      await put(at, f); const broken = await testsOf(at, f.files, f.area); await put(at, f, '--reverse');
      const [fell] = broken.failed.filter((one) => one.name === f.name || one.name.endsWith(` ${f.name}`));
      t.must(fell, `${f.area}: with the fault in, « ${f.name} » falls (${broken.failed.length} of ${broken.all} fell)`);
      t.must(!/Transform failed|SyntaxError|ReferenceError|Cannot find module/.test(fell.why), `${f.area}: the behaviour fell, and not the spelling: ${fell.why.split('\n')[0].slice(0, 120)}`);
      t.figures.caught += 1;
    }
    const last = await testsOf(at, tests[0].files, 'end'); t.same(last.failed, [], 'and the copy is clean again at the end');
  } finally { try { removeCopy(at); } catch { /* a file that a test still holds stays there, in the folder of this run */ } }
  t.same(t.figures.caught, 5, 'five faults caught of five'); return `5 of 5 caught here: ${tests.map((f) => `${f.area} by « ${f.name.slice(0, 60)} »`).join(', ')}`;
}
/** The files of this commit in a folder of their own, with the packages of the project beside them, and the page built as `npm test` does. */
async function copyOf(t) {
  const at = join(t.out, 'faults'); mkdirSync(at, { recursive: true }); await git('archive', '--format=tar', '-o', join(at, 'files.tar'), t.head);
  const { code, out } = await program('tar', ['-xf', 'files.tar'], { cwd: at }); if (code) throw new Fault(`the files of this commit do not open: ${out.trim().split('\n')[0]}`);
  symlinkSync(realpathSync(join(ROOT, 'node_modules')), join(at, 'node_modules'), 'junction');
  await build(at); return at;
}
const touched = ({ patch }) => [...patch.matchAll(/^\+\+\+ (?:b\/)?(\S+)/gm)].map((m) => m[1]);
async function build(at) {
  const { code, out } = await program(process.execPath, ['workers/bbs/build.mjs', '--without', 'a check, and no release'], { cwd: at, env: APART });
  if (code) throw new Fault(`the page does not build: ${out.slice(-200)}`);
}
/** The test files that hold the named test: among those that the command of the record names, or in the whole folder `test`. */
function whereIs(at, { area, command, test }) {
  const asked = [...String(command).matchAll(/\btest\/[\w./-]+/g)].map((m) => m[0].replace(/\/$/, '')), title = test.split(/\s*[>›·]\s*/).at(-1),
    all = readdirSync(join(at, 'test'), { recursive: true }).map((f) => `test/${f.replaceAll('\\', '/')}`)
      .filter((f) => f.endsWith('.test.ts') && (!asked.length || asked.some((a) => f.startsWith(a)))),
    held = all.filter((f) => readFileSync(join(at, f), 'utf8').includes(title.slice(-40)));
  if (!all.length) throw new Fault(`${area}: the command « ${command} » names no test of this version`);
  return held.length ? held : all;
}
/** Puts a change in, or takes it out. Git alone reads the patch, outside of any repository. A change of the page is built again. */
async function put(at, { area, patch }, way) {
  writeFileSync(join(at, 'fault.patch'), patch.endsWith('\n') ? patch : `${patch}\n`);
  const { code, out } = await program('git', ['apply', '--whitespace=nowarn', ...(way ? [way] : []), 'fault.patch'], { cwd: at, env: { ...APART, GIT_CEILING_DIRECTORIES: join(at, '..') } });
  if (code) throw new Fault(`${area}: the change of the record does not fit the code of this commit: ${out.trim().split('\n')[0]}`);
  if (touched({ patch }).some((f) => /^workers\/bbs\/(app|pages)\//.test(f))) await build(at);
}
/** Runs these test files, and gives each test with its result. The names come from the runner itself. */
async function testsOf(at, files, name) {
  const file = join(at, `result-${name}.json`), list = ['node_modules/vitest/vitest.mjs', 'run', '--reporter=json', `--outputFile=${file}`, ...files],
    { out } = await program(process.execPath, list, { cwd: at, env: APART, minutes: 15 });
  if (!existsSync(file)) throw new Fault(`${name}: the tests gave no result: ${out.slice(-300)}`);
  const said = JSON.parse(readFileSync(file, 'utf8')).testResults, dead = said.filter((s) => s.status === 'failed' && !s.assertionResults.length);
  if (dead.length) throw new Fault(`${name}: ${dead.length} test files did not open: ${String(dead[0].message).split('\n')[0].slice(0, 160)}`);
  const rows = said.flatMap((s) => s.assertionResults).filter((a) => /^(passed|failed)$/.test(a.status))
    .map((a) => ({ name: plain(a.fullName), state: a.status, why: (a.failureMessages ?? []).join('\n') }));
  return { all: rows.length, failed: rows.filter((r) => r.state === 'failed'), of: (want) => rows.filter((r) => r.name === want || r.name.endsWith(` ${want}`)).slice(0, 1).map((r) => r.state) };
}
