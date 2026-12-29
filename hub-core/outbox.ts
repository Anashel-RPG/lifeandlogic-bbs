// follows: owner, queue
import { within } from '#hub-core/limit';
import { failed, log, type Fields } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import { waitAfter } from '#hub-core/object/wait';
import type { Step } from '#hub-core/steps';

/** The step that a class adds to its own list before it owes anything. */
export const OWED: Step = {
  name: 'owed',
  sql: `CREATE TABLE owed (kind TEXT NOT NULL, target TEXT NOT NULL, ref TEXT NOT NULL, mark TEXT NOT NULL, since INTEGER NOT NULL,
    tries INTEGER NOT NULL, next INTEGER NOT NULL, waiting TEXT, PRIMARY KEY (kind, target)) WITHOUT ROWID; CREATE INDEX owed_next ON owed (next)`,
};

/** One thing owed to another place. `ref` points to the record. `key` is the same for each try, so the receiver takes a second one without effect. */
export interface Owed { readonly kind: string; readonly target: string; readonly ref: string; readonly key: string; readonly since: number; readonly tries: number }
/** The receiver named the time of the next try. Half a day at most. A time that is past counts as no time. */
export interface Later { readonly again: number }
/**
 * Reads the record as it is now and sends it. It returns when the receiver has it, and throws when it must be tried again.
 * « refused »: no try of this change will pass. « held »: a person decides. Both go to the waiting list.
 */
export type Handler = (owed: Owed, signal: AbortSignal) => Promise<void | 'refused' | 'held' | Later>;

const DAY = 86_400_000, HALF_DAY = DAY / 2;
interface Row extends Record<string, SqlStorageValue> { kind: string; target: string; ref: string; mark: string; since: number; tries: number; next: number; waiting: string | null }

/**
 * Written in the same write as the change that causes it, beside `this.wakeFor('outbox')`, with no wait between the three.
 * A newer change for the same target takes the row's place. It keeps the row's patience, unless what stood there was refused: the new one may pass.
 */
export function addOwed(sql: SqlStorage, kind: string, target: string, ref: string): void {
  const now = Date.now();
  sql.exec(
    `INSERT INTO owed (kind, target, ref, mark, since, tries, next) VALUES (?, ?, ?, ?, ?, 0, ?)
     ON CONFLICT (kind, target) DO UPDATE SET ref = excluded.ref, mark = excluded.mark,
       next = CASE WHEN tries = 0 OR waiting = 'refused' THEN excluded.next ELSE next END,
       since = CASE waiting WHEN 'refused' THEN excluded.since ELSE since END,
       tries = CASE waiting WHEN 'refused' THEN 0 ELSE tries END, waiting = NULLIF(waiting, 'refused')`,
    kind, target, ref, crypto.randomUUID(), now, now,
  );
}

/** Forgets what is owed of one kind, because its reason is gone: the letters of a person who ends every session. */
export const dropOwed = (sql: SqlStorage, kind: string): void => void sql.exec('DELETE FROM owed WHERE kind = ?', kind);

/** When something is next owed, or null. */
export const nextOwed = (sql: SqlStorage): number | null => sql.exec<{ next: number | null }>('SELECT MIN(next) AS next FROM owed').one().next;

/** For the status page: how many rows are owed, since when the oldest one is, and how many wait for a person. */
export const owedNow = (sql: SqlStorage): { count: number; since: number | null; waiting: number } =>
  sql.exec<{ count: number; since: number | null; waiting: number }>('SELECT COUNT(*) AS count, MIN(since) AS since, COUNT(waiting) AS waiting FROM owed').one();

/** What a person should look at: a day old, refused, held, or of a kind that the code does not know. Each one is still tried twice a day. */
export const waiting = (sql: SqlStorage, most = 100): { kind: string; target: string; ref: string; since: number; tries: number; waiting: string }[] =>
  sql.exec<Row & { waiting: string }>('SELECT kind, target, ref, since, tries, waiting FROM owed WHERE waiting IS NOT NULL ORDER BY since LIMIT ?', most).toArray();

/** A person asks for a try now. False when nothing of this name is owed. The object then says `this.wakeFor('outbox')`. */
export const tryAgain = (sql: SqlStorage, kind: string, target: string): boolean =>
  sql.exec('UPDATE owed SET tries = 0, next = ?, waiting = NULL WHERE kind = ? AND target = ?', Date.now(), kind, target).rowsWritten > 0;

/** `seconds` is the limit of one row, 300 at most. `about` says whose object it is, in the line of a failure. */
export interface Limits { page?: number; atOnce?: number; seconds?: number; about?: Fields }
type Handlers = Readonly<Record<string, Handler>>;
interface How { page: number; atOnce: number; seconds: number; about: Fields; open: number; signal: AbortSignal }

