// follows: place, proof, owner
// The clock of the whole place, seen from the test.
//
// How the clock works. Each built Worker has its own `Date` in front of it (clock.mjs), and one order from here moves them all, in a place that runs.
// - real: the start. The platform rings the alarms by itself.
// - hold(date): every `new Date()` and `Date.now()` of our Workers says that date, until another order. Timers (setTimeout) and the network go on.
// - move(ms): the clock goes from alarm to alarm, in their order, and rings each one at its own time, then stops at the end. A held clock stays held,
//   another one goes on from there. It gives the list of what rang.
// - release(): the real time again, and the platform rings.
// While the clock is held or moved, what is due at our time rings within a fifth of a second, as an outbox does live. quiet(true) stops that:
// nothing rings before hand.alarm() or move() asks. The browser, its cookies and the date of a file in R2 keep the real time.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const CENTURY = 3_155_760_000_000, EVERY = 150, MOST = 5_000, RETRIES = [2, 4, 8, 16, 32, 64].map((s) => s * 1000);
const timeOf = (d) => { const t = d === undefined ? NaN : typeof d === 'number' ? d : new Date(d).getTime(); if (!Number.isFinite(t)) throw new RangeError(`« ${d} » is no date`); return t; };

export function placeClock(place, first) {
  let state = { moved: 0, held: first === undefined ? null : timeOf(first) }, quiet = false, ticker = null, chain = Promise.resolve();
  const failures = [], again = new Map(), isReal = () => state.held === null && state.moved === 0, now = () => state.held ?? Date.now() + state.moved;
  /** One order at a time. */
  const inTurn = (work) => { const mine = chain.then(work); chain = mine.catch(() => undefined); return mine; };

  /** Every alarm that waits, read in the file where the platform itself keeps them. No object is woken for it. */
  function waiting() {
    const out = [], top = join(place.stores, 'do');
    for (const { worker, class: className } of place.classes()) {
      const file = join(top, `${worker}-${className}`, 'metadata.sqlite');
      if (!existsSync(file)) continue;
      const db = new DatabaseSync(file, { readOnly: true });
      try {
        db.exec('PRAGMA busy_timeout = 2000');
        const rows = db.prepare('SELECT * FROM _cf_ALARM');
        rows.setReadBigInts(true);
        for (const { actor_id: id, scheduled_time: ns } of rows.all()) {
          const ms = Number(ns / 1_000_000n);
          out.push({ worker, class: className, id: String(id), name: place.nameOf(className, id), at: ms > Date.now() + CENTURY / 2 ? ms - CENTURY : ms });
        }
      } finally { db.close(); }
    }
    return out.sort((a, b) => a.at - b.at);
  }
  const ask = (a, method, ...args) => place.ask(a.worker, 'call', a.class, { id: a.id, name: a.name ?? undefined }, method, args);

  async function set(next) {
    const was = isReal();
    state = next;
    for (const name of place.workers) await place.ask(name, 'clock', state);
    if (was !== isReal()) for (const a of waiting()) await ask(a, 'practiceMind');
    clearInterval(ticker);
    ticker = isReal() ? null : setInterval(tick, EVERY);
    ticker?.unref();
  }
  const at = (time) => (state.held === null ? { moved: time - Date.now(), held: null } : { moved: 0, held: time });

  /** Rings one alarm. When it fails, it is tried again later, as the platform does: six times, each wait twice the one before. */
  async function ringOne(a, upTo) {
    const key = `${a.class}/${a.id}`, tries = again.get(key)?.tries ?? 0;
    try {
      const due = await ask(a, 'practiceRing', tries, upTo);
      again.delete(key);
      return due;
    } catch (e) {
      failures.push({ class: a.class, name: a.name, at: a.at, error: String(e.message) });
      again.set(key, { tries: tries + 1, after: tries < RETRIES.length ? now() + RETRIES[tries] : Infinity });
      return null;
    }
  }
  const ready = (upTo) => waiting().map((a) => ({ ...a, at: Math.max(a.at, again.get(`${a.class}/${a.id}`)?.after ?? a.at) })).filter((a) => a.at <= upTo);
  let ticking = false;
  async function tick() {
    if (ticking || quiet) return;
    ticking = true;
    try { await inTurn(async () => { if (!isReal() && !quiet) await Promise.all(ready(now()).map((a) => ringOne(a, now()))); });
      } catch { /* the place is stopping, or starts again */ } finally { ticking = false; }
  }

  return {
    get state() { return state; }, get failures() { return failures; }, now, waiting,
    hold: (date) => inTurn(() => set({ moved: 0, held: date === undefined ? now() : timeOf(date) })),
    release: () => inTurn(async () => { again.clear(); await set({ moved: 0, held: null }); }),
    quiet: (yes = true) => { quiet = yes; },
    /** `ring: false`: the clock jumps, and what became due waits for quiet(false) or for hand.alarm(). */
    move: (ms, { ring = true } = {}) => inTurn(async () => {
      if (!(ms >= 0)) throw new RangeError('the clock moves forward. To go back, hold a date');
      const rang = [], end = now() + ms;
      if (!ring) { quiet = true; await set(at(end)); return rang; }
      if (isReal()) await set({ moved: 1, held: null });
      for (let turns = 0; ; turns++) {
        const [next] = ready(end);
        if (!next) { if (now() < end) await set(at(end)); if (!ready(end).length) return rang; continue; }
        if (turns === MOST) throw new Error(`${next.class} ${next.name ?? next.id} rings without end: ${MOST} alarms in this move`);
        if (next.at > now()) await set(at(next.at));
        const due = await ringOne(next, now());
        if (due !== null) rang.push({ class: next.class, name: next.name, at: due });
      }
    }),
    /** hand.alarm(): the clock goes to the alarm of this object, and it rings, on its try number `retry`. It gives its time. */
    ring: (worker, className, name, { retry = 0 } = {}) => inTurn(async () => {
      const due = await place.ask(worker, 'call', className, { name }, 'practiceDue', []);
      if (due === null) throw new Error(`no alarm is set on ${className} ${name}: live, nothing would run`);
      if (due > now()) await set(at(due));
      else if (isReal()) await set({ moved: 1, held: null });
      return place.ask(worker, 'call', className, { name }, 'practiceRing', [retry, null]);
    }),
    started() { clearInterval(ticker); ticker = isReal() ? null : setInterval(tick, EVERY); ticker?.unref(); },
    async stopping() { clearInterval(ticker); ticker = null; await Promise.race([chain, new Promise((go) => { setTimeout(go, 5_000).unref(); })]); },
  };
}
