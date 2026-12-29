// follows: proof
// 60 · A stranger's clone installs, tests and runs with the README alone. The record 60-stranger says what was done.
// The record holds what each command wrote, and this script reads it. The clone stays in its folder, and git says here what it is.
// Red when: the README names a command that fails, the clone has one changed file, or the record tells a success that no output shows.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, program } from './kit.mjs';
export const line = 60, place = 'record', needs = [], letters = {}, after = [], minutes = 0.1;
/** What the README tells a newcomer to type, in its order, and what each one writes when it went well. */
const THREE = [['npm ci', /added \d+ packages/], ['npm test', /Tests\s+(?:.*\| )?(\d+) passed/], ['node tools/practice.mjs', /Open (https:\/\/localhost:\d+)/]];

export async function run(t) {
  const { proof, commit } = t.record('stranger'), steps = proof.steps ?? [], readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  const said = (s) => `${s?.out ?? ''}`.replace(/\x1b\[[\d;]*m/g, '').trim();
  t.must(steps.length > 4 && steps.every((s) => s.command && 'code' in s && typeof s.out === 'string'), `the record gives ${steps.length} commands, each with its code and what it wrote`);
  const [first, second] = steps, last = steps.at(-1);
  t.must(/^git clone \S+/.test(first.command) && first.code === 0, 'it begins with a new clone'); t.same([second.command, said(second)], ['git rev-parse HEAD', commit], 'of this commit');
  t.same([last.command, last.code, said(last)], ['git status --porcelain', 0, ''], 'and at the end no file of it is changed');
  const typed = steps.slice(2, -1).map((s) => s.command); t.same(typed.filter((c) => !readme.includes(c)), [], `each of the ${typed.length} commands between them is written in the README`);
  t.same(typed.filter((c) => THREE.some(([name]) => name === c)), THREE.map(([name]) => name), 'the three commands of « Run it on your own computer » were typed once, in their order');
  const found = Object.fromEntries(THREE.map(([name, wrote]) => { const s = steps.find((x) => x.command === name), got = wrote.exec(said(s));
    // The board runs until somebody stops it, so its command has no code of its own when it was stopped from outside.
    t.must(got && (s.code === 0 || (s.code === null && name === THREE[2][0])), `« ${name} » went well: « ${got?.[0] ?? said(s).slice(-120)} »`); return [name, got[1]]; }));
  const tests = said(steps.find((s) => s.command === 'npm test'));
  t.must(Number(found['npm test']) > 100 && !/Tests\s+.*(failed|skipped|todo)/.test(tests), 'every test passed, and none was skipped');
  const { address, status, body = '', picture = '' } = proof.opened ?? {}, shot = join(t.folder, 'records', picture);
  t.same([address?.replace(/\/$/, ''), status], [found[THREE[2][0]], 200], 'the board answered at the address that the command wrote');
  t.must(/<title>[^<]*Life and Logic BBS/.test(body), 'with the page of the board');
  t.must(picture && existsSync(shot) && readFileSync(shot).subarray(1, 4).toString() === 'PNG', 'and it was seen on a screen');
  // The clone itself is asked, wherever the record was made.
  const ask = async (...list) => { const r = await program('git', list, { cwd: proof.folder, env: { GIT_DIR: undefined } }); return [r.code, r.out.trim()]; };
  t.must(proof.folder && existsSync(join(proof.folder, '.git')), 'the clone is still in its folder'); t.same(await ask('rev-parse', 'HEAD'), [0, commit], 'git says that it is this commit');
  t.same(await ask('status', '--porcelain'), [0, ''], 'and that no file of it was changed'); t.same(proof.guesses ?? null, [], 'nothing had to be guessed');
  return `${steps.length} commands, from a new clone to the board on ${address}, with ${found['npm test']} tests passed, no guess, and ${proof.remarks?.length ?? 0} sentences that could be clearer`;
}
