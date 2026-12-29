// follows: owner, need, edge
// The drafts of this page: how one opens, how names reach it, and what this device still owes to the board when no window shows it.
import type { Addressee } from '../../src/shapes/base';
import type { DraftView } from '../../src/shapes/mail';
import { call, newId, Trouble, troubleOf } from '../kit/api';
import { reachable } from '../kit/cell';
import { owes, takeBack, waiting } from '../kit/offline';
import { open } from '../kit/port';
import { hello, me, online, quiet, tell } from '../kit/store';
import type { Win } from '../kit/types';
import { BLANK, contentOf, draftOf, failureOf, heldOf, isEmpty, Pen, type Content, type Field, type Held, type Told, type World } from './pen';
import { allHeld, dropHeld, heldAt, keepHeld } from './shelf';

/** What an open draft can be asked. One for each window `compose`. */
export interface Desk {
  readonly pen: Pen;
  give(field: Field, names: readonly Addressee[]): void;
  send(): Promise<boolean>;
  /** Takes back or gives again the last change. */
  turn(way: 'undo' | 'redo'): void;
  can(way: 'undo' | 'redo'): boolean;
  quote(): Promise<void>;
  attach(): void;
  directory(): void;
  /** Closes with no question. */
  keep(): Promise<void>;
  discard(): Promise<void>;
  readonly busy: () => boolean;
}
export const desks = new Map<string, Desk>();
/** Drafts that this page received a moment ago: their window opens without asking the board again. `blank`: nobody has written in it yet. */
const fresh = new Map<string, { readonly held: Held; readonly untouched: boolean }>();
const mine = (): string => me()?.id ?? '';

type From = Element | null | undefined;
const show = (id: string, from: From): Promise<Win | null | void> => Promise.resolve(open('compose', { id }, from === undefined ? {} : { from }));

/** Opens a new message. What is given is already in it. `untouched`: the person has written nothing of it, so it closes with no question. */
export function newDraft(start: Partial<Content> = {}, from?: From, untouched = false): Promise<Win | null | void> {
  const content = { ...BLANK, ...start }, held: Held = { id: newId(), rev: 0, at: Date.now(), dirty: !isEmpty(content), content, attached: [] };
  fresh.set(held.id, { held, untouched });
  keepHeld(mine(), held);
  return show(held.id, from);
}
/** Opens a draft: the one that the board just made, or by its number. */
export function openDraft(draft: DraftView | string, from?: From): Promise<Win | null | void> {
  if (typeof draft === 'string') return show(draft, from);
  if (!desks.has(draft.id)) fresh.set(draft.id, { held: heldOf(draft), untouched: true });
  return show(draft.id, from);
}
/** The Directory gives the names that were picked. False: that draft is closed. */
export function giveNames(draft: string, field: string, names: readonly Addressee[]): boolean {
  const desk = desks.get(draft);
  if (!desk || (field !== 'to' && field !== 'cc' && field !== 'bcc')) return false;
  desk.give(field, names);
  return true;
}

/** `look`: the window is drawn at once from the copy of this device, and the board is asked afterwards. */
export type Found = { readonly held: Held; readonly untouched: boolean; readonly look?: true } | 'leaving' | 'gone';
/** The text of one draft, from the nearest place that has it. The words of this device come first: the board may not have them yet. */
export async function findDraft(id: string, signal: AbortSignal): Promise<Found> {
  const now = fresh.get(id);
  fresh.delete(id);
  if (now) return now;
  const row = waiting.get().find((w) => w.id === id);
  if (row) {
    const draft = await takeBack(id);
    // It is on its way at this moment: nobody writes in it any more.
    if (!draft) return 'leaving';
    const attached = heldAt(mine(), id)?.attached ?? await filesOf(id, signal);
    return { untouched: false, held: { id, rev: draft.rev, at: draft.at, dirty: true, content: contentOf(draft), attached, ...(row.state === 'returned' ? { returned: row.why } : {}) } };
  }
  const here = heldAt(mine(), id);
  if (here?.discarded) return 'gone';
  if (here?.dirty) return { held: here, untouched: false };
  // This device made it, and nothing of it was ever saved: the board does not know it.
  if (here?.rev === 0) return { held: here, untouched: isEmpty(here.content) };
  if (here?.attached.every((a) => a.ready)) return { held: here, untouched: false, look: true };
  try {
    const view = await call('GET /api/drafts/:id', { id }, undefined, { signal });
    return { held: here && here.rev > view.rev ? here : heldOf(view), untouched: false };
  } catch (e) {
    if (here && troubleOf(e)?.code !== 'NOT_FOUND') return { held: here, untouched: false };
    if (here) dropHeld(mine(), id);
    if (troubleOf(e)?.code === 'NOT_FOUND') return 'gone';
    throw e;
  }
}
async function filesOf(id: string, signal: AbortSignal): Promise<Held['attached']> {
  try { return (await call('GET /api/drafts/:id', { id }, undefined, { signal })).attached; } catch { signal.throwIfAborted(); return []; }
}

