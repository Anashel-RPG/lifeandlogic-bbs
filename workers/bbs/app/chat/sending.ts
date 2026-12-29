// follows: edge, simple, release
// The lines that I wrote, sent in order and one at a time for each room. The board says how long to rest between two, and nothing is lost when the window closes or the page loads again.
import { first } from '#hub-core/page/files';
import { call, newId, troubleOf, wordsFor } from '../kit/api';
import { online, reachable } from '../kit/cell';
import { hello, me } from '../kit/store';
import { afterSending, restAfter, type Own } from './log';

interface Row { own: Own[]; busy: boolean; failed: number; timer: number; /** What the board refused, for the next window of this room. */ back: { text: string; why: string } | null }
const rows = new Map<string, Row>(), heard = new Map<string, Set<() => void>>(), KEPT = 'talk';
/** A line that leaves at once does not say that it waits. */
const SLOW = 900;
let owner = '';

const rowOf = (room: string): Row => { const row = rows.get(room) ?? { own: [], busy: false, failed: 0, timer: 0, back: null }; rows.set(room, row); return row; };
const changed = (room: string): void => { for (const fn of heard.get(room) ?? []) fn(); };
export const ownIn = (room: string): readonly Own[] => rows.get(room)?.own ?? [];

/** The window of a room hears each change until it closes. */
export function watchOwn(room: string, fn: () => void, signal: AbortSignal): void {
  const set = heard.get(room) ?? new Set();
  heard.set(room, set.add(fn));
  signal.addEventListener('abort', () => { set.delete(fn); if (!set.size) forgetSent(room); }, { once: true });
}
/** The text that came back, once. */
export function takeBack(room: string): Row['back'] { const row = rows.get(room), back = row?.back ?? null; if (row) row.back = null; return back; }
/** The lines that the board has numbered, and that the room has not said on this page yet. */
const done = new Map<string, number>();
function forgetSent(room: string, upto = Infinity): void {
  const row = rows.get(room), said = (row?.own ?? []).filter((o) => (done.get(o.id) ?? Infinity) <= upto && done.has(o.id));
  if (!row || !said.length) return;
  row.own = row.own.filter((o) => !said.includes(o));
  for (const o of said) done.delete(o.id);
}
/** The room said every line up to this number: those are no longer mine to show. */
export const heardUpto = (room: string, last: number): void => forgetSent(room, last);
const waitingOf = (row: Row): Own | undefined => row.own.find((o) => !done.has(o.id));

export function sayIn(room: string, text: string): void {
  owner = me()?.id ?? '';
  const row = rowOf(room), one: Own = { id: newId(), text, at: Date.now(), slow: false };
  row.own = [...row.own, one];
  setTimeout(() => { if (done.has(one.id) || !row.own.some((o) => o.id === one.id)) return; row.own = row.own.map((o) => (o.id === one.id ? { ...o, slow: true } : o)); changed(room); }, SLOW);
  changed(room);
  void next(room);
}
function later(room: string, ms: number): void { const row = rowOf(room); clearTimeout(row.timer); row.timer = window.setTimeout(() => { row.timer = 0; void next(room); }, ms); }

async function next(room: string): Promise<void> {
  const row = rowOf(room), one = waitingOf(row);
  if (!one || row.busy || row.timer || !reachable() || me()?.id !== owner) return;
  row.busy = true;
  let rest = 0;
  try {
    const { n, wait } = await call('POST /api/rooms/:id/lines', { id: room }, { id: one.id, text: one.text }, { once: one.id });
    row.failed = 0;
    done.set(one.id, n);
    rest = wait;
    row.own = row.own.map((o) => (o.id === one.id ? { ...o, slow: false } : o));
    // With no window to say them again, the lines that left are forgotten here.
    if (!heard.get(room)?.size) forgetSent(room);
  } catch (e) {
    const trouble = troubleOf(e);
    row.failed++;
    if (trouble && afterSending(trouble, row.failed) === 'again') rest = restAfter(row.failed);
    else {
      const waited = row.own.filter((o) => !done.has(o.id));
      row.own = row.own.filter((o) => done.has(o.id));
      row.back = { text: waited.map((o) => o.text).join(' '), why: wordsFor(e) };
      row.failed = 0;
      if (!trouble) void Promise.reject(e);
    }
  } finally { row.busy = false; }
  changed(room);
  if (waitingOf(row) || rest > 0) later(room, rest);
}
const all = (): void => { for (const [room, row] of rows) { clearTimeout(row.timer); row.timer = 0; void next(room); } };

/** Once, when the page starts: what waited before a reload leaves again with the same ids. */
export function startSending(): void {
  const always = new AbortController().signal, page = first();
  online.watch(() => { if (reachable()) all(); }, always);
  page?.keep(KEPT, () => {
    const waits = [...rows].map(([room, row]) => [room, row.own.filter((o) => !done.has(o.id)), row.back] as const).filter(([, own, back]) => own.length || back);
    return waits.length ? JSON.stringify({ owner, waits }) : '';
  });
  const text = page?.kept(KEPT);
  if (text) try {
    const was = JSON.parse(text) as { owner: string; waits: [string, Own[], Row['back']][] };
    owner = was.owner;
    for (const [room, own, back] of was.waits) Object.assign(rowOf(room), { own: own.map((o) => ({ ...o, slow: true })), back });
  } catch { /* a text of an older release */ }
  hello.watch(() => {
    const num = me()?.id ?? '';
    // Another person on this device never sends what the first one wrote.
    if (num && owner && num !== owner) { for (const row of rows.values()) clearTimeout(row.timer); rows.clear(); owner = ''; }
    if (num) all();
  }, always);
}
