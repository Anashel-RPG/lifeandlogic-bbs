// follows: proof, door
// Knocks on every line of a table, on the Worker itself. Only tests import this file. The table's functions are replaced while it runs, so nothing else calls that Worker at the same time.
import type { Door, Gated } from '#hub-core/door/list';

/** What a caller adds to a request to show who it is: headers, or another request made from this one. */
export type Proof = Readonly<Record<string, string>> | ((request: Request) => Request | Promise<Request>);
/**
 * `good` has every right that the table asks of this class. `forged` shows a proof that we did not make.
 * `weak` is known and has none of these rights. It is « nobody » when the gate gives one fixed right to everyone it lets in.
 */
export interface Callers { readonly good: Proof; readonly weak: Proof | 'nobody'; readonly forged: Proof }
type Ids = Readonly<Record<string, string>>;
/** For an address with an id: one of the good caller, one of somebody else, one that exists nowhere. `shared` says why everybody who has the right sees the same thing.
 * When the id is in the body or in the query, `body` or `query` makes it from the ids, and the line is tried even with no id in its address. */
export interface Sample { readonly mine: Ids; readonly neighbour?: Ids; readonly nowhere?: Ids; readonly shared?: string; readonly body?: string | ((ids: Ids) => string); readonly query?: (ids: Ids) => string }

export interface Knocks<Env> {
  /** The Worker as the platform calls it: `(request, env) => worker.fetch(request, env, createExecutionContext())`. */
  readonly fetch: (request: Request, env: Env) => Response | Promise<Response>;
  readonly env: Env;
  readonly callers: { readonly [G in Gated]?: Callers };
  /** By the path of the line. */
  readonly samples?: Readonly<Record<string, Sample>>;
  /** Reads what the neighbour has, as plain values. It must show something, and be the same after the knocks. */
  readonly state?: () => Promise<unknown>;
  /** The names of the settings that a gate reads and can miss without closing, such as a spare secret. */
  readonly optional?: readonly string[];
  /** What a client of this release adds to each request, when the table reads releases. */
  readonly client?: (release: number) => Readonly<Record<string, string>>;
}

interface Held { path: string; class: string; method?: string; right?: string; count?: string; release: number; run?: (asked: never) => unknown }
type Gate = (request: Request, env: unknown) => Promise<unknown>;
interface Loose { gates: Record<string, Gate>; count?: (...given: unknown[]) => Promise<boolean> }
interface Heard { status: number; text: string; ran: number; asked: number }
interface Ask { proof?: Proof | undefined; add?: Record<string, string>; env?: unknown; host?: string; ids?: Ids | undefined; below?: string }
const FOREIGN = 'https://elsewhere.example';

