// follows: view, quiet, shared
// Every request of a page or of an installed app goes through here. No framework and no Cloudflare type.

/** How long each kind of request may take, in milliseconds, its body included. */
export const LIMITS = { read: 10_000, write: 40_000, file: 60_000 } as const;
/** The two headers that a request brings: the release of the page, and the id of a write. */
export const HEADERS = { release: 'x-release', once: 'x-once' } as const;

/** « offline »: no line. « slow »: no answer in time. « refused »: the service said no. « fault »: the service failed, or its answer is not whole. */
export type Kind = 'offline' | 'slow' | 'refused' | 'fault';

export class Trouble extends Error {
  readonly kind: Kind;
  readonly status: number;
  /** The service's one word, or OFFLINE, TIMEOUT, BAD_ANSWER, CUT. The page's table of words has the sentence. */
  readonly code: string;
  readonly data: unknown;
  /** A write whose answer was lost: it may have happened. Send it again with the same id. */
  readonly uncertain: boolean;
  constructor(kind: Kind, code: string, more: { status?: number; data?: unknown; uncertain?: boolean } = {}) {
    super(code || kind);
    this.kind = kind; this.code = code; this.status = more.status ?? 0; this.data = more.data ?? null; this.uncertain = more.uncertain ?? false;
  }
}

export interface App {
  release: string | number;
  /** For an app that does not live at the service's address: « https://… », with no slash at the end. */
  base?: string;
  /** Read at each request: a session that an app holds, for example. */
  headers?: () => Record<string, string>;
  /** Hears each trouble, the first try of a read included. The page's fault reporter listens here. */
  heard?: (trouble: Trouble, path: string) => void;
}
interface How {
  /** One of LIMITS, or milliseconds. With `pieces`, it is the longest silence between two pieces. */
  limit: keyof typeof LIMITS | number;
  /** Ends the request. The promise then fails with the signal's reason, which is no Trouble. */
  signal?: AbortSignal;
  as?: 'json' | 'blob';
  /** For an answer that comes line by line in JSON. Its last line is {"end":true}, and {"error":"WORD"} says a failure. */
  pieces?: (piece: unknown) => void;
}
export interface Read extends How { id?: undefined; body?: undefined; method?: undefined }
export interface Write extends How { id: string; body?: unknown; method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE' }
export type Ask = <T>(path: string, how: Read | Write) => Promise<T>;

export const newId = (): string => crypto.randomUUID();

/** Gives the project its one request function. A read with no answer in time is asked once more. A write never is. */
export function asker(app: App): Ask {
  return async <T>(path: string, how: Read | Write): Promise<T> => {
    const { id, body, method }: Partial<Write> = how;
    const limit = typeof how.limit === 'number' ? how.limit : LIMITS[how.limit];
    if (!(limit > 0 && limit < 2 ** 31)) throw new Error('a request needs a limit');
    if (!/^\/(?![\s/\\])/.test(path)) throw new Error('a path starts with one « / »: the session goes to our own service only');
    if (!id && (id !== undefined || body !== undefined || method || how.limit === 'write')) throw new Error('a write needs its own id');
    for (let tries = 1; ; tries++) {
      try { return await once(app, path, how, limit) as T; } catch (e) {
        if (!(e instanceof Trouble)) throw e;
        app.heard?.(e, path);
        if (e.kind !== 'slow' || id || how.pieces || how.as === 'blob' || tries === 2) throw e;
      }
    }
  };
}

const kindOf = (status: number): Kind => (status === 408 ? 'slow' : status >= 400 && status < 500 ? 'refused' : 'fault');
const wordOf = (data: unknown): string => {
  const { error, code } = (data ?? {}) as { error?: unknown; code?: unknown };
  return typeof error === 'string' ? error : typeof code === 'string' ? code : '';
};

async function once(app: App, path: string, how: Read | Write, limit: number): Promise<unknown> {
  const { id, body, method = 'POST' }: Partial<Write> = how, { signal } = how;
  signal?.throwIfAborted();
  const trouble = (kind: Kind, code: string, more = {}) => new Trouble(kind, code, { ...more, uncertain: Boolean(id) && kind !== 'refused' });
  const stop = new AbortController(), leave = () => stop.abort();
  let late = false, calm = () => {}, bug: { e: unknown } | null = null;
  const wait = () => { calm(); const timer = setTimeout(() => { late = true; stop.abort(); }, limit); calm = () => clearTimeout(timer); };
  const hand = (piece: unknown) => { try { how.pieces?.(piece); } catch (e) { bug = { e }; throw e; } };
  // Made before the request starts: a fault of our own code here is thrown as it is, and never read as a cut line.
  const headers = new Headers({ ...app.headers?.(), [HEADERS.release]: String(app.release) });
  if (id) headers.set(HEADERS.once, id);
  if (body !== undefined && !(body instanceof Blob)) headers.set('content-type', 'application/json');
  const init: RequestInit = { headers, signal: stop.signal };
  if (id) { init.method = method; init.body = body === undefined ? null : body instanceof Blob ? body : JSON.stringify(body); }
  signal?.addEventListener('abort', leave);
  wait();
  try {
    const r = await fetch((app.base ?? '') + path, init);
    if (!r.ok) {
      const data: unknown = await r.json().catch(() => null);
      throw trouble(kindOf(r.status), wordOf(data), { status: r.status, data });
    }
    if (how.as === 'blob') return await r.blob();
    if (how.pieces) return await lines(r, hand, wait, trouble);
    return r.status === 204 ? null : await r.json();
  } catch (e) {
    if (bug) throw (bug as { e: unknown }).e;
    if (e instanceof Trouble) throw e;
    if (late) throw trouble('slow', 'TIMEOUT');
    if (signal?.aborted) throw signal.reason;
    throw e instanceof SyntaxError ? trouble('fault', 'BAD_ANSWER') : trouble('offline', 'OFFLINE');
  } finally { calm(); signal?.removeEventListener('abort', leave); stop.abort(); }
}

/** Hands over each line as it comes. An answer that stops without its last line is a fault, however well the connection closed. */
async function lines(r: Response, hand: (piece: unknown) => void, alive: () => void, trouble: (kind: Kind, code: string) => Trouble): Promise<unknown> {
  const reader = r.body?.getReader(), text = new TextDecoder();
  for (let rest = '', done = !reader; !done;) {
    const got = await reader!.read();
    alive();
    done = got.done;
    const all = (rest + text.decode(got.value, { stream: !done })).split('\n');
    rest = done ? '' : all.pop() ?? '';
    for (const line of all) {
      if (!line.trim()) continue;
      let piece: { end?: unknown; error?: unknown } | null;
      try { piece = JSON.parse(line); } catch { throw trouble('fault', done ? 'CUT' : 'BAD_ANSWER'); }
      if (piece?.end === true) return piece;
      if (typeof piece?.error === 'string') throw trouble('fault', piece.error);
      hand(piece);
    }
  }
  throw trouble('fault', 'CUT');
}
