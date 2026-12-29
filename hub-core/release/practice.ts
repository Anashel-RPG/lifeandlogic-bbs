// follows: place, apart, undo
// The practice place: its settings, the vendors' stand-in and the drill of the way back. No Worker that serves people imports this file.
import { log } from '#hub-core/log';

type Fields = Record<string, unknown>;
/** A Worker's settings. practiceOf takes the file as it is written. shared takes what the deploy tool's own reader makes of it. */
export type Config = Readonly<Fields>;

/** practice.json, beside the settings: all that a person decides about the practice place of one Worker. */
export interface Practice {
  /** The one domain of the practice place. Every practice address sits under it. */
  host: string;
  /** The Worker that plays the vendors and the vault. Its name ends in « -next ». */
  standIn: string;
  /** The practice addresses and schedules. What is not written here does not exist there. */
  routes?: readonly string[];
  crons?: readonly string[];
  /** The practice value of each variable that holds an address. */
  vars?: Readonly<Record<string, unknown>>;
  /** For a binding that the tool knows by an id: the id of its practice store. */
  ids?: Readonly<Record<string, string>>;
  /** For a binding that would reach something real, a mail or a model: the entrypoint of the stand-in that plays it. */
  plays?: Readonly<Record<string, string>>;
}

/** Where the settings name something outside the Worker's own code. A « name » takes « -next ». An « id » comes from practice.json. */
const NAMES: readonly { list: string; field: string; how: 'name' | 'id'; optional?: true }[] = [
  { list: 'r2_buckets', field: 'bucket_name', how: 'name' },
  { list: 'queues.producers', field: 'queue', how: 'name' },
  { list: 'queues.consumers', field: 'queue', how: 'name' },
  { list: 'queues.consumers', field: 'dead_letter_queue', how: 'name', optional: true },
  { list: 'durable_objects.bindings', field: 'script_name', how: 'name', optional: true },
  { list: 'services', field: 'service', how: 'name' },
  { list: 'tail_consumers', field: 'service', how: 'name' },
  { list: 'workflows', field: 'name', how: 'name' },
  { list: 'workflows', field: 'script_name', how: 'name', optional: true },
  { list: 'containers', field: 'name', how: 'name', optional: true },
  { list: 'analytics_engine_datasets', field: 'dataset', how: 'name' },
  { list: 'dispatch_namespaces', field: 'namespace', how: 'name' },
  { list: 'dispatch_namespaces.outbound', field: 'service', how: 'name' },
  // The older list of classes: with the live name, the practice deploy would take the objects of a live Worker.
  { list: 'migrations.transferred_classes', field: 'from_script', how: 'name' },
  { list: 'vectorize', field: 'index_name', how: 'name' },
  { list: 'kv_namespaces', field: 'id', how: 'id' },
  { list: 'd1_databases', field: 'database_id', how: 'id' },
  { list: 'hyperdrive', field: 'id', how: 'id' },
  // Two Workers with the same number share one count.
  { list: 'ratelimits', field: 'namespace_id', how: 'id' },
];
/** What speaks of the Worker's own code, or has its own line in shared(). Anything else is refused until somebody has read what it reaches. */
const KNOWN = new Set([
  '$schema', 'configPath', 'userConfigPath', 'topLevelName', 'definedEnvironments', 'targetEnvironment', 'name', 'main', 'account_id', 'compatibility_date', 'compatibility_flags',
  'rules', 'build', 'no_bundle', 'minify', 'keep_names', 'tsconfig', 'alias', 'base_dir', 'find_additional_modules', 'preserve_file_names', 'jsx_factory', 'jsx_fragment', 'python_modules',
  'upload_source_maps', 'send_metrics', 'dependencies_instrumentation', 'dev', 'limits', 'placement', 'assets', 'cache', 'worker_loaders', 'version_metadata', 'secrets', 'migrations',
  'exports', 'vars', 'define', 'route', 'routes', 'triggers', 'workers_dev', 'preview_urls', 'logpush', 'addresses', 'observability', 'secrets_store_secrets', ...NAMES.map((n) => n.list.split('.')[0]!),
]);
/** They would pass to the practice Worker, or make no sense there. A file with no « addresses » changes no mail rule. */
const LEFT_OUT = ['env', 'previews', 'addresses', 'route', 'keep_vars', 'logpush', 'dev', 'secrets_store_secrets'];

