// follows: door, quiet, simple
import { exit, Refused } from '#hub-core/door/refusal';
import type { Job } from '#hub-core/object/base';
import { accountOf } from '#hub-core/object/name';
import { askFor, CLOSED, HERE, OK, type Closing } from '#hub-core/page/closing';
import type { Step } from '#hub-core/steps';

/** Whose line it is, what it may do, and when that right ends: a date in milliseconds, always. The gate of the door writes it. Nothing in it comes from the caller. */
export interface Seat { readonly account: string; readonly person: string; readonly rights: readonly string[]; readonly until: number }
/** What a line keeps while the object sleeps. `numbered` is missing on the line of a page that never gave a number: it hears the bare « ask ». */
interface Kept extends Seat { readonly numbered?: boolean }

/** For shared editing only: the step that keeps each change, so that a page receives what it missed. */
export const CHANGES: Step = { name: 'changes', sql: 'CREATE TABLE changes (number INTEGER PRIMARY KEY, body TEXT NOT NULL)' };

const LINE = 'line', NUMBER = 'line-number', SEAT = 'x-seat', PERSON = /^[\w-]{1,64}$/, SWEEP = 100;
const tagOf = (person: string): string => `${LINE}:${person}`;
const upgrades = (request: Request): boolean => request.headers.get('upgrade')?.toLowerCase() === 'websocket';

/** At the door, once the gate has said who calls. Of the caller's request, only the number goes through: the last change that the page holds, `?at=41`. */
export async function openLine(object: { fetch(url: string, init: RequestInit): Promise<Response> }, request: Request, seat: Seat): Promise<Response> {
  if (!upgrades(request)) throw new Refused('BAD_REQUEST');
  const at = new URL(request.url).searchParams.get('at') ?? '';
  // A header holds plain letters only. The name of a member may hold any other, so each of those is written by its number, as JSON allows.
  const plain = JSON.stringify(seat).replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return object.fetch(`https://object/line?at=${/^\d{1,15}$/.test(at) ? at : ''}`, { headers: { upgrade: 'websocket', [SEAT]: plain } });
}

/** The live lines of one object. It holds no line and no right in memory: after a sleep, everything is read from the lines and from the storage. */
export class Lines {
  readonly #ctx: DurableObjectState;
  readonly #wake: (at: number) => void;
  readonly #keep: number;
  #telling = false;

  /** `wake` asks the base of the object for the job below. `keep` is how many changes stay for the pages that come back, in shared editing. */
  constructor(ctx: DurableObjectState, wake: (at: number) => void, { keep = 2000 }: { keep?: number } = {}) {
    this.#ctx = ctx;
    this.#wake = wake;
    this.#keep = keep;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(HERE, OK));
  }

