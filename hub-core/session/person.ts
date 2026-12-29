// follows: home, door, owner
import { ask } from '#hub-core/door/private';
import type { Refusal } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import type { Job } from '#hub-core/object/base';
import { CLOSED } from '#hub-core/page/closing';
import type { Step } from '#hub-core/steps';
import { Closed, sha256, type Ring } from '#hub-core/vault/ring';

const HOUR = 3_600_000, DAY = 24 * HOUR;

/** How long a session lasts without a visit, and at most since the sign-in, in milliseconds. */
export interface Life { readonly idle: number; readonly most: number }

/** Reads the length of the settings: 90 days when they say nothing. A value out of range stops the start. It is never changed without a word. */
export function lifeOf(days: string | number = 90, most?: string | number): Life {
  const idle = Number(days), end = most === undefined ? Infinity : Number(most);
  if (days === '' || !Number.isInteger(idle) || idle < 1 || idle > 400) throw new Closed('a session lasts between 1 and 400 whole days');
  if (most === '' || Number.isNaN(end) || end < idle) throw new Closed('the end of a session comes after its length');
  return { idle: idle * DAY, most: end * DAY };
}

/** Whether the sign-in is recent enough for a grave act. A missing, unreadable or future time is not recent. */
export function signedInWithin(signedIn: unknown, hours: number, now = Date.now()): boolean {
  if (typeof signedIn !== 'number' || !Number.isFinite(signedIn) || signedIn <= 0 || !(hours > 0)) return false;
  return signedIn <= now + 60_000 && now - signedIn < hours * HOUR;
}

// ── In the person's object ──

/** The step that the person's class adds to its own list. `older`: 0 opened here, 1 came from an older cookie, 2 the same and ended. */
export const SESSIONS: Step = {
  name: 'sessions',
  sql: 'CREATE TABLE sessions (id TEXT PRIMARY KEY, device TEXT NOT NULL, signedIn INTEGER NOT NULL, seen INTEGER NOT NULL, ends INTEGER NOT NULL, older INTEGER NOT NULL) WITHOUT ROWID',
};

/** `id` is the print of the secret, so it opens nothing. `renews`: the next opening of a page gives it a new end. */
export interface Session { readonly id: string; readonly device: string; readonly signedIn: number; readonly seen: number; readonly ends: number; readonly renews: boolean }
interface Row extends Record<string, SqlStorageValue> { id: string; device: string; signedIn: number; seen: number; ends: number }

const PRINT = /^[0-9a-f]{64}$/, TAG = 'session:', NOT_ALLOWED = CLOSED.notAllowed, LIVE = 'SELECT id, device, signedIn, seen, ends FROM sessions WHERE ends > ? AND older < 2';
/** The tag that a live line takes, so that it closes with its session. */
export const sessionTag = (id: string): string => TAG + id;

/** The sessions of one person, in that person's object. Nothing here waits, so what the caller writes beside a call is kept or lost with it. */
export class Sessions {
  readonly #ctx: DurableObjectState;
  readonly #life: Life;
  readonly #wake: (at: number) => void;
  readonly #work = new Map<string, AbortController>();

  /** `wake` asks the base of the object for the job below. */
  constructor(ctx: DurableObjectState, life: Life, wake: (at: number) => void) {
    this.#ctx = ctx;
    this.#life = life;
    this.#wake = wake;
  }

  /** Opens a session, beside the link or the pass that it spends. A pass proves nobody again: it gives the hour of the session that asked for it. */
  open(id: string, device: string, since = Date.now()): Session {
    if (!PRINT.test(id)) throw new RangeError('a session is kept under the print of its secret');
    const now = Date.now(), signedIn = Math.min(since, now), ends = this.#later(signedIn);
    this.#ctx.storage.sql.exec('INSERT INTO sessions (id, device, signedIn, seen, ends, older) VALUES (?, ?, ?, ?, ?, 0)', id, device, signedIn, now, ends);
    this.#wake(ends);
    return this.#shown({ id, device, signedIn, seen: now, ends });
  }

  /** The session, or null when it has ended. The visit is written once an hour at most. */
  read(id: string): Session | null {
    const now = Date.now(), [row] = this.#ctx.storage.sql.exec<Row>(`${LIVE} AND id = ?`, now, id);
    if (!row) return null;
    if (now - row.seen >= HOUR) this.#ctx.storage.sql.exec('UPDATE sessions SET seen = ? WHERE id = ?', now, id);
    return this.#shown(row);
  }

  /** Moves the end of a session in the last third of its life. It never makes one, never brings the end closer and never moves the hour of the sign-in. */
  renew(id: string): Session | null {
    const s = this.read(id);
    if (!s?.renews) return s;
    const ends = this.#later(s.signedIn);
    this.#ctx.storage.sql.exec('UPDATE sessions SET ends = ? WHERE id = ?', ends, id);
    return this.#shown({ ...s, ends });
  }

