// follows: owner, quiet, need
// The files on their way. They belong to the page and to no window: a window that closes leaves them going, and a cut makes them wait.
// Kept on this device: the file itself, beside the copies of the shelf (`file:<id>`), until it has arrived. A reload then goes on with it. Sign-out empties it.
import type { FileRef } from '../../src/shapes/base';
import type { Upload } from '../../src/shapes/files';
import { call, newId, Trouble, whyOf, wordsFor } from '../kit/api';
import { cell, online, reachable } from '../kit/cell';
import { say } from '../kit/dom';
import { copyOf, keepCopy } from '../kit/shelf';
import { hello, me } from '../kit/store';
import { arrivedOf, chosenAgain, cutOf, missingOf, waitOf, type State } from './parts';
import { withoutPlace } from './photo';
import { UP } from './words';

export interface Going {
  readonly id: string; readonly name: string; readonly size: number; readonly state: State; readonly sent: number;
  /** One part has no progress to show. */
  readonly parts: number;
  readonly why: string;
  /** What the person should know of a file that leaves all the same. */
  readonly note: string;
  readonly ref: FileRef | null;
}
/** Every file that this page sends or has sent, by its number. */
export const going = cell<ReadonlyMap<string, Going>>(new Map());
export const goingOf = (id: string): Going | undefined => going.get().get(id);

const lives = new Map<string, AbortController>(), files = new Map<string, File>(), always = new AbortController().signal, AT_ONCE = 2;
let owner = '', busy = 0, wakes: (() => void)[] = [];
const keyOf = (id: string): string => `file:${id}`;
function put(id: string, change: Partial<Going>): void {
  const was = goingOf(id);
  if (was) going.set(new Map(going.get()).set(id, { ...was, ...change }));
}
function drop(id: string): void { const next = new Map(going.get()); next.delete(id); lives.delete(id); files.delete(id); going.set(next); void keepCopy(keyOf(id), null); }
const wake = (): void => { const all = wakes; wakes = []; for (const go of all) go(); };

/** Another member on this device takes nothing over from the one before. */
hello.watch(() => {
  const now = me()?.id ?? '';
  if (now && owner && now !== owner) { for (const life of lives.values()) life.abort(); lives.clear(); files.clear(); going.set(new Map()); }
  if (now) owner = now;
  wake();
}, always);
online.watch((now) => { if (now.on && !now.chosen) wake(); }, always);

/** Ends after `ms`, at the return of the network, or when the person stops the file. Without `ms`, only the last two. */
const rest = (ms: number | null, signal: AbortSignal): Promise<void> => new Promise((ok) => {
  let timer = 0;
  const end = (): void => { clearTimeout(timer); signal.removeEventListener('abort', end); wakes = wakes.filter((w) => w !== end); ok(); };
  if (ms !== null) timer = window.setTimeout(end, ms);
  signal.addEventListener('abort', end, { once: true });
  wakes.push(end);
});

const hex = (bytes: ArrayBuffer): string => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const printOf = async (file: File): Promise<string> => hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
const FINAL = new Set(['CLOSED', 'BAD_REQUEST', 'TOO_LARGE', 'NOT_SENT']), OWN = { type: UP.type };
const refusalOf = (why: string): string => wordsFor(new Trouble('refused', 'BAD_REQUEST', { data: { error: 'BAD_REQUEST', why } }), OWN);

/** One run: opens it, sends what is missing, closes it. The same number goes on where the last run stopped. */
async function send(id: string, file: File, signal: AbortSignal, moved: () => void): Promise<Upload> {
  let up = await call('POST /api/files', {}, { id, name: file.name, size: file.size }, { signal });
  if (up.state !== 'open') return up;
  put(id, { state: 'going', why: '', sent: arrivedOf(up), parts: Math.ceil(up.size / up.part) });
  for (const n of missingOf(up)) {
    const [from, to] = cutOf(n, up.size, up.part);
    up = await call('PUT /api/files/:id/parts/:n', { id, n }, file.slice(from, to), { signal });
    if (up.state === 'refused') return up;
    moved();
    put(id, { state: 'going', why: '', sent: arrivedOf(up) });
  }
  return call('POST /api/files/:id/finish', { id }, undefined, { signal });
}

