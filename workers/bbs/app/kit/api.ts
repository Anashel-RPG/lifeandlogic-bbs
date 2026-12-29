// follows: edge, quiet, release
// The typed questions of the page to the board go through `call`. Their names, what they send and what they get are those of `shapes/doors.ts`. Some plain files are read with `fetch` where they are used.
import { asker, LIMITS, newId, Trouble } from '#hub-core/page/request';
import type { DoorName, In, Out } from '../../src/shapes/doors';
import { online, reachable, setOnline } from './cell';
import { read, whyOf, wordsFor } from './refusals';
import { copyOf, keepCopy } from './shelf';

export { newId, Trouble, whyOf, wordsFor };

type Names<P extends string> = P extends `${string}:${infer N}/${infer Rest}` ? N | Names<Rest> : P extends `${string}:${infer N}` ? N : never;
export type Where<K extends DoorName> = { readonly [N in Names<K>]: string | number };
export interface How {
  /** Give the window's signal: a window that closes ends its questions, and says nothing. */
  readonly signal?: AbortSignal;
  /** The id of a write that may be sent again. Without it, each write has its own. */
  readonly once?: string;
  /** Leaves also when the person works offline: a sign-out, and the first question of a page that opens. */
  readonly through?: boolean;
}
type Rest<K extends DoorName> = undefined extends In<K> ? [input?: undefined, how?: How] : Record<never, never> extends In<K> ? [input?: In<K>, how?: How] : [input: In<K>, how?: How];

/** `1-3f9a0c12`: the number of the release, then the print of its files. */
export const release = (): string => document.querySelector<HTMLMetaElement>('meta[name="release"]')?.content ?? 'none';

const heard = new Set<(trouble: Trouble) => void>();
/** The store hears here that a session ended. */
export const onTrouble = (fn: (trouble: Trouble) => void): void => { heard.add(fn); };
const ask = asker({ get release() { return release(); } });

/** What comes back without the network. A search, a chat, the operator's console and the state of an account are always asked. */
const KEPT = new Set<DoorName>([
  'GET /api/hello', 'GET /api/desk', 'GET /api/desk/board', 'GET /api/people/:id', 'GET /api/mail', 'GET /api/mail/:id', 'GET /api/mail/folders', 'GET /api/drafts', 'GET /api/drafts/:id',
  'GET /api/conferences/:id', 'GET /api/conferences/:id/posts', 'GET /api/conferences/:id/posts/:n', 'GET /api/conferences/:id/library', 'GET /api/dates', 'GET /api/dates/:id',
  'GET /api/conferences/:id/talks', 'GET /api/conferences/:id/talks/:n', 'GET /api/conferences/:id/posts/:n/above',
]);

/** The version of each conference that its line said last. With it, the door may answer from a copy near the reader that is not older, and a post that thousands hear of costs its conference
 *  a few questions. After a write of this page nothing is known any more, and the next question gets what is true at this moment. */
const said = new Map<string, number>(), SHARED = new Set<DoorName>(['GET /api/conferences/:id', 'GET /api/conferences/:id/posts', 'GET /api/conferences/:id/posts/:n',
  'GET /api/conferences/:id/talks', 'GET /api/conferences/:id/talks/:n', 'GET /api/conferences/:id/posts/:n/above', 'GET /api/conferences/:id/find', 'GET /api/conferences/:id/announcements']);
export const heardVersion = (conference: string, v: number): void => { said.set(conference, v); };

/** The address of a door. A name that lacks its value is a fault of our code, and never a request to another address. */
export function addressOf(door: string, where: Readonly<Record<string, string | number>>, asked?: unknown): string {
  const path = door.slice(door.indexOf(' ') + 1).replace(/:(\w+)/g, (_, name: string) => {
    const value = where[name];
    if (value === undefined || value === '') throw new Error(`« ${door} » needs « ${name} »`);
    return encodeURIComponent(value);
  });
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(asked ?? {})) if (value !== undefined && value !== null) query.set(name, String(value));
  return query.size ? `${path}?${query}` : path;
}
/** A saved read can answer while offline or after a timeout, but a refusal still reaches the window. */
export async function call<K extends DoorName>(door: K, where: Where<K>, ...[input, how = {}]: Rest<K>): Promise<Out<K>> {
  const reads = door.startsWith('GET '), method = door.slice(0, door.indexOf(' ')) as 'POST' | 'PUT' | 'DELETE';
  const path = addressOf(door, where, reads ? input : undefined), kept = KEPT.has(door) ? path.replace(/^(\/api\/desk\/board)\?.*/, '$1') : '', { signal } = how;
  // The device uses one saved copy across versions, so a version learned online cannot hide that copy offline.
  const v = SHARED.has(door) ? said.get(String((where as Readonly<Record<string, string | number>>)['id'])) : undefined;
  const address = v === undefined ? path : `${path}${path.includes('?') ? '&' : '?'}v=${v}`;
  signal?.throwIfAborted();
  const off = (): Trouble => new Trouble('offline', 'OFFLINE', { data: { why: 'byChoice' } });
  const fromCopy = async (): Promise<Out<K> | null> => (kept ? ((await copyOf(kept))?.data as Out<K> | undefined) ?? null : null);
  if (online.get().chosen && !how.through) {
    const copy = await fromCopy();
    signal?.throwIfAborted();
    if (copy === null) throw off();
    return copy;
  }
  try {
    // A part of a file has a minute, then one second for each 50 KB: a slow phone is not cut at each try.
    const part = input as unknown, limit = part instanceof Blob ? LIMITS.file + Math.ceil(part.size / 50) : 'write', more = signal ? { signal } : {};
    const got = await (reads ? ask<Out<K>>(address, { limit: 'read', ...more }) : ask<Out<K>>(path, { limit, id: how.once ?? newId(), body: input, method, ...more }));
    if (!reads) said.clear();
    setOnline({ on: true });
    if (kept) void keepCopy(kept, got);
    return got;
  } catch (e) {
    if (!(e instanceof Trouble)) throw e;
    const trouble = read(e);
    if (trouble.kind === 'offline') { if (!online.get().chosen) setOnline({ on: false }); }
    // Any answer, a refusal too, says that the board is there.
    else if (trouble.status) setOnline({ on: true });
    for (const fn of heard) fn(trouble);
    const copy = trouble.kind === 'offline' || trouble.kind === 'slow' ? await fromCopy() : null;
    signal?.throwIfAborted();
    if (copy !== null) return copy;
    throw trouble;
  }
}

/** Null when the window closed meanwhile, or when our own code failed: that one goes to the fault reporter. */
export const troubleOf = (error: unknown): Trouble | null => (error instanceof Trouble ? error : null);
export const isOff = (error: unknown): boolean => error instanceof Trouble && error.kind === 'offline';
export { LIMITS, reachable };
