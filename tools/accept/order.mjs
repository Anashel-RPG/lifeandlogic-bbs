// follows: simple, proof
// The order of a run. What needs the same person waits for its turn, what changes the board for everybody runs alone,
// and the lines that need neither run beside them: on this computer, on practice boards of their own, or on a record.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** First the sign-ins, then what other lines wait for. The rest follows by number, and what empties the board comes at the end. */
const FIRST = [2, 1, 3, 4, 47, 42], LATE = [5, 11, 43, 75, 54, 36, 37, 40, 57, 45];
/** What the board lets one person make in a day: conferences (`make-conference` in LIMITS of workers/bbs/wrangler.jsonc). Rooms have the same number, and a run makes 14 of A at most. */
export const MOST = 40;
/** The minutes that a letter of the live board adds: somebody reads the wish of the run, opens the mail box and answers. */
const LETTER = 2;
const SIDE = 3, rank = (n) => (FIRST.includes(n) ? FIRST.indexOf(n) : LATE.includes(n) ? 1000 + LATE.indexOf(n) : 100 + n);

/** Reads the script of each line. A line with no script, or whose script does not open, stays in the list with its reason. */
export async function scripts(numbers) {
  const all = new Map(), names = new Set(readdirSync(import.meta.dirname));
  for (const n of numbers) {
    const name = `${String(n).padStart(2, '0')}.mjs`;
    if (!names.has(name)) { all.set(n, { line: n, fault: `the script tools/accept/${name} is missing` }); continue; }
    try {
      const it = await import(pathToFileURL(join(import.meta.dirname, name)).href);
      const right = it.line === n && ['live', 'practice', 'both', 'record', 'code'].includes(it.place) && Array.isArray(it.needs) && it.letters && typeof it.run === 'function';
      all.set(n, right ? { ...it } : { line: n, fault: `the script ${name} does not say its line, its place, its people, its letters and its run` });
    } catch (error) { all.set(n, { line: n, fault: `the script ${name} does not open: ${String(error.message).split('\n')[0]}` }); }
  }
  return all;
}
/** One job for each place where a line is proved. « practice » keeps the practice jobs alone. The minutes are those that were measured: 0.5, or { live: 0.5, practice: 2 }. */
export function jobsOf(all, { practice = false } = {}) {
  const jobs = [];
  for (const it of all.values()) {
    if (it.fault) { jobs.push({ ...it, where: 'code' }); continue; }
    for (const where of it.place === 'both' ? ['live', 'practice'] : [it.place]) if (!practice || where === 'practice') jobs.push({ ...it, where, minutes: it.minutes?.[where] ?? it.minutes });
  }
  return jobs.sort((x, y) => rank(x.line) - rank(y.line) || x.where.localeCompare(y.where));
}
export const lettersOf = (jobs) => jobs.filter((j) => j.where === 'live').reduce((sum, j) => sum + Object.values(j.letters ?? {}).reduce((a, b) => a + b, 0), 0);
/** The conferences that the live lines make, by person: { a: 30, … }. Each script says its own in its header, as `makes = { a: 1 }`. */
export function makesOf(jobs) {
  const all = {}; for (const j of jobs) if (j.where === 'live') for (const [who, n] of Object.entries(j.makes ?? {})) all[who] = (all[who] ?? 0) + n;
  return all;
}
/** The minutes of a run: the same order as the true one, on a clock that jumps from the end of one job to the next. */
export async function minutesOf(jobs) {
  let now = 0, over = false; const going = [];
  const act = (j) => new Promise((done) => { going.push({ end: now + (j.minutes ?? 1) + (j.where === 'live' ? LETTER * Object.values(j.letters ?? {}).reduce((a, b) => a + b, 0) : 0), done }); });
  const all = runAll(jobs.map((j) => ({ ...j })), act).then(() => { over = true; });
  while (!over) {
    await new Promise((go) => { setImmediate(go); }); if (!going.length) continue;
    const next = going.sort((x, y) => x.end - y.end).shift(); now = next.end; next.done();
  }
  await all; return Math.ceil(now);
}

/** The caller must record failures without throwing. Live jobs that share a person take turns. Up to three non-live jobs can overlap, only one of them heavy. */
export async function runAll(jobs, act) {
  const left = [...jobs], running = new Set(), isLive = (j) => j.where === 'live', numbers = (list) => new Set([...list].filter(isLive).map((j) => j.line));
  const ready = (j) => {
    if (!isLive(j)) return true;
    const waits = new Set([...numbers(left), ...numbers(running)]); waits.delete(j.line);
    return j.last ? waits.size === 0 : !(j.after ?? []).some((n) => waits.has(n));
  };
  const free = (j) => {
    if ([...running].some((r) => r.alone)) return false;
    if (j.alone) return running.size === 0;
    if (isLive(j)) return ![...running].some((r) => isLive(r) && r.needs.some((who) => j.needs.includes(who)));
    const side = [...running].filter((r) => !isLive(r));
    return side.length < SIDE && !(j.heavy && side.some((r) => r.heavy));
  };
  while (left.length || running.size) {
    for (const j of [...left]) {
      if (!ready(j)) continue;
      if (free(j)) { left.splice(left.indexOf(j), 1); const mine = act(j).finally(() => running.delete(j)); j.going = mine; running.add(j); }
      else if (j.alone && !left.some((x) => isLive(x) && !x.alone && !x.last && ready(x))) break; // it is its turn: nothing new starts before it
    }
    // If dependencies leave every job waiting and none running, start the first remaining job to break the deadlock.
    if (!running.size && left.length) { const [j] = left.splice(0, 1); running.add(j); j.going = act(j).finally(() => running.delete(j)); }
    await Promise.race([...running].map((j) => j.going));
  }
}
