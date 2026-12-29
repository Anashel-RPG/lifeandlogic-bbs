// follows: quiet, need, simple
/// <reference path="./channel.d.ts" />
// What the board says about its own work: the line of doors.txt that answers, and the rows that an object reads and writes.
// It leaves with the run itself, on a channel that Cloudflare gives to the listener once the run is over: no call, no wait, no line in a log.
// It counts and changes nothing. A fault in the counting loses the count, and the run goes on.
import { channel } from 'node:diagnostics_channel';

/** `d`: the line that answers. `r`: rows read and rows written since the last message of this object. Never a name, a number or an address. */
export interface Told { readonly d?: string; readonly r?: readonly [read: number, wrote: number] }

const line = channel('ll-bbs');
const say = (what: Told): void => { try { line.publish(what); } catch { /* the count is lost, and nobody waits for it */ } };

/** The line of doors.txt that answers this request, in our own words. */
export const told = (door: string): void => say({ d: door });

/** A run carries 256 KB of messages at most. After `FREE` messages, a long job tells several turns in one, a few more each time and never more than `MOST`.
 *  `QUIET` milliseconds later, it begins again.
 *  What is held back is lost when the object sleeps, so it stays under a fiftieth of the job. */
const FREE = 1000, MOST = 256, QUIET = 10_000, HELD = 64;

type Cursor = SqlStorageCursor<Record<string, SqlStorageValue>>;
type Seen = readonly [read: number, wrote: number];
/** The rows of one object. */
class Rows {
  #read = 0;
  #wrote = 0;
  #due = false;
  #turns = 0;
  #said = 0;
  #last = 0;
  #full = HELD;
  /** The cursors of this turn, each with what is already counted of it. */
  readonly #turn = new Map<Cursor, Seen>();
  /** Those of the turns before: a copy of a large object reads one for many turns. They are held weakly, so one that its owner let go is closed as if nobody counted it. */
  readonly #open = new Map<WeakRef<Cursor>, Seen>();

  add(read: number, wrote: number): void {
    this.#read += read;
    this.#wrote += wrote;
    if (this.#due) return;
    this.#due = true;
    // The end of the turn: whoever asked has read its rows by then.
    queueMicrotask(() => { this.#due = false; try { this.#tell(); } catch { /* not counted, and the run goes on */ } });
  }
  follow(cursor: Cursor): void {
    // One turn may ask thousands of questions. A cursor that did not move since the last look is read, and goes.
    if (this.#turn.size >= this.#full) {
      for (const [one, seen] of [...this.#turn]) { const now = this.#moved(one, seen); if (now === seen) this.#turn.delete(one); else this.#turn.set(one, now); }
      if (this.#turn.size > MOST) this.#turn.clear();
      this.#full = this.#turn.size + HELD;
    }
    this.#turn.set(cursor, [0, 0]);
    this.add(0, 0);
  }

  /** Adds what one cursor did since the last look, and gives what is counted of it now: `seen` itself when it did not move. */
  #moved(cursor: Cursor, seen: Seen): Seen {
    const now = [cursor.rowsRead, cursor.rowsWritten] as const;
    if (now[0] === seen[0] && now[1] === seen[1]) return seen;
    this.#read += now[0] - seen[0];
    this.#wrote += now[1] - seen[1];
    return now;
  }
  /** Reads every cursor. Those that moved last are at the end, and the first ones go when there are too many. */
  #look(): void {
    for (const [one, seen] of [...this.#open]) {
      const cursor = one.deref(), now = cursor && this.#moved(cursor, seen);
      if (now === seen) continue;
      this.#open.delete(one);
      if (now) this.#open.set(one, now);
    }
    for (const [cursor, seen] of this.#turn) this.#open.set(new WeakRef(cursor), this.#moved(cursor, seen));
    this.#turn.clear();
    this.#full = HELD;
    for (const one of this.#open.keys()) if (this.#open.size > HELD) this.#open.delete(one);
  }
  #tell(): void {
    this.#look();
    if (!this.#read && !this.#wrote) return;
    const now = Date.now();
    if (now - this.#last > QUIET) this.#said = 0;
    // What is held back goes with the next message of this object.
    if (++this.#turns < (this.#said < FREE ? 1 : Math.min(MOST, 1 + (this.#said - FREE) / 16))) return;
    const r = [this.#read, this.#wrote] as const;
    [this.#read, this.#wrote, this.#turns, this.#last] = [0, 0, 0, now];
    this.#said++;
    say({ r });
  }
}

type Method = (...given: unknown[]) => unknown;
/** Replaces one method on one object of the storage. The real one is looked up at each call, so what a test or the practice place puts there is still used. */
function over(object: object, name: string, count: (answer: unknown) => unknown): void {
  const real = (): Method => (Object.getPrototypeOf(object) as Record<string, Method>)[name]!;
  Object.defineProperty(object, name, { configurable: true, writable: true, value: (...given: unknown[]) => {
    const answer = real().apply(object, given);
    try { return count(answer); } catch { return answer; }
  } });
}
/** A list reads the entries that it gives, one by one. */
function* walked(entries: Iterable<unknown>, rows: Rows): Generator<unknown, void> { for (const one of entries) { rows.add(1, 0); yield one; } }

function meter({ sql, kv }: DurableObjectStorage): void {
  const rows = new Rows(), each = (read: number, wrote: number) => (answer: unknown) => { rows.add(read, wrote); return answer; };
  over(sql, 'exec', (cursor) => { rows.follow(cursor as Cursor); return cursor; });
  over(kv, 'get', each(1, 0));
  over(kv, 'put', each(0, 1));
  over(kv, 'delete', each(0, 1));
  over(kv, 'list', (entries) => walked(entries as Iterable<unknown>, rows));
}

/** The same class, with the count of its rows: `export class Person extends metered(PersonOwn) {}`. It is in place before the constructor, whose steps count too. */
// `any[]`: TypeScript asks for this exact form of a class that extends another one it does not know.
export function metered<C extends new (...given: any[]) => object>(Own: C): C {
  return class extends Own {
    constructor(...given: any[]) {
      try { meter((given[0] as DurableObjectState).storage); } catch { /* not counted, and it works */ }
      super(...given);
    }
  };
}
