// follows: owner, queue, vault
import { refuse, unwrap, type Refusal } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import { failed, log } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import { nameOf } from '#hub-core/object/name';
import { quoted, tablesIn } from '#hub-core/object/tables';
import { waitAfter } from '#hub-core/object/wait';

/** What a place answers: how many things it has just removed, and whether some are left. A second visit finds nothing and answers 0. */
export interface Emptied { gone: number; more: boolean }
/** Removes one page of what a place holds of this number. It bears being called again, and throws when it does not know. */
export type Place = (who: string, signal: AbortSignal) => Promise<Emptied | Refusal>;
export interface Erasing {
  /** Every place outside this object. Their names are those of stores.txt. */
  readonly places: Readonly<Record<string, Place>>;
  /** What an erase leaves where it is, by its name in stores.txt. The receipt says it to the person. */
  readonly stays: readonly string[];
  /** Empties this object's own rows, once every place is empty: `() => emptyObject(this.ctx.storage, STAYS)`. It says how many. */
  own(who: string): number;
  /** The last act: the receipt goes outside, and the line of a list that finds the owner leaves. It can run twice. */
  last?(receipt: Receipt, signal: AbortSignal): Promise<unknown>;
}
/** Numbers, dates and names of places. No word of the person. */
export interface Receipt { who: string; asked: string; ended: string | null; gone: Record<string, number>; stays: readonly string[] }
/** For the page that follows an erase: `waiting` names each place that is not finished, its visit, and the tries that failed. */
export interface Erasure extends Receipt { waiting: { place: string; visit: number; tries: number; next: string }[] }

/** `next` is null when the place is finished. `found` is what this visit has removed so far. */
interface Stop { gone: number; found: number; visit: number; next: number | null; tries: number; since: number }
interface Open { asked: number; stops: Record<string, Stop> }
const OPEN = 'erasing:', DONE = 'erased:', SELF = 'self', DAY = 86_400_000, SECONDS = 30, SLICE = 300_000;
const iso = (at: number): string => new Date(at).toISOString();
const fresh = (at: number): Stop => ({ gone: 0, found: 0, visit: 1, next: at, tries: 0, since: at });
/** « acme » or « acme:room7 ». The line « erased » stays for good, so an address and a name with a space are refused. */
const numberOf = (who: string): string => { for (const part of who.split(':')) nameOf(part); return who; };

/** The refusal of what is erased, or of what is being erased. Every method asks it first, and again after each wait, before it writes. */
export const erased = (storage: DurableObjectStorage, who: string): Refusal | undefined =>
  storage.kv.get(OPEN + who) ?? storage.kv.get(DONE + who) ? refuse('NOT_FOUND', 'erased') : undefined;

const free = (places: Erasing['places']): string[] => {
  if (Object.hasOwn(places, SELF)) throw new RangeError('« self » is the object itself, and no place outside has this name');
  return Object.keys(places);
};

/** Writes « erased » and every place that is owed, in one write. Asked again, it changes nothing. Call `this.wakeFor('erase')` just before. */
export function beginErase(storage: DurableObjectStorage, who: string, { places }: Erasing): Erasure {
  const now = Date.now();
  if (!erased(storage, numberOf(who))) storage.kv.put(OPEN + who, { asked: now, stops: Object.fromEntries(free(places).map((name) => [name, fresh(now)])) } satisfies Open);
  return erasureOf(storage, who)!;
}

/** Where an erase stands, or null when nobody asked for one. */
export function erasureOf(storage: DurableObjectStorage, who: string): Erasure | null {
  const done = storage.kv.get<Receipt>(DONE + who), open = storage.kv.get<Open>(OPEN + who);
  if (done) return { ...done, waiting: [] };
  if (!open) return null;
  const waiting = Object.entries(open.stops).flatMap(([place, { visit, tries, next }]) => (next === null ? [] : [{ place, visit, tries, next: iso(next) }]));
  return { ...receiptOf(who, open, [], null), waiting };
}
const receiptOf = (who: string, { asked, stops }: Open, stays: readonly string[], ended: number | null): Receipt =>
  ({ who, asked: iso(asked), ended: ended === null ? null : iso(ended), gone: Object.fromEntries(Object.entries(stops).map(([name, stop]) => [name, stop.gone])), stays });

/**
 * Every erase of this object, as one job of the base: `jobs() { return { erase: eraseJob(this.ctx.storage, …), … }; }`
 * An object that is erased whole, and that erases one person inside it too, has this one job and says which erase a number gets:
 * `(who) => who === this.#me ? this.#whole : this.#person`. A second job would empty the whole object for one person.
 */
