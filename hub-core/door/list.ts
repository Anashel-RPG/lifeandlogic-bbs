// follows: door, quiet, binding, release
import { crossOrigin, fromOurPage, mayAsk, writes } from '#hub-core/door/origin';
import { exit, leave, Refused, type Word } from '#hub-core/door/refusal';
import { RELEASE } from '#hub-core/door/release';
import { note, trace } from '#hub-core/log';
import { Closed } from '#hub-core/vault/ring';

const GATED = ['staff', 'person', 'signed', 'machine'] as const;
/** The lines that a gate opens: a session of our staff, a session of a person, a signed proof, a machine's token. */
export type Gated = (typeof GATED)[number];
/**
 * How a way in is held. `private` is a method that only our own Workers reach through a binding.
 * `intake` stores what comes before anybody judges it, and nothing stands in front of it: no gate, no count, no host, no size.
 * `act` is what a stranger may start, such as a sign-in mail, a public call or a short code to try. It is always counted, before it runs. `open` only reads.
 */
export type Class = Gated | 'private' | 'intake' | 'act' | 'open';
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ANY';

/** Who calls. Only a gate writes it. A header that came from outside never says who somebody is. */
export interface Who { readonly account: string; readonly person?: string; readonly rights: readonly string[] }
export interface Asked<Env> { readonly request: Request; readonly env: Env; readonly ctx: ExecutionContext; readonly url: URL; readonly params: Readonly<Record<string, string>>; readonly who: Who; readonly release: number;
  /** Asks the gate of a `person` or `staff` line again. A body can take minutes to arrive, and a right can end meanwhile: call it once the body is read, before a decision, a payment or a right that is given. */
  readonly still: () => Promise<void> }
type Run<Env> = (asked: Asked<Env>) => Response | Promise<Response>;

/**
 * One way in. `path` may hold « :id ». It may end with « /* », which is the address and everything below it, for a library that brings its own routes.
 * An intake always has everything below its address. `release` is the first one that has the line, `until` the last.
 */
export type Line<Env> = { readonly path: string; readonly release: number; readonly until?: number } & (
  | { readonly class: Gated; readonly method: Method; readonly right: string; readonly count?: string; readonly run: Run<Env> }
  | { readonly class: 'act'; readonly method: Method; readonly count: string; readonly run: Run<Env> }
  | { readonly class: 'open'; readonly method: 'GET'; readonly count?: string; readonly run: Run<Env> }
  | { readonly class: 'intake'; /** Lets out the one 401 that a wrong signature gives. */ readonly privacy?: true; readonly run: Run<Env> }
  | { readonly class: 'private' }
);

export interface Guards<Env> {
  /** Says who calls, or null for nobody. It throws Closed when its secret is missing. */
  readonly gates: { readonly [G in Gated]?: (request: Request, env: Env) => Promise<Who | null> };
  /** The hosts of the settings. The other addresses of the Worker answer that nothing is there. */
  readonly hosts: (env: Env) => readonly string[];
  /** The other pages of ours that may write here with a cookie, as exact origins. */
  readonly also?: (env: Env) => readonly string[];
  /** Counts one more for this line, and says whether it may go on. */
  readonly count?: (name: string, request: Request, env: Env, who: Who) => Promise<boolean>;
  /** The release of the client that calls, as `releaseOf` of door/release gives it. It never throws. Without it, every caller is on release 1. */
  readonly release?: (request: Request, env: Env) => number;
  /** What a person sees in the place of the word, when a browser opens an address: the sign-in card, the page of our brand. The status stays the word's. */
  readonly page?: (word: Word, request: Request, env: Env) => Response | Promise<Response>;
}

export interface Door<Env> {
  /** The register of the Worker, one line for each way in. */
  readonly lines: readonly string[];
  readonly fetch: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;
  /** The line that this request comes to, for who writes something about it after the answer: log/trail. */
  readonly lineOf: (request: Request, env: Env) => Line<Env> | undefined;
  /** For the knock test. */
  readonly table: readonly Line<Env>[];
  readonly how: Guards<Env>;
}

