// follows: need, simple
// What this device keeps for one member: copies of what was open, and the messages that wait. One database for each member's number. It leaves with the session.
//   copies   { key: the door and what was asked, at, data }     read when there is no network     the 400 newest
//   waiting  { turn, … }                                        a message until it left           no limit
const COPIES = 'copies', WAITING = 'waiting', MOST = 400;
export interface Copy { readonly key: string; readonly at: number; readonly data: unknown }

let owner = '', base: Promise<IDBDatabase | null> = Promise.resolve(null);
const nameOf = (num: string): string => `bbs-${num}`;
/** One answer of the browser's store. */
const done = <T>(asked: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { asked.onsuccess = () => ok(asked.result);
asked.onerror = () => no(asked.error); });

function start(num: string): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    try {
      const asked = indexedDB.open(nameOf(num), 1);
      asked.onupgradeneeded = () => {
        asked.result.createObjectStore(COPIES, { keyPath: 'key' }).createIndex('at', 'at');
        asked.result.createObjectStore(WAITING, { keyPath: 'id' });
      };
      asked.onsuccess = () => { const db = asked.result; db.onversionchange = () => db.close(); ok(db); };
      // A private window may keep nothing. The board then works without a copy.
      asked.onerror = () => ok(null);
      asked.onblocked = () => ok(null);
    } catch { ok(null); }
  });
}
/** Opens what belongs to this member, and closes what belongs to another one. */
export async function belongTo(num: string): Promise<void> {
  if (num === owner) { await base; return; }
  const was = base;
  owner = num;
  base = num ? start(num) : Promise.resolve(null);
  (await was)?.close();
  await base;
}
export const ownerOf = (): string => owner;

async function store<T>(name: string, mode: IDBTransactionMode, act: (s: IDBObjectStore) => Promise<T>, otherwise: T): Promise<T> {
  const db = await base;
  if (!db) return otherwise;
  try { return await act(db.transaction(name, mode).objectStore(name)); } catch { return otherwise; }
}

let puts = 0;
export async function keepCopy(key: string, data: unknown): Promise<void> {
  await store(COPIES, 'readwrite', async (s) => { await done(s.put({ key, at: Date.now(), data } satisfies Copy)); }, undefined);
  if (++puts % 50 === 0) await trim();
}
const trim = (): Promise<void> => store(COPIES, 'readwrite', async (s) => {
  for (const key of (await done(s.index('at').getAllKeys())).slice(0, -MOST)) await done(s.delete(key));
}, undefined);
export const copyOf = (key: string): Promise<Copy | null> => store(COPIES, 'readonly', async (s) => ((await done(s.get(key))) as Copy | undefined) ?? null, null);

/** False when the browser keeps nothing: the message then lives as long as the page. */
export const keepWaiting = (one: { readonly id: string }): Promise<boolean> => store(WAITING, 'readwrite', async (s) => { await done(s.put(one)); return true; }, false);
export const dropWaiting = (id: string): Promise<void> => store(WAITING, 'readwrite', async (s) => { await done(s.delete(id)); }, undefined);
export const allWaiting = <T extends { readonly at: number }>(): Promise<readonly T[]> =>
  store(WAITING, 'readonly', async (s) => ((await done(s.getAll())) as T[]).sort((a, b) => a.at - b.at), []);

/** `bbs.<what>.<number>…`: what this device keeps for a member, whoever wrote it. Everything leaves but what is of `num`. One browser has one member at a time. */
export function sweep(num: string): void {
  for (const box of [() => localStorage, () => sessionStorage]) try {
    for (const name of Object.keys(box())) { const of = /^bbs\.\w+\.([^.]+)/.exec(name)?.[1]; if (of && of !== 'visitor' && of !== num) box().removeItem(name); }
  } catch { /* this browser keeps nothing */ }
}
/** Nothing of `was` stays on this device: the entries, then the database, then the number. `now`: who is here instead.
 *  Whoever writes for a member looks at `bbs.me` first, so an autosave that comes late writes nothing. Gives how many messages were still waiting here. */
export async function forget(was: string, now: string): Promise<number> {
  sweep(now);
  const lost = owner === was ? (await allWaiting()).length : 0;
  // What the first script kept of the open fields, for a page that had to load again.
  try { sessionStorage.removeItem('first.typed'); } catch { /* nothing was kept */ }
  if (owner === was) await belongTo('');
  // The other tabs close theirs by themselves.
  await new Promise<void>((ok) => { try { const asked = indexedDB.deleteDatabase(nameOf(was)); asked.onsuccess = asked.onerror = asked.onblocked = () => ok(); } catch { ok(); } });
  if (noted('me') === was) note('me', '');
  // The number was still there while the database left, and somebody may have written.
  sweep(now);
  return lost;
}

/** The small facts of this device: who was here last, « Work Offline », the marks that have not left yet. */
export const noted = (key: string): string => { try { return localStorage.getItem(`bbs.${key}`) ?? ''; } catch { return ''; } };
export const note = (key: string, text: string): void => { try { if (text) localStorage.setItem(`bbs.${key}`, text); else localStorage.removeItem(`bbs.${key}`);
} catch { /* this browser keeps nothing */ } };