/** The outbox, as one job of the base object: `jobs() { return { outbox: outbox(this.ctx.storage.sql, { mail: … }) }; }` */
export const outbox = (sql: SqlStorage, handlers: Handlers, { page = 100, atOnce = 5, seconds = 20, about = {} }: Limits = {}): Job => {
  if (!(seconds > 0 && seconds <= 300)) throw new RangeError('one owed row has 300 seconds at most');
  if (!(page >= 1 && atOnce >= 1)) throw new RangeError('an outbox that serves no row would ring for ever');
  // No row begins after `open`, so the job always ends by itself. A job that is cut would make every row wait for its own patience.
  const open = Math.min(Math.ceil(page / atOnce) * seconds, 240);
  return { seconds: open + seconds + 5, run: (signal) => serveOwed(sql, handlers, { page, atOnce, seconds, about, open: open * 1000, signal }) };
};

async function serveOwed(sql: SqlStorage, handlers: Handlers, how: How): Promise<number | null> {
  const began = Date.now(), due = sql.exec<{ kind: string; target: string }>('SELECT kind, target FROM owed WHERE next <= ? ORDER BY next LIMIT ?', began, how.page).toArray();
  await Promise.all(Array.from({ length: how.atOnce }, async () => {
    for (let one = due.shift(); one && !how.signal.aborted && Date.now() - began < how.open; one = due.shift()) await serveOne(sql, handlers, one.kind, one.target, how);
  }));
  return nextOwed(sql);
}

async function serveOne(sql: SqlStorage, handlers: Handlers, kind: string, target: string, how: How): Promise<void> {
  // Read again: the row may have changed since its page was read.
  const [row] = sql.exec<Row>('SELECT * FROM owed WHERE kind = ? AND target = ?', kind, target), now = Date.now();
  if (!row || row.next > now) return;
  const { ref, mark, since } = row, tries = row.tries + 1, about = { ...how.about, job: 'outbox', kind, tries }, handler = Object.hasOwn(handlers, kind) ? handlers[kind] : undefined;
  const put = (why: string | null, next: number): void => {
    sql.exec('UPDATE owed SET waiting = ?, next = ? WHERE kind = ? AND target = ?', why, next, kind, target);
  };
  /** Not done. After a day a person is told, and the row is tried twice a day. */
  const later = (at: number, e?: unknown): void => {
    const [here] = sql.exec<Row>('SELECT * FROM owed WHERE kind = ? AND target = ?', kind, target), ended = Date.now(), late = ended - (here?.since ?? since) >= DAY;
    if (late || e !== undefined) failed(late ? 'OWED_LATE' : 'JOB_FAILED', e, about);
    // No try is counted: a corrected change, or a person who asks for a try, came during the call. It leaves at once.
    if (!here?.tries) return;
    const why = here.waiting ?? (late ? 'a day old' : null);
    put(why, why ? ended + HALF_DAY : at);
  };
  // The next try is written before this one, on this row alone.
  sql.exec('UPDATE owed SET tries = ?, next = ? WHERE kind = ? AND target = ?', tries, now + (row.waiting ? HALF_DAY : waitAfter(tries)), kind, target);
  let end: void | 'refused' | 'held' | 'no handler' | Later = 'no handler';
  try {
    if (handler) end = await within(how.seconds, (signal) => handler({ kind, target, ref, key: `${kind}.${mark}`, since, tries }, signal), how.signal);
  } catch (e) {
    return later(Date.now() + waitAfter(tries), e ?? new Error('the handler threw nothing')); // a long try waits as long as a short one
  }
  if (typeof end === 'object') {
    // « Now » and a past time name nothing: a receiver that always says so would be asked each second.
    const ended = Date.now();
    return later(end.again > ended ? Math.min(Math.max(Math.ceil(end.again), ended + 1000), ended + HALF_DAY) : ended + waitAfter(tries));
  }
  if (!sql.exec('SELECT 1 FROM owed WHERE kind = ? AND target = ? AND mark = ?', kind, target, mark).toArray().length) {
    // A newer change came during the call. It has not been sent, whatever this answer says, and it leaves at once.
    sql.exec('UPDATE owed SET tries = 0, next = ?, since = ?, waiting = NULL WHERE kind = ? AND target = ?', Date.now(), Date.now(), kind, target);
  } else if (end) {
    failed('OWED_REFUSED', undefined, { ...about, why: end.replace(' ', '_') });
    put(end, Date.now() + HALF_DAY);
  } else {
    sql.exec('DELETE FROM owed WHERE kind = ? AND target = ?', kind, target);
    if (row.waiting) log('repaired', about);
  }
}