const NOBODY: Who = { account: '', rights: [] };
interface Loose { method?: string; right?: string; count?: string; run?: unknown }
const methodOf = <Env>(line: Line<Env>): string => (line as Loose).method ?? 'ANY';
/** The lines that a browser opens by itself, because it sends our cookie or because anybody may call them. */
const BROWSER: readonly Class[] = ['staff', 'person', 'act'];

const PART = /^([\w.~-]+|:[A-Za-z]\w*)$/;
const wellWritten = (path: string): boolean => path === '/' || (path.startsWith('/') && path.slice(1).split('/').every((part, i, all) => PART.test(part) || (part === '*' && i === all.length - 1)));

function wrongWith<Env>(line: Line<Env>, how: Guards<Env>): string | undefined {
  const { method, right, count, run } = line as Loose, gated = GATED.find((g) => g === line.class);
  if (!Number.isInteger(line.release) || line.release < 1) return 'it does not say its release';
  if (line.class === 'private') return undefined;
  if (!wellWritten(line.path)) return 'its path is badly written';
  if (typeof run !== 'function') return 'it runs nothing';
  if (line.until !== undefined && !(Number.isInteger(line.until) && line.until >= line.release)) return 'it ends before it starts';
  if (line.class === 'intake') return line.until ? 'an intake does not end with a release' : method || right || count ? 'nothing stands in front of an intake' : undefined;
  if ((line.release > 1 || line.until) && !how.release) return 'nobody reads the release of the caller';
  if (count && !how.count) return 'nobody counts';
  if (gated) return !method ? 'it does not say its method' : !right ? 'it does not say the right it asks for' : how.gates[gated] ? undefined : 'its class has no gate';
  if (right) return 'only a gate gives a right, and its class has none';
  if (line.class === 'act') return !method ? 'it does not say its method' : count ? undefined : 'what a stranger starts is counted';
  if (line.class === 'open') return method === 'GET' ? undefined : 'an open line only reads';
  return 'it has no class';
}

const pathOf = <Env>(line: Line<Env>): string => (line.class === 'intake' && !line.path.endsWith('/*') ? `${line.path === '/' ? '' : line.path}/*` : line.path);
// « /notes/new » is looked at before « /notes/:id », and « /notes/* » last, wherever they are in the table. On one address, a named method comes before ANY.
const orderOf = (path: string): string => path.split('/').map((s) => (s === '*' ? '2' : s.startsWith(':') ? '1' : `0${s}`)).join('/');
const testOf = (path: string): RegExp => new RegExp(`^${path.replaceAll('.', '\\.').replace(/:(\w+)/g, '(?<$1>[^/]+)').replace(/\/\*$/, '(?:/.*)?')}$`);

// Once decoded, « .. », « // » and « \ » are one place for us and another for what reads the address after us.
const TWO_WAYS = /\\|\/\/|\/\.{1,2}(?:\/|$)|[\0-\x1f]/;
const decoded = (path: string): string | undefined => { try { return decodeURIComponent(path); } catch { return undefined; } };

/** Whether one address can come to both paths. */
function meet(a: string, b: string): boolean {
  const x = a.split('/'), y = b.split('/');
  for (let i = 0; ; i++) {
    const p = x[i], q = y[i];
    if (p === '*' || q === '*') return true;
    if (p === undefined || q === undefined) return p === q;
    if (p !== q && !p.startsWith(':') && !q.startsWith(':')) return false;
  }
}