const isFields = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x);
const at = (c: Config, path: string): unknown => path.split('.').reduce<unknown>((x, key) => (Array.isArray(x) ? x.filter(isFields).flatMap((e) => e[key]) : isFields(x) ? x[key] : undefined), c);
const list = (c: Config, path: string): Fields[] => { const x = at(c, path); return Array.isArray(x) ? x.filter(isFields) : []; };
const empty = (x: unknown): boolean => x === undefined || x === null || x === false || x === '' || (typeof x === 'object' && Object.values(x).every(empty));
const nameOf = (entry: Fields): string => String(entry.binding ?? entry.name ?? entry.queue ?? entry.service ?? entry.to ?? '');
const hosts = (c: Config): string[] => [c.route, ...(Array.isArray(c.routes) ? c.routes as unknown[] : [])].flatMap((r) => {
  const pattern = isFields(r) ? r.pattern : r;
  return typeof pattern === 'string' ? [pattern.replace(/^\w+:\/\//, '').split('/')[0]!] : [];
});
const isUnder = (name: string, host: string): boolean => name === host || name.endsWith(`.${host}`);
/** A live route with a wildcard goes before a practice domain of the same zone, so the live Worker would answer there. */
const covers = (host: string, name: string): boolean => host.startsWith('*') && name.endsWith(host.slice(1));
/** A workflow keeps its schedules in its own entry. */
const timed = (c: Config): Fields[] => [...list(c, 'workflows'), ...(isFields(c.exports) ? Object.values(c.exports).filter(isFields) : [])].filter((entry) => !empty(entry.schedules));
/** Where an entry of « exports » names another Worker, or a workflow of the account. */
const EXPORTED = ['transferred_to', 'transfer_from', 'name'] as const;
const isAddress = (value: unknown): boolean => /:\/\/|@|[\w-]\.[a-z]{2,}/i.test(JSON.stringify(value) ?? '');
/** Does this value name a live address of this Worker, or one under the same domain? */
const isLive = (value: unknown, live: Config, own: Practice): boolean => (JSON.stringify(value)?.match(/[\w-]+(\.[\w-]+)+/g) ?? [])
  .some((name) => !isUnder(name, own.host) && hosts(live).some((host) => isUnder(name, host.replace(/^\*\.?/, ''))));
const next = (name: unknown): string => `${String(name)}-next`;

/**
 * Writes the settings of the practice Worker, whole, from the live file and practice.json. The gate writes them in its clean folder,
 * beside the live file, and nobody edits them. It throws with all that practice.json must say first.
 */
export function practiceOf(live: Config, own: Practice): Fields {
  const out = structuredClone(live) as Fields, asked: string[] = [], played: Fields[] = [];
  for (const key of LEFT_OUT) delete out[key];

  // What the stand-in plays leaves its own list and becomes a private binding on the stand-in, under the same name.
  const plays = (entry: unknown): boolean => {
    const name = isFields(entry) ? nameOf(entry) : '', entrypoint = own.plays?.[name];
    if (entrypoint) played.push({ binding: name, service: own.standIn, entrypoint });
    return Boolean(entrypoint);
  };
  for (const [key, value] of Object.entries(out)) {
    if (Array.isArray(value)) out[key] = value.filter((entry) => !plays(entry));
    else if (isFields(value) && 'binding' in value && plays(value)) delete out[key];
  }
  // A vault entry has one method, get(), and the stand-in has the same one.
  for (const s of list(live, 'secrets_store_secrets')) played.push({ binding: s.binding, service: own.standIn, entrypoint: 'Vault', props: { name: s.secret_name } });

  for (const { list: path, field, how } of NAMES) for (const entry of list(out, path)) {
    if (how === 'name') { if (entry[field] !== undefined) entry[field] = next(entry[field]); continue; }
    const id = own.ids?.[nameOf(entry)];
    if (id) entry[field] = id;
    else asked.push(`ids.${nameOf(entry)}: the id of its practice store`);
  }
  if (isFields(out.exports)) for (const entry of Object.values(out.exports).filter(isFields))
    for (const field of EXPORTED) if (entry[field] !== undefined) entry[field] = next(entry[field]);
  for (const entry of timed(out)) delete entry.schedules;
  for (const key of ['vars', 'define']) for (const [name, value] of Object.entries(isFields(out[key]) ? out[key] : {})) {
    if (own.vars && Object.hasOwn(own.vars, name)) (out[key] as Fields)[name] = own.vars[name];
    else if (isAddress(value)) asked.push(`vars.${name}: it holds an address`);
  }
  if (asked.length) throw new Error(`practice.json must say:\n${asked.join('\n')}`);

  return {
    ...out,
    name: next(live.name),
    routes: (own.routes ?? []).map((pattern) => ({ pattern, custom_domain: true })),
    triggers: { crons: [...(own.crons ?? [])] },
    workers_dev: false,
    preview_urls: false,
    observability: { enabled: true },
    services: [...list(out, 'services'), { binding: 'STAND_IN', service: own.standIn }, ...played],
  };
}

/**
 * What the practice Worker would share with a live one. The gate asks it just before each practice deploy, on both files as the deploy
 * tool reads them, and ships when the list is empty. It trusts nothing of practiceOf, so it also judges a block written by hand.
 */
export function shared(live: Config, practice: Config, own: Practice): string[] {
  const out: string[] = [], say = (text: string) => void out.push(text);
  const isNext = (name: unknown): boolean => typeof name === 'string' && /-next(-|$)/.test(name);
  const taken = new Set(NAMES.flatMap((n) => list(live, n.list).map((entry) => entry[n.field])));

  if (practice.name !== next(live.name)) say(`the practice Worker is called « ${next(live.name)} »`);
  for (const { list: path, field, how, optional } of NAMES) for (const entry of list(practice, path)) {
    const value = entry[field], what = `${path} ${nameOf(entry)}`;
    if (value === undefined) { if (!optional) say(`${what}: ${field} is not written`); }
    else if (taken.has(value)) say(`${what}: « ${String(value)} » is live`);
    else if (how === 'name' && !isNext(value)) say(`${what}: « ${String(value)} » does not end in « -next »`);
  }
  for (const [name, entry] of Object.entries(isFields(practice.exports) ? practice.exports : {})) if (isFields(entry))
    for (const other of EXPORTED.map((field) => entry[field])) if (other !== undefined && !isNext(other)) say(`exports ${name}: « ${String(other)} » is live`);

  if (!own.host || hosts(live).some((host) => isUnder(host, own.host))) say(`a live address sits under « ${own.host} »`);
  for (const host of hosts(practice)) if (!isUnder(host, own.host)) say(`the route « ${host} » is not under « ${own.host} »`);
  for (const host of [own.host, ...hosts(practice)]) for (const wide of hosts(live)) if (covers(wide, host)) say(`the live route « ${wide} » answers for « ${host} »`);
  if (JSON.stringify(at(practice, 'triggers.crons') ?? []) !== JSON.stringify(own.crons ?? [])) say('its schedules are not those of practice.json');
  if (timed(practice).length || !empty(at(practice, 'triggers.events'))) say('a workflow or an event of the account would start work there');
  for (const key of ['workers_dev', 'preview_urls']) if (practice[key] !== false) say(`${key} is written, and false`);
  if (practice.addresses !== undefined) say('« addresses » would change the live mail rules, even when it is empty');
  if (!empty(practice.secrets_store_secrets)) say('it holds an entry of the vault');
  if (practice.logpush || JSON.stringify(practice.observability ?? {}).includes('destinations')) say('its lines would leave with the live ones');

  for (const key of ['vars', 'define']) for (const [name, value] of Object.entries(isFields(practice[key]) ? practice[key] : {})) {
    const written = own.vars !== undefined && Object.hasOwn(own.vars, name);
    if (isLive(value, live, own) || (isAddress(value) && !written)) say(`${key} ${name}: it holds a live address, or one that practice.json does not give`);
    // The door makes its links from HOSTS. A live name there would send a tester's link to the live place.
    if (key === 'vars' && name === 'HOSTS') for (const host of String(value).split(',').map((h) => h.trim()).filter(Boolean)) if (!isUnder(host, own.host)) say(`vars HOSTS: « ${host} » is not under « ${own.host} »`);
  }
  if (!list(practice, 'services').some((s) => s.binding === 'STAND_IN' && s.service === own.standIn)) say('no STAND_IN: its calls would reach the real vendors');
  if (list(live, 'services').some((s) => s.binding === 'STAND_IN')) say('the live settings bind a STAND_IN: the live Worker would speak to it');
  for (const [key, value] of Object.entries(practice)) if (!KNOWN.has(key) && !empty(value)) say(`« ${key} » is new to this check: play it in the stand-in, or teach practice.ts what it reaches`);
  return out;
}

/** One question that a vendor answers. The first rule that fits is taken, and `path` is the beginning of the path. */
export interface Rule { host: string; path?: string; answer: (request: Request) => Response | Promise<Response> }

// Made-up data chooses the fault. An item called « tea play-down-until-1766600000 » finds the vendor down until that second.
const FAULT = /play-(down|busy|slow|silent)(?:-until-(\d{10}))?/;
const SECONDS = { down: 0, busy: 0, slow: 5, silent: 60 } as const, STATUS = { down: 503, busy: 429, slow: 0, silent: 504 } as const;

/** The fetch of the Worker that plays the vendors. A vendor that nobody plays is answered 599, and the log names it. */
export function standIn(rules: readonly Rule[]): (request: Request) => Promise<Response> {
  return async (request) => {
    const url = new URL(request.url), body = await request.clone().text();
    const rule = rules.find((r) => r.host === url.host && url.pathname.startsWith(r.path ?? '/'));
    const [, word, until] = FAULT.exec(url.search + body) ?? [];
    const fault = word && (!until || Date.now() < Number(until) * 1000) ? word as keyof typeof STATUS : null;
    if (fault) await new Promise((go) => setTimeout(go, SECONDS[fault] * 1000));
    const answer = !rule ? new Response(null, { status: 599 }) : fault && STATUS[fault] ? new Response(null, { status: STATUS[fault] }) : await rule.answer(request);
    log('request', { vendor: url.host, method: request.method, status: answer.status, kind: fault ?? undefined });
    return answer;
  };
}

/** What the gate and the project give to the drill. An account is made up, and new each time. */
export interface Place {
  /** Publishes this commit in the practice place with the gate's own steps, live check included. Gives the version id, or throws. */
  ship: (commit: string) => Promise<string>;
  /** Returns to that version by the road that a live return takes. */
  back: (version: string) => Promise<void>;
  /** Writes one thing for this account and gives the mark by which `read` names it. */
  write: (account: string, item: string) => Promise<string>;
  /** The marks that the account's object can read, and the version of the code that the object itself runs. */
  read: (account: string) => Promise<{ version: string; marks: string[] }>;
  wait: (ms: number) => Promise<unknown>;
  now: () => number;
}
/** `live`: the commit that is live now, null for a Worker that never was. `undo`: the class that the gate worked out. `delay`: the config's max_delay, in seconds. */
export interface Asked { worker: string; commit: string; live: string | null; undo: 'A' | 'B' | 'C' | 'D'; delay?: number }
/**
 * proved: the way back works. first: there is nothing to go back to. one-way: class C or D, whose own page asks for another proof.
 * failed: correct the commit. unsure: the place itself was not well, so run it again.
 */
export interface Proof { worker: string; commit: string; live: string | null; state: 'proved' | 'first' | 'one-way' | 'failed' | 'unsure'; why: string; versions: string[]; at: string }

class Unsure extends Error {}

/** Four turns on new accounts: the live commit writes, this one reads and writes, the live one comes back and reads all, this one returns. One drill at a time for each Worker. */
export async function drill(place: Place, { worker, commit, live, undo, delay = 300 }: Asked): Promise<Proof> {
  const run = crypto.randomUUID().slice(0, 8), held = new Map(['a', 'b'].map((x) => [`drill-${run}-${x}`, [] as string[]])), versions: string[] = [];
  let was = '';

  /** An awake object keeps the older code for a while. Its answer proves nothing until it says the right version. */
  const settled = async (account: string, version: string) => {
    const until = place.now() + (delay + 30) * 1000;
    for (let errors = 0; ;) {
      // The object is cut when it takes the new code, and a call that runs at that moment fails. Three errors in a row are the commit's own.
      const seen = await place.read(account).catch((e: unknown) => { if (++errors === 3) throw e; return null; });
      if (!seen) { await place.wait(5_000); continue; }
      errors = 0;
      if (seen.version === version) return seen.marks;
      if (was && seen.version !== was) throw new Unsure('another version answers: somebody else uses this practice place');
      if (place.now() >= until) throw new Error('the object never took the version');
      await place.wait(15_000);
    }
  };
  const visit = async (version: string, writes: boolean) => {
    for (const [account, mine] of held) {
      for (const look of writes ? ['before', 'after'] : ['before']) {
        if (look === 'after') mine.push(await place.write(account, `${account}-${versions.length}-${mine.length}`));
        const marks = await settled(account, version);
        if (mine.some((mark) => !marks.includes(mark))) throw new Error('it does not read what was written before');
        if (marks.some((mark) => !mine.includes(mark))) throw new Error('an account reads what another one wrote');
      }
    }
    was = version;
  };
  const end = (state: Proof['state'], why = ''): Proof => ({ worker, commit, live, state, why, versions, at: new Date(place.now()).toISOString() });
  const ship = async (what: string) => { const version = await place.ship(what); versions.push(version); return version; };

  const FIRST = 'the live commit, which writes';
  let turn = FIRST;
  try {
    const before = live === null ? null : await ship(live);
    if (before) await visit(before, true);
    turn = 'this commit, which reads and writes';
    const after = await ship(commit);
    if (after === before) throw new Unsure('the two commits have the same version id');
    await visit(after, true);
    if (!before) return end('first');
    if (undo === 'C' || undo === 'D') return end('one-way');
    turn = 'the live commit again, after the return';
    await place.back(before);
    await visit(before, true);
    turn = 'this commit again';
    await place.back(after);
    await visit(after, false);
    return end('proved');
  } catch (e) {
    return end(e instanceof Unsure || turn === FIRST ? 'unsure' : 'failed', `${turn}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** The gate asks it before the live deploy, with the last proof of its log. Null: it may go. A yes that the class asks for comes on top. */
export function mayGoLive(proof: Proof | undefined, now: { worker: string; commit: string; live: string | null }): string | null {
  if (proof?.worker !== now.worker || proof.commit !== now.commit) return 'this commit has not run in the practice place';
  if (proof.live !== now.live) return 'the live commit changed since the drill: run it again';
  return proof.state === 'failed' || proof.state === 'unsure' ? `the drill ended as ${proof.state} · ${proof.why}` : null;
}
