// follows: edge, owner, need
// Without the network: what was open is read from the copies of this device, and what is written waits here, then leaves once each and in order.
import type { Draft, Sent } from '../../src/shapes/mail';
import { call, newId, Trouble, whyOf } from './api';
import { ALWAYS, cell, online, reachable, setOnline, tell } from './cell';
import { say } from './dom';
import { NET } from './sayings';
import { allWaiting, dropWaiting, keepWaiting, note, noted, ownerOf } from './shelf';
import { hello, me, mine, nobody, over, quiet, sendMarks } from './store';
import { added, after, first, owedOf, settled, shelved, stillWaiting, waitingFor, type Owed, type Waiting } from './turns';

export { onlyHere, type Owed, type Waiting } from './turns';
export type Gone = { readonly state: 'sent'; readonly sent: Sent } | { readonly state: 'waiting' };

/** The row, in the order in which the person pressed Send. « returned »: the board refused it, and the text is still here. */
export const waiting = cell<readonly Waiting[]>([]);
/** Whose row it is. A message never leaves under another account. */
let owner = '';
function put(row: readonly Waiting[]): void { waiting.set(row); setOnline({ waiting: stillWaiting(row) }); tell('waiting'); }
const find = (id: string): Waiting | undefined => waiting.get().find((w) => w.id === id);
/** Keeps a message on this device, with what happened to it. When the browser refuses, the row says that only this page has it, and the shell tells the person. */
async function shelve(id: string): Promise<void> {
  const one = find(id);
  if (!one) return;
  const held: Waiting = { ...one, kept: true }, kept = await keepWaiting(held);
  if (kept !== (find(id)?.kept ?? true)) put(shelved(waiting.get(), id, kept));
}

/** Read once for each member, when the board has said who is here. */
async function readRow(): Promise<void> {
  const num = mine();
  if (num === owner) return;
  // What waited for somebody else never passes to this one.
  if (owner) put([]);
  owner = num;
  // Read only from the shelf of this very member.
  const kept = num && ownerOf() === num ? await allWaiting<Waiting>() : [];
  if (num !== owner) return;
  // A page that closed while a message was leaving does not know whether it left. The same id leaves again, and the board keeps one.
  put([...kept.map((w) => (w.state === 'leaving' ? { ...w, state: 'waiting' as const } : w)), ...waiting.get().filter((w) => !kept.some((k) => k.id === w.id))]);
  void sendRow();
}

const refusals = new Map<string, Trouble>(), left = new Map<string, Sent>();
let moving: Promise<void> | null = null, again = 0, tries = 0;
const WAITS = [2_000, 4_000, 8_000, 15_000, 30_000, 60_000];

/** Saved first, then sent. The same text keeps its ids at each try, so a lost answer never makes two messages. A text that was changed after a refusal has its own. */
async function leave({ draft, saved }: Waiting): Promise<Sent> {
  const go = (rev: number): Promise<Sent> => call('POST /api/drafts/:id/send', { id: draft.id }, { rev }, { once: `send-${draft.id}-${rev}`.slice(-64) });
  // One question when the board has the text already. Another page may have changed it since: this one is then saved first.
  if (saved) try { return await go(draft.rev); } catch (e) { if (!(e instanceof Trouble) || e.code !== 'CHANGED') throw e; }
  const { rev } = await call('PUT /api/drafts/:id', { id: draft.id }, draft, { once: `save-${draft.id}-${draft.at}`.slice(-64) });
  return go(rev);
}
async function run(): Promise<void> {
  for (let one = first(waiting.get()); one && one.state === 'waiting' && owner === me()?.id && !online.get().chosen; one = first(waiting.get())) {
    const { id } = one;
    put(waiting.get().map((w) => (w.id === id ? { ...w, state: 'leaving' } : w)));
    let trouble: Trouble | null = null;
    try { left.set(id, await leave(one)); tries = 0; } catch (e) { if (!(e instanceof Trouble)) { put(settled(waiting.get(), id, 'again')); throw e; } trouble = e; }
    const how = after(one, trouble), why = trouble ? whyOf(trouble) || trouble.code : '';
    if (how === 'returned' && trouble) refusals.set(id, trouble);
    put(settled(waiting.get(), id, how, why, trouble?.kind === 'fault'));
    if (find(id)) await shelve(id); else await dropWaiting(id);
    if (how === 'again') { later(); return; }
    tell('mail');
    for (const to of one.draft.to) if (to.kind === 'conference') tell(`conf:${to.id}`);
  }
}
function later(): void {
  if (again) return;
  // Without the network nothing is tried: the return of the network starts the row again.
  if (!reachable()) return;
  again = window.setTimeout(() => { again = 0; void sendRow(); }, WAITS[Math.min(tries++, WAITS.length - 1)]);
}
/** One row at a time, and one page at a time when several are open. The same message sent by two pages would still be one: its id is the same. */
export function sendRow(): Promise<void> {
  if (!first(waiting.get()) || !reachable()) return moving ?? Promise.resolve();
  moving ??= (navigator.locks ? navigator.locks.request(`bbs-row-${owner}`, run).then(() => undefined) : run()).finally(() => { moving = null; });
  return moving;
}