/** What a pen needs of the page. */
export function world(told: (what: Told) => void): World {
  const num = mine();
  /** The words of one member never reach the account of another. */
  const same = (): void => { if (mine() !== num) throw new Trouble('refused', 'SIGN_IN'); };
  return {
    told, newId, now: Date.now,
    async save(draft, once) { same(); const got = await call('PUT /api/drafts/:id', { id: draft.id }, draft, { once }); if (!draft.rev) tell('mail'); return got; },
    async load(id) { same(); return call('GET /api/drafts/:id', { id }); },
    async beside(content) { same(); const id = newId(); await call('PUT /api/drafts/:id', { id }, draftOf({ id, rev: 0, at: Date.now(), content })); tell('mail'); },
    keep: (held) => keepHeld(num, held),
    drop: (id) => dropHeld(num, id),
    failure: (e) => { const trouble = troubleOf(e); return trouble && failureOf(trouble); },
    later(ms, fn) { const timer = setTimeout(fn, ms); return () => clearTimeout(timer); },
  };
}

// ── One page writes in a draft at a time ──
const lockOf = (id: string): string => `bbs-draft-${id}`;
/** Held while the window is open, so that another tab leaves this draft alone. */
export function hold(id: string, signal: AbortSignal): void {
  void navigator.locks?.request(lockOf(id), { ifAvailable: true },
    (lock) => (lock && !signal.aborted ? new Promise<void>((ok) => signal.addEventListener('abort', () => ok(), { once: true })) : undefined));
}
/** The drafts of this device that no window shows. */
export const loose = (): readonly Held[] => allHeld(mine()).filter((d) => !desks.has(d.id) && !fresh.has(d.id) && !waiting.get().some((w) => w.id === d.id));

/** The same, and the ones that a window shows: MailBox lists them all. A blank one is nothing yet. */
export const heldHere = (): readonly Held[] => allHeld(mine()).filter((d) => d.discarded || !isEmpty(d.content));

/** Gives to the board what this device still owes. A text that the board refuses stays here, and shows in MailBox. */
async function give(held: Held): Promise<void> {
  if (held.discarded) { await discardNow(held); return; }
  if (!held.dirty) { dropHeld(mine(), held.id); return; }
  const num = mine();
  const pen = new Pen(world(() => undefined), held), done = await pen.flush().catch((e: unknown) => { quiet(e); return false; }), lost = pen.state === 'gone';
  await pen.rest();
  if (done && num === mine() && !desks.has(held.id)) dropHeld(num, held.id);
  // Sent or discarded on another device, while words were still waiting here: they go on in a draft of their own.
  if (lost) { const id = newId(); if (keepHeld(num, { ...pen.held, id, rev: 0, dirty: true })) dropHeld(num, held.id); }
}
/** Discarded for good. Without the network this device remembers it, and the board hears it later. */
export async function discardNow(held: Held): Promise<void> {
  const num = mine();
  keepHeld(num, { ...held, discarded: true });
  try { await call('DELETE /api/drafts/:id', { id: held.id }); } catch (e) {
    const trouble = troubleOf(e);
    if (!trouble) throw e;
    if (failureOf(trouble) === 'wait') return;
  }
  dropHeld(num, held.id);
  tell('mail');
}
let sweeping = false;
export async function sweep(): Promise<void> {
  if (sweeping || !mine() || !reachable()) return;
  sweeping = true;
  try {
    for (const held of loose()) {
      const one = (): Promise<void> => (loose().some((d) => d.id === held.id) ? give(heldAt(mine(), held.id) ?? held) : Promise.resolve());
      if (navigator.locks) await navigator.locks.request(lockOf(held.id), { ifAvailable: true }, (lock) => (lock ? one() : undefined)); else await one();
    }
  } finally { sweeping = false; tell('mail'); }
}

let timer = 0;
/** What this device still owes leaves in a moment, once the windows have settled. */
export const sweepSoon = (): void => { clearTimeout(timer); timer = window.setTimeout(() => void sweep().catch(quiet), 4_000); };
/** Once, when the page starts. The windows that were open come back first, then the rest is given. */
export function startDrafts(): void {
  const always = new AbortController().signal;
  let who = '', leaving = new Set<string>();
  // « Sign Out » asks first, with the number of them.
  owes(() => loose().filter((d) => d.dirty && !d.discarded && !isEmpty(d.content)).length);
  hello.watch(() => { if (mine() !== who) { who = mine(); if (who && allHeld(who).length) sweepSoon(); } }, always);
  online.watch(() => {
    if (!reachable()) return;
    for (const { pen } of desks.values()) pen.wake();
    if (allHeld(mine()).length) sweepSoon();
  }, always);
  // A message of the row that was leaving, and is there no more, has left.
  waiting.watch((row) => {
    for (const id of leaving) if (!row.some((w) => w.id === id) && !desks.has(id)) dropHeld(mine(), id);
    leaving = new Set(row.filter((w) => w.state === 'leaving').map((w) => w.id));
  }, always);
}