  /** The number of the last change. Each view gives it beside its figures. */
  get number(): number { return this.#ctx.storage.kv.get<number>(NUMBER) ?? 0; }

  /** Whom the door sends, or null. The object asks it before `take` when it has its own list of people. */
  seatIn(request: Request): Seat | null {
    const seat = readSeat(request.headers.get(SEAT));
    return seat && seat.account === accountOf(this.#ctx.id.name) ? seat : null;
  }

  /** Accepts the line, and tells the page to ask when it is not at our number. `tags` are the object's own, such as sessionTag(id). */
  take(request: Request, tags: readonly string[] = []): Response {
    const seat = this.seatIn(request), at = new URL(request.url).searchParams.get('at'), now = this.number;
    if (!seat || !upgrades(request)) return exit(new Refused('NOT_FOUND'));
    if (!(seat.until > Date.now())) return exit(new Refused('SIGN_IN'));
    const { 0: page, 1: line } = new WebSocketPair(), numbered = Boolean(at);
    this.#wake(seat.until); // first: it throws on a date that is not one, and no line is open yet
    this.#ctx.acceptWebSocket(line, [LINE, tagOf(seat.person), ...tags]);
    line.serializeAttachment({ ...seat, numbered } satisfies Kept);
    // A page ahead of us holds the number of a record that was since restored. The bare word makes it take ours.
    if (numbered && Number(at) !== now) line.send(askFor(Number(at) < now ? now : null));
    return new Response(null, { status: 101, webSocket: page });
  }

  /** The person and the rights of a line, read at each message and before each sending. A line whose right has ended, or that cannot say whose it is, is closed here. */
  of(line: WebSocket): Seat | null {
    const kept = keptOf(line);
    if (kept && kept.until > Date.now()) return kept;
    close(line, 'notAllowed');
    return null;
  }

  /**
   * Gives the change its number and tells each open line. Call it right after the write, with no wait between them. It may stand inside once() or a transactionSync.
   * `body` is for shared editing: the change as the other pages must apply it.
   */
  changed(body?: unknown): number {
    const { kv, sql } = this.#ctx.storage, number = this.number + 1;
    if (body !== undefined) {
      sql.exec('INSERT INTO changes (number, body) VALUES (?, ?)', number, JSON.stringify(body));
      if (number % SWEEP === 0) sql.exec('DELETE FROM changes WHERE number <= ?', number - this.#keep);
    }
    kv.put(NUMBER, number);
    // The lines hear of it when this stretch of code is over. A transaction that failed has then taken the number back, and nobody is told.
    if (!this.#telling) {
      this.#telling = true;
      queueMicrotask(() => { this.#telling = false; if (this.number >= number) this.#tell(); });
    }
    return number;
  }
  #tell(): void {
    const number = this.number;
    for (const line of this.#ctx.getWebSockets(LINE)) {
      const kept: Kept | null = this.of(line);
      if (!kept) continue;
      try { line.send(askFor(kept.numbered ? number : null)); } catch { /* this line is closing, and its page comes back by itself */ }
    }
  }

  /** The changes after this number, in order. Null when one of them is no longer here: the page then takes the whole state. */
  since(number: number): unknown[] | null {
    const missed = this.number - number;
    if (!Number.isInteger(number) || number < 0 || missed < 0 || missed > this.#keep) return null;
    const found = this.#ctx.storage.sql.exec<{ body: string }>('SELECT body FROM changes WHERE number > ? ORDER BY number', number).toArray();
    return found.length === missed ? found.map(({ body }) => JSON.parse(body) as unknown) : null;
  }

  /** The page closed its line. A line that sleeps with its object waits for our word: without it, the page learns nothing before its own patience ends. */
  closed(line: WebSocket, code: number): void {
    const sayable = code === 1000 || (code >= 3000 && code <= 4999);
    try { line.close(sayable ? code : 1000); } catch { /* it had only fallen */ }
  }

  /** Closes the lines of one person, on every screen, and nobody else's. */
  closeOf(person: string, why: Closing): void {
    for (const line of this.#ctx.getWebSockets(tagOf(person))) close(line, why);
  }

  /** The thing is over: closes them all. */
  end(): void { for (const line of this.#ctx.getWebSockets(LINE)) close(line, 'ended'); }

  /** The job that the object runs at the nearest end of a right: it closes the lines that only listen. */
  get job(): Job {
    return { seconds: 5, run: () => {
      const ends = this.#ctx.getWebSockets(LINE).flatMap((line) => this.of(line)?.until ?? []);
      return ends.length ? ends.reduce((a, b) => Math.min(a, b)) : null;
    } };
  }
}

function isSeat(given: unknown): given is Kept {
  const { account, person, rights, until } = (given ?? {}) as Partial<Record<keyof Seat, unknown>>;
  return typeof account === 'string' && typeof person === 'string' && PERSON.test(person) && Array.isArray(rights) && typeof until === 'number';
}
function readSeat(text: string | null): Seat | null {
  try { const seat: unknown = JSON.parse(text ?? 'null'); return isSeat(seat) ? seat : null; } catch { return null; }
}
/** An earlier release wrote the attachment of a line that slept through the deploy. What cannot be read is nobody's. */
function keptOf(line: WebSocket): Kept | null {
  const kept: unknown = line.deserializeAttachment();
  return isSeat(kept) ? kept : null;
}
function close(line: WebSocket, why: Closing): void {
  try { line.close(CLOSED[why], why); } catch { /* closed already */ }
}