  /** Ends one session, with its lines, its streams and its waiting calls. */
  end(id: string): void {
    this.#ctx.storage.sql.exec('DELETE FROM sessions WHERE id = ? AND older = 0', id);
    // The older cookie can come back until its own end. The row stays to say no.
    this.#ctx.storage.sql.exec('UPDATE sessions SET older = 2 WHERE id = ?', id);
    this.#close(id);
  }

  /** Ends them all, and says how many were open. An older cookie from before this moment opens nothing any more. */
  endEvery(): number {
    const now = Date.now(), open = this.#rows(now);
    this.#ctx.storage.kv.put('sessionsAfter', now);
    for (const { id } of open) this.end(id);
    return open.length;
  }

  /** What « my devices » shows. */
  list(): Session[] { return this.#rows(Date.now()).map((row) => this.#shown(row)); }

  /** Brings the session of an older cookie here, as often as that cookie comes, with the same sign-in and the same end. Null when it was ended here. */
  moveIn(id: string, was: { device: string; signedIn: number; ends: number }): Session | null {
    if (!PRINT.test(id) || was.signedIn <= (this.#ctx.storage.kv.get<number>('sessionsAfter') ?? 0)) return null;
    this.#ctx.storage.sql.exec(
      'INSERT INTO sessions (id, device, signedIn, seen, ends, older) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT (id) DO UPDATE SET ends = excluded.ends WHERE excluded.ends > ends',
      id, was.device, was.signedIn, Date.now(), was.ends,
    );
    this.#wake(was.ends);
    return this.read(id);
  }

  /** The session of a live line, asked before each sending and at each message. A line that outlived its session is closed here. */
  of(line: WebSocket): Session | null {
    const id = this.#ctx.getTags(line).find((t) => t.startsWith(TAG))?.slice(TAG.length) ?? '', session = this.read(id);
    if (!session) line.close(NOT_ALLOWED, 'SIGN_IN');
    return session;
  }

  /** The signal that a stream or a waiting call listens to. It rings when the session ends. */
  signal(id: string): AbortSignal {
    const stop = this.#work.get(id) ?? new AbortController();
    if (this.read(id)) this.#work.set(id, stop); else stop.abort();
    return stop.signal;
  }

  /** The job that the object runs at the nearest end: it closes what is still open, and erases the rows. */
  get job(): Job {
    return { seconds: 5, run: () => {
      const { sql } = this.#ctx.storage, now = Date.now();
      for (const { id } of sql.exec<{ id: string }>('SELECT id FROM sessions WHERE ends <= ?', now).toArray()) this.#close(id);
      sql.exec('DELETE FROM sessions WHERE ends <= ?', now);
      return sql.exec<{ next: number | null }>('SELECT MIN(ends) AS next FROM sessions').one().next;
    } };
  }

  #rows(now: number): Row[] {
    return this.#ctx.storage.sql.exec<Row>(`${LIVE} ORDER BY signedIn, id`, now).toArray();
  }
  #later(signedIn: number): number { return Math.min(Date.now() + this.#life.idle, signedIn + this.#life.most); }
  #shown({ id, device, signedIn, seen, ends }: Row | Session): Session {
    return { id, device, signedIn, seen, ends, renews: ends - Date.now() <= this.#life.idle / 3 && this.#later(signedIn) > ends };
  }
  #close(id: string): void {
    for (const line of this.#ctx.getWebSockets(sessionTag(id))) line.close(NOT_ALLOWED, 'SIGN_IN');
    this.#work.get(id)?.abort();
    this.#work.delete(id);
  }
}

// ── At the door ──

type Answer<T> = Promise<T | Refusal>;
/** What the person's object answers to the door. Each method starts with bindTo(person). `S` is the session, with what the project adds, such as the rights as they are now. */
export interface Home<S extends Session> {
  readSession(person: string, id: string): Answer<S | null>;
  renewSession(person: string, id: string): Answer<Session | null>;
  endSession(person: string, id: string): Answer<unknown>;
  moveSession?(person: string, id: string, was: Was): Answer<Session | null>;
}
export interface Was { readonly person: string; readonly device: string; readonly signedIn: number; readonly ends: number }

/** The cookies made before this library, while they last. */
export interface Older<Env> {
  /** Checks the signature first, then asks the older store. Null when it is not one of ours, or when it has ended. It renews as the older library did while `exchange` says no, and never after. */
  read(env: Env, value: string): Promise<Was | null>;
  /** Ends the older session now. */
  end(env: Env, value: string): Promise<unknown>;
  /** The setting of the second release: an older cookie is exchanged when its page opens. */
  exchange(env: Env): boolean;
}
export interface How<Env, S extends Session> {
  readonly cookie: string;
  readonly ring: (env: Env) => Ring;
  readonly home: (env: Env, person: string) => Home<S>;
  readonly older?: Older<Env>;
}
/** Who is there. `value` is what the browser or the program sent. */
export interface Held<S extends Session> { readonly person: string; readonly session: S; readonly value: string; readonly secret: string; readonly older: boolean }

const TOKEN = /^(s1\.([\w-]{1,64})\.([\w-]{43}))\.(v\d{1,4}\.[\w-]{43})$/, SECONDS = 5, KEPT = '; Path=/; Secure; HttpOnly; SameSite=Lax';
const plain = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

/** A program shows its session in Authorization, and a browser in the cookie. Four cookies of the name are tried, so one that is spoiled does not lock a person out. */
function shown(request: Request, name: string): string[] {
  const bearer = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (bearer) return [bearer];
  return (request.headers.get('cookie') ?? '').split(';').map((c) => c.trim()).filter((c) => c.startsWith(`${name}=`)).slice(0, 4).map((c) => c.slice(name.length + 1));
}

export function sessionDoor<Env, S extends Session>(how: How<Env, S>) {
  if (!/^__Host-[\w-]+$/.test(how.cookie)) throw new Error('the name of the session cookie starts with __Host-');
  const asked = new WeakMap<Request, Promise<Held<S> | null>>();
  const tokenOf = async (env: Env, person: string, secret: string): Promise<string> => {
    const value = `s1.${person}.${secret}`;
    return `${value}.${await how.ring(env).sign('session', value)}`;
  };

  async function look(request: Request, env: Env): Promise<Held<S> | null> {
    for (const value of shown(request, how.cookie)) {
      const [, signed, person, secret, signature] = TOKEN.exec(value) ?? [];
      if (signed && person && secret && signature) {
        // The signature first: a forged value wakes no object.
        if (!(await how.ring(env).verify('session', signed, signature))) continue;
        const id = await sha256(secret), session = (await ask(() => how.home(env, person).readSession(person, id), SECONDS)) as S | null;
        return session && { person, session, value, secret, older: false };
      }
      const older = how.older, was = older && (await within(SECONDS, () => older.read(env, value)));
      if (was) return moved(env, value, was);
    }
    return null;
  }

  /** The new secret comes from the older cookie, so two pages that open at once find one session. */
  async function moved(env: Env, value: string, was: Was): Promise<Held<S> | null> {
    const secret = plain(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`moved/${value}`)))), id = await sha256(secret), home = how.home(env, was.person);
    if (!home.moveSession) throw new Closed('the object of the person takes no older session');
    const here = await ask(() => home.moveSession!(was.person, id, was), SECONDS);
    // Ended here, so it ends there too.
    if (!here) return await within(SECONDS, () => how.older!.end(env, value)), null;
    const session = (await ask(() => home.readSession(was.person, id), SECONDS)) as S | null;
    return session && { person: was.person, session, value, secret, older: true };
  }

  /** Who is there, or null. It throws « try again » when the store is silent. One request asks once, and every part of it gets the same answer. */
  function read(request: Request, env: Env): Promise<Held<S> | null> {
    let answer = asked.get(request);
    if (!answer) asked.set(request, (answer = look(request, env)));
    return answer;
  }

  /** Ends the session of this request. It throws « try again » when the store has not answered. */
  async function end(request: Request, env: Env): Promise<void> {
    const held = await read(request, env);
    if (!held) return;
    // Here first: this row says no to the older cookie, and a second try finds what is left to end.
    await ask(() => how.home(env, held.person).endSession(held.person, held.session.id), SECONDS);
    if (held.older) await within(SECONDS, () => how.older!.end(env, held.value));
  }

  /** Gives the value to keep: in the cookie, or in a header to a program. The browser keeps it as long as it can, and the object alone decides of the end. */
  function keep(request: Request, answer: Response, token: string): Response {
    const out = new Response(answer.body, answer);
    if (request.headers.has('authorization')) out.headers.set('x-session', token);
    else out.headers.append('set-cookie', `${how.cookie}=${token}; Max-Age=34560000${KEPT}`);
    return out;
  }

  return {
    read,
    end,
    keep,
    /** A new secret for this person: the token for the browser or the program, and the id for the object. */
    async mint(env: Env, person: string): Promise<{ token: string; id: string }> {
      const secret = plain(crypto.getRandomValues(new Uint8Array(32)));
      return { token: await tokenOf(env, person, secret), id: await sha256(secret) };
    },

    /**
     * When a page opens: renews the session in its last third, signs again what a former secret signed, and exchanges an older cookie.
     * The older session keeps its own end, so an answer that is lost on the way signs nobody out.
     */
    async refresh(request: Request, env: Env, answer: Response): Promise<Response> {
      const held = await read(request, env);
      if (!held || (held.older && !how.older?.exchange(env))) return answer;
      const { person, session, value, secret } = held;
      const renewed = session.renews && (await ask(() => how.home(env, person).renewSession(person, session.id), SECONDS));
      if (session.renews && !renewed) return answer;
      const token = await tokenOf(env, person, secret);
      return renewed || token !== value ? keep(request, answer, token) : answer;
    },

    /** Signs out, then empties the cookie. A store that is silent leaves both, and the page says « try again ». */
    async signOut(request: Request, env: Env, answer = new Response(null, { status: 204 })): Promise<Response> {
      await end(request, env);
      const out = new Response(answer.body, answer);
      out.headers.append('set-cookie', `${how.cookie}=; Max-Age=0${KEPT}`);
      return out;
    },
  };
}