/** Makes the router of a Worker from its table. A line that is badly held stops the deploy, because the table is checked when the file loads. */
export function doors<Env>(table: readonly Line<Env>[], how: Guards<Env>): Door<Env> {
  type Reached = Exclude<Line<Env>, { class: 'private' }>;
  const seen = new Set<string>(), stop = (line: Line<Env>, wrong: string): never => { throw new Error(`the way in « ${line.path} »: ${wrong}`); };
  for (const line of table) {
    const key = `${methodOf(line)} ${line.class === 'private' ? line.path : orderOf(pathOf(line))}`, wrong = wrongWith(line, how) ?? (seen.has(key) ? 'another line is the same' : undefined);
    if (wrong) stop(line, wrong);
    seen.add(key);
  }
  const reached = table.filter((line): line is Reached => line.class !== 'private').map((line) => ({ line, order: `${orderOf(pathOf(line))} ${methodOf(line) === 'ANY' ? 1 : 0}`, test: testOf(pathOf(line)) }))
    .sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
  // A line that is looked at before an intake would refuse a delivery that comes to both, whatever its method: some vendors deliver by GET. An intake of « /* » takes what no other line takes.
  for (const intake of reached) if (intake.line.class === 'intake' && pathOf(intake.line) !== '/*')
    for (const { line, order } of reached) if (line.class !== 'intake' && order < intake.order && meet(line.path, pathOf(intake.line))) stop(line, `it stands in front of the intake « ${intake.line.path} »`);

  // A line of another release is not in the table for this caller, and the answer is the one of no line. What comes in is taken from every release.
  const served = (line: Reached, release: number): boolean => line.class === 'intake' || (line.release <= release && release <= (line.until ?? release));

  function first(method: string, path: string | undefined, release: number): { line: Reached; params: Record<string, string> } | undefined {
    if (path === undefined) return undefined;
    const over: Reached[] = [];
    for (const { line, test } of reached) {
      const hit = test.exec(path), asks = methodOf(line);
      if (!hit || (asks !== 'ANY' && asks !== (method === 'HEAD' ? 'GET' : method))) continue;
      if (!served(line, release)) { over.push(line); continue; }
      // A caller chooses the release it says. A wider line answers in the place of another release's line only when it is held the same way.
      if (line.class !== 'intake' && over.some((o) => o.class !== line.class || (o as Loose).right !== (line as Loose).right)) continue;
      return { line, params: { ...hit.groups } };
    }
    return undefined;
  }
  /** An address that can be read in two ways opens nothing, unless it comes to an intake. */
  function find(method: string, path: string, release: number) {
    const text = decoded(path), raw = first(method, path, release), plain = first(method, text, release);
    const arrives = [plain, raw].find((f) => f?.line.class === 'intake');
    if (arrives) return arrives;
    const alike = raw && raw.line === plain?.line && Object.entries(raw.params).every(([name, value]) => decoded(value) === plain.params[name]);
    return alike && !TWO_WAYS.test(text ?? '') ? plain : undefined;
  }

  /** Who calls, with the right that the line asks for. */
  async function holder(line: Exclude<Reached, { class: 'intake' }>, request: Request, env: Env): Promise<Who> {
    if (!('right' in line)) return NOBODY;
    const who = await how.gates[line.class]?.(request, env);
    if (!who?.account) throw new Refused('SIGN_IN');
    note({ caller: line.class, owner: who.account });
    if (!who.rights.includes(line.right)) throw new Refused('CLOSED');
    return who;
  }

  async function pass(line: Exclude<Reached, { class: 'intake' }>, request: Request, env: Env, url: URL, also: readonly string[]): Promise<Who> {
    const hosts = how.hosts(env);
    if (!hosts.length) throw new Closed('the settings name no host');
    if (!hosts.includes(url.host)) throw new Refused('NOT_FOUND');
    // A browser sends one of the two with every write. A program that sends neither has only the right it shows.
    const browser = request.headers.has('cookie') || request.headers.has('origin');
    if (browser && writes(request) && BROWSER.includes(line.class) && !fromOurPage(request, also)) throw new Refused('CLOSED');
    const who = await holder(line, request, env);
    if (line.count && !(await how.count?.(line.count, request, env, who))) throw new Refused('WAIT');
    return who;
  }

  /** The word for a program, and the project's page for a person who opened the address. */
  async function refusal(error: unknown, signedIn: boolean, request: Request, env: Env): Promise<Response> {
    const plain = exit(error, signedIn);
    if (!how.page || !request.headers.get('accept')?.includes('text/html')) return plain;
    try {
      const page = await how.page(error instanceof Refused ? error.word : 'TRY_AGAIN', request, env);
      return new Response(page.body, { status: plain.status, headers: page.headers });
    } catch { return plain; }
  }

  async function reach(line: Reached, asked: Omit<Asked<Env>, 'who' | 'still'>): Promise<Response> {
    const { request, env, url } = asked;
    if (line.class === 'intake') {
      // A delivery never hears a no. What went wrong is ours, and the sender comes back.
      try {
        const answer = await line.run({ ...asked, who: NOBODY, still: async () => undefined });
        if (answer.status < 400 || answer.status >= 500 || (line.privacy && answer.status === 401)) return answer;
        throw new RangeError('an intake answered with a refusal');
      } catch (e) { return exit(e instanceof Refused ? new RangeError('an intake refused') : e); }
    }
    let who = NOBODY, also: readonly string[] = [];
    try {
      if (BROWSER.includes(line.class)) also = how.also?.(env) ?? [];
      who = await pass(line, request, env, url, also);
      // The proof of a machine or of a signed call is spent once, and its gate has read the body already.
      // Asked with a new request, because a session is read once for each request and this one would get its first answer again.
      const again = (): Request => new Request(request.url, { method: request.method, headers: request.headers });
      const still = async (): Promise<void> => { if (line.class === 'person' || line.class === 'staff') await holder(line, again(), env); };
      return crossOrigin(request, also, await line.run({ ...asked, who, still }));
    } catch (e) {
      return crossOrigin(request, also, await refusal(e, who !== NOBODY, request, env));
    }
  }

  /** The question that a browser asks before a write from another host of ours. */
  function early(request: Request, env: Env, url: URL): Response | undefined {
    if (request.method !== 'OPTIONS' || !how.also) return undefined;
    // The question never says a release. It is answered for a line of any release that is open here.
    const highest = how.release?.(new Request(request.url, { headers: { [RELEASE]: '999' } }), env) ?? 1, method = request.headers.get('access-control-request-method') ?? '';
    const known = Array.from({ length: highest }, (_, n) => find(method, url.pathname, n + 1)?.line).some((line) => line && BROWSER.includes(line.class));
    return known && how.hosts(env).includes(url.host) ? mayAsk(request, how.also(env)) : undefined;
  }

  return {
    table, how,
    lineOf: (request, env) => find(request.method, new URL(request.url).pathname, how.release?.(request, env) ?? 1)?.line,
    lines: table.map((l) => `${methodOf(l)} ${l.path} · ${l.class} · ${(l as Loose).right ?? '-'} · ${(l as Loose).count ?? '-'} · release ${l.release}${l.until ? ` to ${l.until}` : ''}`),
    fetch(request, env, ctx) {
      const url = new URL(request.url);
      // When nobody can say the release, only an intake is served.
      let release = 0, broken: unknown;
      try { release = how.release?.(request, env) ?? 1; } catch (e) { broken = e; }
      const found = find(request.method, url.pathname, release);
      return trace(request, found?.line.path ?? 'none', async () => {
        if (how.release) note({ release });
        try {
          const yes = found?.line.class === 'intake' ? undefined : early(request, env, url);
          if (yes) return leave(yes);
          if (!found) throw broken ?? new Refused('NOT_FOUND');
          return leave(await reach(found.line, { request, env, ctx, url, params: found.params, release }));
        } catch (e) { return leave(await refusal(e, false, request, env)); }
      });
    },
  };
}