export function eraseJob(storage: DurableObjectStorage, erasing: Erasing | ((who: string) => Erasing)): Job {
  const of = typeof erasing === 'function' ? erasing : () => erasing;
  return { seconds: 600, async run(signal) {
    for (const began = Date.now(); ;) {
      const turn = nextStop(storage, (who) => free(of(who).places));
      if (!turn || turn.stop.next! > Date.now()) return turn && turn.stop.next;
      if (Date.now() - began > SLICE) return Date.now();
      await visit(storage, of(turn.who), turn, signal);
      signal.throwIfAborted();
    }
  } };
}

interface Turn { who: string; name: string; stop: Stop }
/** The place that has waited longest. A place that a newer release added is owed too, and the object itself comes when every place is finished. */
function nextStop(storage: DurableObjectStorage, namesOf: (who: string) => readonly string[]): Turn | null {
  let first: Turn | null = null;
  for (const [key, { stops }] of storage.kv.list<Open>({ prefix: OPEN })) {
    const who = key.slice(OPEN.length), now = Date.now(), { [SELF]: self = fresh(now), ...outside } = { ...Object.fromEntries(namesOf(who).map((name) => [name, fresh(now)])), ...stops };
    const left = Object.entries(outside).filter(([, stop]) => stop.next !== null);
    for (const [name, stop] of left.length ? left : [[SELF, self] as const]) if (!first || stop.next! < first.stop.next!) first = { who, name, stop };
  }
  return first;
}

async function visit(storage: DurableObjectStorage, erasing: Erasing, { who, name, stop }: Turn, above: AbortSignal): Promise<void> {
  const tries = stop.tries + 1, about = { job: 'erase', kind: name, owner: who };
  const save = (changed: Partial<Stop>): Open => {
    const open = storage.kv.get<Open>(OPEN + who)!, next = { asked: open.asked, stops: { ...open.stops, [name]: { ...stop, ...changed } } };
    storage.kv.put(OPEN + who, next);
    return next;
  };
  save({ tries, next: Date.now() + waitAfter(tries) }); // the next try is written before this one
  try {
    if (name === SELF) return await close(storage, erasing, who, (mine) => save({ tries, next: Date.now() + waitAfter(tries), gone: stop.gone + mine }), above);
    const place = Object.hasOwn(erasing.places, name) ? erasing.places[name] : undefined;
    if (!place) throw new ReferenceError('no place has this name in the code');
    const { gone, more } = unwrap(await within(SECONDS, (signal) => place(who, signal), above));
    if (!Number.isSafeInteger(gone) || typeof more !== 'boolean') throw new TypeError('a place says how many things it removed, and whether some are left');
    if (more && !gone) throw new Error('some are left and none was removed');
    const found = stop.found + gone, now = Date.now(), all = { gone: stop.gone + gone, tries: 0 };
    if (more) save({ ...all, found, next: now, since: now });
    // A write that was on its way can land after a visit. The place is finished when a visit made a day after the last one finds nothing.
    else save({ ...all, found: 0, visit: stop.visit + 1, next: stop.visit > 1 && !found ? null : now + DAY, since: now + DAY });
  } catch (e) {
    failed(Date.now() - stop.since >= DAY ? 'OWED_LATE' : 'JOB_FAILED', e, { ...about, tries });
  }
}

/** The object's own rows, then the last act, then the one line that stays. */
async function close(storage: DurableObjectStorage, erasing: Erasing, who: string, counted: (mine: number) => Open, above: AbortSignal): Promise<void> {
  const open = storage.transactionSync(() => counted(erasing.own(who))), receipt = receiptOf(who, open, erasing.stays, Date.now());
  await within(SECONDS, async (signal) => { await erasing.last?.(receipt, signal); }, above);
  storage.transactionSync(() => {
    storage.kv.put(DONE + who, receipt);
    storage.kv.delete(OPEN + who);
  });
  log('job', { job: 'erase', owner: who, count: Object.values(receipt.gone).reduce((sum, n) => sum + n, 0) });
}

/** For an object that another one visits: it writes « erased » and removes, in one write. A late event then finds the line and writes nothing. */
export const eraseHere = (storage: DurableObjectStorage, who: string, own: () => number): Emptied => storage.transactionSync(() => {
  const now = iso(Date.now()), gone = own();
  if (!erased(storage, numberOf(who))) storage.kv.put(DONE + who, { who, asked: now, ended: now, gone: {}, stays: [] } satisfies Receipt);
  return { gone, more: false };
});