/** The file as it leaves the device: a photo holds its picture and nothing else. */
async function leaving(chosen: File): Promise<{ readonly file: File; readonly read: boolean }> {
  const bytes = new Uint8Array(await chosen.arrayBuffer()), photo = withoutPlace(bytes);
  return { file: photo.bytes === bytes ? chosen : new File([photo.bytes], chosen.name, { type: chosen.type, lastModified: chosen.lastModified }), read: photo.read };
}
async function go(id: string, chosen: File): Promise<void> {
  const life = new AbortController(), { signal } = life;
  lives.set(id, life);
  let file = chosen;
  try {
    const photo = await leaving(chosen);
    file = photo.file;
    if (!photo.read) { put(id, { note: UP.unreadPhoto }); say(`${chosen.name}. ${UP.unreadPhoto}`); }
  } catch { refuse(id, UP.unread); return; }
  if (signal.aborted) return;
  if (file !== chosen) put(id, { size: file.size });
  files.set(id, file);
  void keepCopy(keyOf(id), file);
  const print = printOf(file);
  let fails = 0, seated = false, twice = false;
  const leave = (): void => { if (seated) { seated = false; busy--; wake(); } };
  try {
    while (!signal.aborted) {
      if (!me()) { leave(); put(id, { state: 'paused', why: UP.signedOut }); await rest(null, signal); continue; }
      if (!reachable()) { leave(); put(id, { state: 'paused', why: UP.waits }); await rest(null, signal); continue; }
      // Two files at a time: a small photo passes a long film, and a slow line is not shared by twenty.
      if (!seated) { if (busy >= AT_ONCE) { await rest(null, signal); continue; } busy++; seated = true; }
      try {
        const up = await send(id, file, signal, () => { fails = 0; });
        if (up.state === 'refused') { refuse(id, refusalOf(up.why ?? 'type')); return; }
        if (up.state !== 'ready' || !up.file) throw new Trouble('fault', 'BAD_ANSWER');
        if (up.file.print !== await print) {
          await call('DELETE /api/files/:id', { id }, undefined, { signal });
          if (twice) { refuse(id, UP.broken); return; }
          twice = true;
          continue;
        }
        if (signal.aborted) return;
        lives.delete(id); files.delete(id);
        void keepCopy(keyOf(id), null);
        put(id, { state: 'ready', why: '', sent: up.file.size, size: up.file.size, name: up.file.name, ref: up.file });
        say(UP.ready(up.file.name));
        return;
      } catch (e) {
        if (signal.aborted) return;
        if (!(e instanceof Trouble)) throw e;
        if (e.kind === 'refused' && (FINAL.has(e.code) || whyOf(e) === 'type')) { refuse(id, wordsFor(e, OWN)); return; }
        // The page learns in a moment that it is offline or signed out. The loop then waits above for as long as it takes.
        if (e.kind === 'offline' || e.code === 'SIGN_IN') { await rest(1_000, signal); continue; }
        put(id, { state: 'paused', why: UP.retries });
        await rest(waitOf(++fails), signal);
      }
    }
  } catch (e) { refuse(id, wordsFor(e)); throw e; } finally { leave(); }
}
function refuse(id: string, why: string): void {
  lives.delete(id); files.delete(id);
  void keepCopy(keyOf(id), null);
  if (!goingOf(id)) return;
  put(id, { state: 'refused', why });
  say(`${goingOf(id)!.name}. ${why}`);
}
const enter = (id: string, name: string, size: number, state: State, why = ''): void => {
  going.set(new Map(going.get()).set(id, { id, name, size, state, sent: 0, parts: 1, why, note: '', ref: null }));
};

/** Sends a file at once, and gives the number that a draft keeps. */
export function begin(file: File): string {
  const id = newId();
  owner ||= me()?.id ?? '';
  enter(id, file.name, file.size, file.size ? 'going' : 'refused', file.size ? '' : UP.empty);
  if (file.size) void go(id, file); else say(`${file.name}. ${UP.empty}`);
  return id;
}
/** A draft opened again names a file that has not arrived: this device goes on with it when it still has it. */
export async function goOn(id: string, name: string, size: number): Promise<void> {
  if (goingOf(id)) return;
  enter(id, name, size, 'paused', UP.waits);
  const kept = (await copyOf(keyOf(id)))?.data;
  if (!goingOf(id) || lives.has(id)) return;
  if (kept instanceof File) { void go(id, kept); return; }
  try {
    while (!reachable() && goingOf(id)) await rest(null, always);
    if (!goingOf(id)) return;
    const up = await call('GET /api/files/:id', { id });
    if (up.state === 'ready' && up.file) { put(id, { state: 'ready', why: '', sent: size, ref: up.file, name: up.file.name }); return; }
    if (up.state === 'refused') { refuse(id, refusalOf(up.why ?? 'type')); return; }
    put(id, { state: 'lost', why: UP.lost, sent: arrivedOf(up) });
  } catch (e) { if (!(e instanceof Trouble)) throw e; put(id, { state: 'lost', why: UP.lost }); }
}
/** False when it is another file. A photo is compared as it left the first time, without what the camera wrote in it. */
export async function again(id: string, chosen: File): Promise<boolean> {
  let file = chosen;
  try { ({ file } = await leaving(chosen)); } catch { refuse(id, UP.unread); return true; }
  const was = goingOf(id);
  if (!was || lives.has(id)) return true;
  const now = chosenAgain(was, file, UP.other);
  put(id, now);
  if (now.state === 'lost') return false;
  void go(id, chosen);
  return true;
}
/** Stops a file, and takes away what the board has of it. */
export function stop(id: string): void {
  const was = goingOf(id);
  lives.get(id)?.abort();
  drop(id);
  // The board forgets by itself a file that nothing holds, 7 days later: a failure here loses nothing.
  if (was && was.state !== 'refused') void call('DELETE /api/files/:id', { id }).catch((e: unknown) => { if (!(e instanceof Trouble)) throw e; });
}