/** Throws with every line that opened when it must not, or stayed shut when it must open. Returns how many times it knocked. */
export async function knock<Env extends object>(door: Door<Env>, at: Knocks<Env>): Promise<number> {
  const table = door.table as unknown as Held[], how = door.how as unknown as Loose, wrong: string[] = [];
  const host = door.how.hosts(at.env)[0], keep = { runs: table.map((l) => l.run), gates: { ...how.gates }, count: how.count };
  if (!host || !table.length) throw new Error('nothing to knock on: the table is empty, or the settings name no host');
  const home = `${/^localhost(:|$)/.test(host) ? 'http' : 'https'}://${host}`;
  let knocks = 0, ran = 0, asked = 0, may: () => Promise<boolean> = async () => true;

  // The functions are replaced on the table that the Worker itself uses, so what is proved is what answers.
  const spy = () => { for (const l of table) if (l.run) l.run = () => { ran++; return new Response('ran'); }; };
  const real = () => table.forEach((l, i) => { if (keep.runs[i]) l.run = keep.runs[i]; });

  async function call(line: Held, method: string, { proof = {}, add = {}, env = at.env, host = home, ids, below = '' }: Ask = {}): Promise<Heard> {
    const sample = at.samples?.[line.path], values = ids ?? sample?.mine ?? {};
    const path = line.path.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(values[name] ?? 'x')).replace(/\/\*$/, '/x') + below + (sample?.query ? `?${sample.query(values)}` : '');
    const reads = method === 'GET', browser = ['staff', 'person', 'act'].includes(line.class);
    let request = new Request(host + path, { method, headers: { ...(reads ? {} : { 'content-type': 'application/json' }), ...(browser ? { origin: home } : {}), ...at.client?.(line.release) }, ...(reads ? {} : { body: typeof sample?.body === 'function' ? sample.body(values) : (sample?.body ?? '{}') }) });
    if (typeof proof === 'function') request = await proof(request);
    else for (const [name, value] of Object.entries(proof)) request.headers.set(name, value);
    for (const [name, value] of Object.entries(add)) if (value) request.headers.set(name, value); else request.headers.delete(name);
    knocks++; ran = 0; asked = 0;
    const answer = await at.fetch(request, env as Env);
    return { status: answer.status, text: await answer.text(), ran, asked };
  }
  const name = (line: Held, method: string) => `${method} ${line.path} (${line.class})`;
  /** The answer must have this status, and the function must not have run. */
  function shut(line: Held, method: string, what: string, got: Heard, status: number): void {
    if (got.ran) wrong.push(`${name(line, method)} ${what}: its function ran`);
    else if (got.status !== status) wrong.push(`${name(line, method)} ${what}: it answered ${got.status} in the place of ${status}`);
  }
  function opens(line: Held, method: string, what: string, got: Heard): void {
    if (got.ran !== 1) wrong.push(`${name(line, method)} ${what}: it must open, and it answered ${got.status}`);
  }

  /** The names of the settings that were read during some work, whether the test gives them or not. */
  async function readBy(work: (env: unknown) => Promise<unknown>): Promise<string[]> {
    const names = new Set<string>();
    await work(new Proxy({ ...at.env }, { get: (all, key) => { if (typeof key === 'string') names.add(key); return Reflect.get(all, key) as unknown; } }));
    return [...names];
  }
  const given = (key: string) => (at.env as Record<string, unknown>)[key] !== undefined, optional = (key: string) => Boolean(at.optional?.includes(key));

  async function gated(line: Held, method: string): Promise<void> {
    const callers = at.callers[line.class as Gated];
    if (!callers) { wrong.push(`${name(line, method)}: the test gives no caller of this class`); return; }
    const { good, weak, forged } = callers;
    opens(line, method, 'with its right', await call(line, method, { proof: good }));
    shut(line, method, 'with no proof', await call(line, method), 401);
    shut(line, method, 'with a forged proof', await call(line, method, { proof: forged }), 401);
    if (weak !== 'nobody') shut(line, method, 'without the right of the line', await call(line, method, { proof: weak }), 403);

    // A spare secret is often read only when the first one did not match, so the settings are also read behind a forged proof.
    const needed = await readBy((env) => call(line, method, { proof: good, env })), own = new Set<string>();
    const gate = how.gates[line.class]!;
    how.gates[line.class] = async (request) => { let said: unknown; for (const key of await readBy(async (env) => { said = await gate(request, env); })) own.add(key); return said; };
    for (const proof of [good, forged]) await call(line, method, { proof });
    how.gates[line.class] = gate;
    if (!own.size) wrong.push(`${name(line, method)}: its gate reads no setting in the env that it receives, so no missing secret can close it`);
    for (const key of own) if (!given(key) && !optional(key)) wrong.push(`${name(line, method)}: its gate reads ${key}, which the test does not give`);
    for (const key of new Set([...needed, ...own])) if (given(key)) for (const none of [undefined, '']) {
      const what = `${key} ${none === '' ? 'empty' : 'removed'}`, env = { ...at.env, [key]: none };
      if (needed.includes(key) && !optional(key)) shut(line, method, `with ${what}`, await call(line, method, { proof: good, env }), 503);
      // « Bearer undefined » opens a gate that compares with a secret that is missing.
      if ((await call(line, method, { proof: forged, env })).ran) wrong.push(`${name(line, method)} with a forged proof and ${what}: its function ran`);
    }
  }

  /** What another website, a sibling address or a silent browser sends with the person's cookie. */
  async function elsewhere(line: Held, method: string): Promise<void> {
    const proof = at.callers[line.class as Gated]?.good, socket: Record<string, string> = method === 'GET' ? { upgrade: 'websocket' } : {};
    if (method === 'GET' && line.class === 'act') return;
    for (const origin of [FOREIGN, `https://sibling.${host}`, 'null', '']) {
      const got = await call(line, method, { proof, add: { cookie: 'other=1', ...(typeof proof === 'object' && proof.cookie ? { cookie: proof.cookie } : {}), origin, ...socket } });
      shut(line, method, `${socket.upgrade ? 'as a WebSocket ' : ''}from the origin « ${origin || 'nothing'} »`, got, 403);
      if (got.asked) wrong.push(`${name(line, method)}: the gate looked at the session of a request from « ${origin || 'nothing'} »`);
    }
  }

  async function counted(line: Held, method: string): Promise<void> {
    const proof = at.callers[line.class as Gated]?.good;
    may = async () => false; shut(line, method, 'when the count says no', await call(line, method, { proof }), 429);
    may = async () => { throw new Error('the count is away'); }; shut(line, method, 'when nobody can count', await call(line, method, { proof }), 503);
    may = async () => true;
  }

  /** The real functions run here: what the good caller asks of a neighbour must look like what does not exist, and change nothing. */
  async function neighbour(line: Held, method: string): Promise<void> {
    const sample = at.samples?.[line.path], proof = at.callers[line.class as Gated]?.good;
    if (!line.path.includes(':') && !sample?.neighbour) return;
    if (sample?.shared) return;
    if (!sample?.neighbour || !sample.nowhere || !at.state) { wrong.push(`${name(line, method)}: the test gives no neighbour's id, no id that exists nowhere, or no way to read the state`); return; }
    const before = JSON.stringify(await at.state());
    if (['null', '{}', '[]', '""', undefined].includes(before)) { wrong.push(`${name(line, method)}: the state shows nothing of the neighbour, so it proves nothing`); return; }
    const theirs = await call(line, method, { proof, ids: sample.neighbour }), none = await call(line, method, { proof, ids: sample.nowhere });
    if (theirs.status !== 404 && !(line.class === 'signed' && theirs.status === 401)) wrong.push(`${name(line, method)} with a neighbour's id: it answered ${theirs.status} in the place of 404`);
    else if (theirs.status !== none.status || theirs.text !== none.text) wrong.push(`${name(line, method)}: a neighbour's id and an id that exists nowhere have two answers`);
    if (JSON.stringify(await at.state()) !== before) wrong.push(`${name(line, method)} with a neighbour's id: what the neighbour has was changed`);
    const mine = await call(line, method, { proof, ids: sample.mine });
    if (mine.status >= 400) wrong.push(`${name(line, method)} with an id of its own: it answered ${mine.status}, so the neighbour proves nothing`);
  }

  try {
    spy();
    for (const [name, gate] of Object.entries(keep.gates)) how.gates[name] = (request, env) => { asked++; return gate(request, env); };
    if (how.count) how.count = () => may();
    const unknown = await call({ path: '/no-such-way-in', class: 'open', release: 1 }, 'GET');
    for (const line of table) {
      if (line.class === 'private') {
        const got = await call({ ...line, path: `/${line.path}` }, 'POST');
        if (got.status !== unknown.status || got.text !== unknown.text) wrong.push(`${line.path} (private): from outside, it does not look like an address that does not exist`);
        continue;
      }
      for (const method of line.class === 'intake' ? ['POST', 'PUT', 'GET'] : !line.method || line.method === 'ANY' ? ['GET', 'POST'] : [line.method]) {
        if (line.class === 'intake') {
          opens(line, method, 'with no setting, from an unknown host', await call(line, method, { env: {}, host: FOREIGN, below: '/a%zz', add: { origin: FOREIGN, cookie: 'other=1' } }));
          continue;
        }
        shut(line, method, 'on another host', await call(line, method, { host: FOREIGN, proof: at.callers[line.class as Gated]?.good }), 404);
        if (line.right) await gated(line, method); else opens(line, method, 'to a stranger', await call(line, method));
        if (['staff', 'person', 'act'].includes(line.class)) await elsewhere(line, method);
        if (line.count) await counted(line, method);
      }
    }
    real();
    for (const line of table) if (line.right) for (const method of line.method === 'ANY' ? ['GET', 'POST'] : [line.method!]) await neighbour(line, method);
  } finally {
    real();
    Object.assign(how.gates, keep.gates);
    if (keep.count) how.count = keep.count;
  }
  if (wrong.length) throw new Error(`${wrong.length} ways in are badly held:\n${wrong.map((w) => `- ${w}`).join('\n')}`);
  return knocks;
}
