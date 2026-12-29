// follows: binding, quiet, door
import { isRefusal, Refused, refuse, tell, unwrap, WORDS, type Refusal, type Word } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import { failed, follow, log, noted } from '#hub-core/log';

/** The default fetch of a Worker that only answers its neighbours: nothing is there. */
export const closed = { fetch: (): Response => new Response(null, { status: 404 }) };

/** What a private method sends back: its value, or its refusal as a value, because the class of an error is lost on the way. */
export type Answer<T> = Promise<T | Refusal>;

/**
 * The whole inside of a private method. It goes on under the caller's number, writes one line, and lets nothing out but the value or one word.
 * `route` is « Class.method », as in the table of the doors.
 */
export function answer<T>(route: string, number: unknown, work: () => T | Promise<T>, caller?: string): Answer<T> {
  return follow(number, async () => {
    const from = Date.now();
    let word: Word | undefined;
    try {
      const value = await work();
      if (isRefusal(value)) word = value.refused;
      return value;
    } catch (e) {
      const told = tell(e, true);
      word = told.error;
      return refuse(word, told.why);
    } finally {
      log('request', { ...noted(), route, caller, word, status: word ? WORDS[word] : 200, ms: Date.now() - from });
    }
  });
}

/**
 * Asks a neighbour one question and waits for a stated time. A refusal is thrown at the door as its word.
 * Silence is « try again »: a right, a session, an owner or an amount is never guessed. The wait ends, the act may still happen:
 * a call that writes gives the id of its act, so that asking again is one act. `door` names the neighbour in our log.
 */
export async function ask<T>(call: () => Promise<T>, seconds: number, door?: string): Promise<Exclude<Awaited<T>, Refusal>> {
  try {
    return unwrap(await within(seconds, call)) as Exclude<Awaited<T>, Refusal>;
  } catch (e) {
    if (e instanceof Refused) throw e;
    failed('NEIGHBOUR_SILENT', e, { kind: door });
    throw new Refused('TRY_AGAIN');
  }
}

/** A thing to show, with the time it was asked. `late` says that the neighbour is silent and that this is the last one we had. */
export interface Shown<T> { readonly value: T; readonly at: number; readonly late: boolean }

/**
 * The last good answers, for things to show only: a name, a picture, how many are left. In memory, so a new copy of the Worker knows nothing.
 * When the thing belongs to an account, the key begins with it.
 * After a silence the neighbour is left alone for `rest` seconds, whatever the key. So each neighbour has a LastKnown of its own.
 */
export class LastKnown<T> {
  readonly #how: { readonly seconds: number; readonly fresh: number; readonly rest: number; readonly most: number };
  readonly #kept = new Map<string, { value: T; at: number }>();
  #silentAt = -Infinity;
  constructor(how: { seconds: number; fresh: number; rest: number; most: number }) { this.#how = how; }

  /** The answer, or the last one known, or null when there is none: the page then does without it. */
  async of(key: string, call: () => Answer<T>, door?: string): Promise<Shown<T> | null> {
    const now = Date.now(), had = this.#kept.get(key);
    if (had && Math.abs(now - had.at) < this.#how.fresh * 1000) return { ...had, late: false };
    if (Math.abs(now - this.#silentAt) >= this.#how.rest * 1000) {
      let spoke = false;
      try {
        const value = (await ask(async () => { const said = await call(); spoke = true; return said; }, this.#how.seconds, door)) as T;
        this.#keep(key, { value, at: now });
        return { value, at: now, late: false };
      } catch (e) {
        // A real no, such as « it does not exist », ends what we knew. What was erased is not shown again.
        if (e instanceof Refused && e.word !== 'TRY_AGAIN' && e.word !== 'WAIT') { this.#kept.delete(key); throw e; }
        // A neighbour that says « try again » is there. The trouble is with this one thing, and the others are still asked.
        if (!spoke || (e as Refused).word === 'WAIT') this.#silentAt = Date.now();
      }
    }
    const last = this.#kept.get(key);
    return last ? { ...last, late: true } : null;
  }

  #keep(key: string, kept: { value: T; at: number }): void {
    this.#kept.delete(key);
    this.#kept.set(key, kept);
    for (const oldest of this.#kept.keys()) { if (this.#kept.size <= this.#how.most) break; this.#kept.delete(oldest); }
  }
}

/** For a test: all that a neighbour can call on a class, whatever TypeScript calls « private ». Compare it with the contract. */
export function methodsOf(door: { readonly prototype: object }): string[] {
  const names = new Set<string>();
  for (let at: object = door.prototype; at !== Object.prototype; at = Object.getPrototypeOf(at) as object) for (const name of Object.getOwnPropertyNames(at)) names.add(name);
  names.delete('constructor');
  return [...names].sort();
}