/** `saved`: the board already has exactly this text, under `draft.rev`. */
export async function sendDraft(draft: Draft, { saved = false }: { readonly saved?: boolean } = {}): Promise<Gone> {
  if (!owner) await readRow();
  const one = waitingFor(draft, Date.now(), saved), { id } = one;
  refusals.delete(id); left.delete(id);
  // Pressed twice: the message that is leaving is the one.
  if (find(id)?.state !== 'leaving') { put(added(waiting.get(), one)); await shelve(id); }
  // The row may be busy with this message or with an older one.
  await sendRow();
  if (find(id)?.state === 'waiting') await sendRow();
  const sent = left.get(id), no = refusals.get(id);
  left.delete(id);
  if (sent) return { state: 'sent', sent };
  if (no) { await takeBack(id); throw no; }
  return { state: 'waiting' };
}
/** Out of the row, with its text. Null when it is leaving at this moment, or gone. */
export async function takeBack(id: string): Promise<Draft | null> {
  const one = find(id);
  if (!one || one.state === 'leaving') return null;
  put(settled(waiting.get(), id, 'gone'));
  refusals.delete(id);
  await dropWaiting(id);
  return one.draft;
}

// ── What a sign-out would delete ──
const counts: (() => number)[] = [];
/** An area says how many of its texts only this device has, such as the drafts that no window shows. « Sign Out » asks first, with the number. */
export const owes = (count: () => number): void => void counts.push(count);
/** What can leave now leaves first. The person waits two seconds at most. */
export async function owed(): Promise<Owed> {
  // A fault of our own code is reported, and never keeps somebody signed in.
  if (first(waiting.get()) && reachable()) await Promise.race([sendRow().catch((e: unknown) => { void Promise.reject(e); }), new Promise((ok) => setTimeout(ok, 2_000))]);
  return owedOf([...await allWaiting<Waiting>(), ...waiting.get()], counts.reduce((sum, count) => sum + count(), 0));
}

// ── The choice of the person ──
export async function workOffline(yes: boolean): Promise<void> {
  note('offline', yes ? '1' : '');
  setOnline({ chosen: yes });
  say(yes ? NET.chosen : NET.joined);
  if (yes) return;
  await sendMarks();
  await sendRow();
}
export async function leaveDevice(): Promise<void> {
  put([]);
  owner = '';
  // The page that kept the reason of a suspension has no session: it lets the reason go too.
  if (me()?.session === '') await over(); else await nobody();
}

// ── The network ──
let probe = 0, asked = 0;
/** While the board is unreachable, the page spaces checks of one small file farther apart. It schedules no new retry while hidden. */
function look(): void {
  if (probe || online.get().on || document.visibilityState === 'hidden') return;
  probe = window.setTimeout(() => { probe = 0; void check(); }, WAITS[Math.min(asked++, 4)]! + Math.random() * 1_000);
}
let asking: Promise<boolean> | null = null;
/** Whether the board answers now. A line that fell asks it too. The lines of a page often fall together, and one question serves them all. */
export function check(): Promise<boolean> {
  asking ??= answers().finally(() => { asking = null; });
  return asking;
}
async function answers(): Promise<boolean> {
  let on = false;
  try { on = navigator.onLine && (await fetch('/release.json', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8_000) })).ok; } catch { /* still nothing */ }
  setOnline({ on });
  if (!on) look();
  return on;
}
export function startOffline(): void {
  if (noted('offline')) setOnline({ chosen: true });
  if (!navigator.onLine) setOnline({ on: false });
  let was = online.get().on;
  hello.watch(rowOf, ALWAYS);
  online.watch((now) => {
    if (now.on !== was) say(now.on ? NET.back : NET.cut);
    if (now.on) { clearTimeout(probe); probe = asked = 0; if (!was) tries = 0; } else look();
    if (now.on && !was && !now.chosen) void sendRow();
    was = now.on;
  }, ALWAYS);
  window.addEventListener('offline', () => setOnline({ on: false }));
  window.addEventListener('online', () => void check());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !online.get().on) void check(); });
}
/** The row follows who is here by itself. Calling it again does nothing. */
export function rowOf(): void { void readRow().catch(quiet); }
export { newId };
