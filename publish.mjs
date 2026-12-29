// follows: release, undo, place
const checks = ['npm', 'run', 'check'];
// The one way to put the seal and the board online, in the practice place or in the live one. Without a word it does nothing and prints its words.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { computerOf, lock } from './tools/release/computer.mjs';
import { back, drill, note, ship } from './tools/release/road.ts';
import { placeProblems } from './tools/release/settings.ts';
import { HELP, wordsOf } from './tools/release/words.ts';

const say = (lines, mark = '  ') => { for (const line of lines) console.log(`${mark}${line}`); };
const refuse = (lines) => { console.log('refused'); say(lines); return 1; };

/** The private file of the place. A dry run without one takes the invented place, so a stranger can try the command. */
function placeOf(dry) {
  const named = process.env.BBS_PLACE, file = named ? resolve(named) : dry ? join(import.meta.dirname, 'tools/release/place.example.json') : '';
  if (!file) return { no: ['BBS_PLACE names no file: copy tools/release/place.example.json outside the repository, and write your own place in it'] };
  if (!existsSync(file)) return { no: ['the file that BBS_PLACE names does not exist'] };
  let place;
  try { place = JSON.parse(readFileSync(file, 'utf8')); } catch { return { no: ['the file of the place is not JSON'] }; }
  return { place, beside: named ? dirname(file) : '', no: placeProblems(place, !dry) };
}

/** Everything but the act: the settings, their differences, the page and both bundles. */
async function dryRun(c, first) {
  const no = c.workers.flatMap((w) => w.problems.map((p) => `${w.name}: ${p}`)), unsaved = c.commit.id ? await c.commit.unsaved() : ['no commit'];
  if (no.length) return refuse(no);
  if (unsaved.length) console.log('The files are in no commit, so the check of the commit did not run. A release refuses them.');
  else { const failed = await c.check(); if (failed.length) return refuse(['the check fails:', ...failed]); console.log('The check passes.'); }
  console.log(await c.pages({ without: first || 'a dry run' }));
  for (const w of c.workers) console.log(`${w.name} · built · exports ${(await c.dry(w)).join(', ')}`);
  console.log(`Nothing was sent. In this order, a release ships: ${c.workers.map((w) => w.name).join(', ')}, and asks https://${c.host}/health for the new version.`);
  return 0;
}

async function main() {
  const words = wordsOf(process.argv.slice(2));
  if (Array.isArray(words)) { say(words, ''); console.log(`\n${HELP}`); return 1; }
  const { where, act, dry, go, first } = words, { place, beside, no } = placeOf(dry);
  if (no.length) return refuse(no);
  lock();
  const c = await computerOf({ where, place, beside, checks, dry });
  if (dry) return dryRun(c, first);
  if (act === 'log') {
    const one = (r) => `${r.at.slice(0, 16)} · ${r.worker} · ${r.state} · ${r.version || '-'} · ${r.commit.slice(0, 12)}${r.left ? ` · left ${r.left.slice(0, 8)}` : ''}`;
    for (const w of c.workers) say(c.log.rows(w.name, where).map(one), '');
    return 0;
  }
  const { why, to, only } = words;
  if (act === 'back') {
    const r = await back(c, { why: why || 'asked by a person', to: to || undefined, only: only || undefined, drill: words.drill, go });
    console.log(r.state);
    say(r.why);
    return r.state === 'back' || r.state === 'plan' ? 0 : 1;
  }
  if (act === 'note') {
    const r = await note(c, { why, only, go });
    console.log(r.state === 'shipping' ? 'plan' : r.state);
    say(r.why);
    return ['live', 'older', 'shipping'].includes(r.state) ? 0 : 1;
  }
  const card = await ship(c, { first, go });
  console.log(`${card.state} · ${where} · commit ${c.commit.id.slice(0, 12)}`);
  say(card.why);
  if (card.state !== 'shipped' || where === 'live') return card.state === 'shipped' ? 0 : 1;
  const walked = await drill(c);
  console.log(`the way back · ${walked.state}`);
  say(walked.why);
  return walked.state === 'failed' ? 1 : 0;
}

try { process.exitCode = await main(); } catch (e) { console.log(`refused · ${e instanceof Error ? e.message : String(e)}`); process.exitCode = 1; }