/** The other jobs of an object that is erased whole. They stop with it, so nothing that was owed writes or leaves. */
export const whileHere = (storage: DurableObjectStorage, who: string, jobs: Readonly<Record<string, Job>>): Record<string, Job> =>
  Object.fromEntries(Object.entries(jobs).map(([name, { seconds, run }]) => [name, { seconds, run: (signal: AbortSignal) => (erased(storage, who) ? null : run(signal)) }]));

/** What was received from outside and stored raw, and the trail of who read a client's data. Only the owner's yes removes them, by hand. */
const RAW = ['intake', 'heads', 'labels', 'trail'];
/** Removes one page of a folder of one owner, « acme/ » or « acme/pictures/ ». An empty name would be the whole bucket, so it is refused. */
export async function emptyFolder(files: R2Bucket, folder: string): Promise<Emptied> {
  const owner = nameOf(folder.split('/', 1)[0]!);
  if (!/^[^/]+\/([^/]+\/)*$/.test(folder) || RAW.includes(owner)) throw new RangeError('this is not the folder of one owner');
  const { objects, truncated } = await files.list({ prefix: folder });
  if (objects.length) await files.delete(objects.map((o) => o.key));
  return { gone: objects.length, more: truncated };
}

/** The entries that say where an object stands. Without its steps it would make its tables again, and without its marks it would forget the erase. */
const STAYS = /^(steps|due|opened)$|^eras(ed|ing):/;
/**
 * Removes every row and every entry, and keeps the tables. deleteAll() would take the line « erased » with it.
 * `stays` is the list of the receipt: a table or an entry that it names by its line of stores.txt, « Client.reads », is left as it is.
 */
export const emptyObject = (storage: DurableObjectStorage, stays: readonly string[] = []): number => storage.transactionSync(() => {
  const { sql, kv } = storage, left = stays.flatMap((s) => /^\w+\.(.+)$/.exec(s)?.[1] ?? []);
  const leaves = (name: string): boolean => !left.some((l) => (l.includes('<') ? name.startsWith(l.split('<')[0]!) : l === name));
  const all = tablesIn(sql).filter((t) => leaves(t.name)), tables = all.filter((t) => t.kind === 'table'), indexes = all.filter((t) => t.kind === 'index');
  let gone = 0;
  sql.exec('PRAGMA defer_foreign_keys = TRUE'); // a row may leave before the row that points to it
  // A trigger can write in a table that is already empty, so the tables are read until all of them are.
  for (let turn = 1, found = 1; found; turn++) {
    if (turn > 5) throw new Error('a trigger writes rows again as they leave');
    found = 0;
    for (const t of tables.map(({ name }) => quoted(name))) {
      const { n } = sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`).one();
      if (n) sql.exec(`DELETE FROM ${t}`);
      found += n;
    }
    gone += found;
  }
  // A search index keeps the words of a deleted row until it is told to forget them. A « vocab » only reads an index.
  for (const { name, made } of indexes.filter((i) => !/\busing\s+fts5vocab\b/i.test(i.made))) {
    const t = quoted(name), outside = /\bcontent\s*=/i.test(made);
    if (!outside) sql.exec(`DELETE FROM ${t}`);
    sql.exec(`INSERT INTO ${t} (${t}) VALUES (?)`, outside ? 'delete-all' : 'optimize');
  }
  const keys: string[] = []; // the names alone: all the values at once could pass the memory of the object
  for (const [key] of kv.list()) if (!STAYS.test(key) && leaves(key)) keys.push(key);
  for (const key of keys) kv.delete(key);
  return gone + keys.length;
});

/** Rows that end by themselves: each table has a column `ends`, a time, with its index. One page at each ring, and the next ring at the next end. */
export const endRows = (sql: SqlStorage, tables: readonly string[], page = 500): Job => ({ seconds: 60, run() {
  let next: number | null = null;
  for (const t of tables.map(quoted)) {
    sql.exec(`DELETE FROM ${t} WHERE rowid IN (SELECT rowid FROM ${t} WHERE ends <= ? ORDER BY ends LIMIT ?)`, Date.now(), page);
    const { first } = sql.exec<{ first: number | null }>(`SELECT MIN(ends) AS first FROM ${t}`).one();
    if (first !== null) next = Math.min(next ?? first, first);
  }
  return next;
} });
