// follows: release, proof, place, setting, vault, undo
// The one command that ships a commit, and the list of what it asks first. It runs on the computer that ships, and no Worker imports it.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, posix, relative, resolve } from 'node:path';
import { sharedSets } from '#hub-core/check/apart';
import { keptProblems, type EndRule, type Kept } from '#hub-core/check/kept';
import { storeProblems, type Deployed, type Holders } from '#hub-core/check/stores';
import { back as goBack, storesOf, type Return, type Road, type Row, type Seen, type Undo } from '#hub-core/release/back';
import { classChanges, markUsed, provisioned, type Answer, type Line, type Provisioned, type Question, type Settings } from '#hub-core/release/classes';
import { readServed, say as sayHit, type Names } from '#hub-core/release/leaks';
import { askBefore, liveCheck, type Live, type Net } from '#hub-core/release/live';
import { drill, mayGoLive, practiceOf, shared, type Config, type Place, type Practice, type Proof } from '#hub-core/release/practice';

declare const process: { pid: number; kill(pid: number, signal: 0): boolean };

// ── What the project says ────────────────────────────────────────────────────────────────────────────────

/** The release that is asked about. */
export interface Now {
  worker: string; client: string; practice: boolean; commit: string;
  /** What is broken live, when this release repairs it. */
  fault: string;
  /** The row of what is live, null for a first release. */
  was: Row | null;
  undo: Undo; stays: string;
  /** The empty folder that holds the commit, built. */
  stage: string;
  /** The settings that ship, and the ones that are live, as the deploy tool's own reader gives them. */
  config: Config; before: Config | null;
  /** What differs from the live commit, by its path from the Worker's folder. */
  changed: Readonly<Record<string, { was: string; now: string }>>;
}
/** A fact that the project has, or why it has none. The compiler asks for each one, and the gate refuses one that is missing. */
export type Fact<T> = ((now: Now) => T | Promise<T>) | { none: string };
export interface Facts {
  /** version-and-check: the questions of the live check. No Worker is without them. */
  live: (now: Now) => Live;
  /** What a deploy would cut now, in words. An empty list: nothing. */
  busy: Fact<string[]>;
  /** clean-release: reads what ships, and says each leak. */
  clean: Fact<string[]>;
  /** clean-release, after the deploy: the public files to fetch again, by their path. */
  served: Fact<{ site: string; files: readonly string[]; names: Names }>;
  /** client-apart: all the Workers of each company, and what stays common. */
  apart: Fact<{ sets: Readonly<Record<string, readonly Config[]>>; common?: Readonly<Record<string, string>> }>;
  /** one-holder: every Worker of the account, in each of its places. */
  holders: Fact<{ workers: readonly Deployed[]; holders: Holders }>;
  /** what-is-kept: the register and what the code erases. The gate adds the rules of the live buckets. */
  kept: Fact<Pick<Kept, 'register' | 'erases' | 'ends'>>;
  /** bench-before-change: whyNot, called once for each model or prompt of this Worker. */
  bench: Fact<readonly (Promise<string | null> | string | null)[]>;
  /** copy-and-restore: the last drill of each class, as lastDrill gives it. */
  copies: Fact<Readonly<Record<string, Date | null>>>;
  /** fill-by-pages: how many objects there are, how many have finished, how many rows failed. */
  filled: Fact<{ objects: number; finished: number; failures: number }>;
  /** own-secret: the prints that boundPrints answers, and those of the spares. */
  secrets: Fact<{ bound: Readonly<Record<string, string>>; spares: Readonly<Record<string, string>> }>;
  /** practice-place: practice.json, and the two hands of the drill. */
  practice: (Practice & Pick<Place, 'write' | 'read'>) | { none: string };
}

// ── What the computer gives ──────────────────────────────────────────────────────────────────────────────

type Command = readonly string[];
export interface Machine extends Net {
  /** The Worker's folder, in Git. `near`: the neighbours that its code imports, by their path from the top of the repository. */
  project: string; near?: readonly string[];
  /** The log, one file for each act, so two computers never write the same one. The copies. The locks of this computer, outside the project. */
  log: string; copies: string; locks: string;
  account: string;
  /** Reads the vendor's sign-in at the moment it serves. The gate keeps it in memory, and only the deploy tool receives it. */
  signIn: () => Promise<string>;
  /** The pinned deploy tool, the tool of the library, the install from the lock file, the one check. */
  tool: Command; hub: Command; install: Command; check: Command;
  /** The two readers of the deploy tool. */
  read: { raw: (file: string) => Config; seen: (file: string, client?: string) => Config };
  env: Readonly<Record<string, string | undefined>>;
  say: (line: string) => void;
  /** Reaches a person. */
  call: (text: string) => void;
}
export interface Order { commit?: string; client?: string; practice?: boolean; fault?: string; yes?: boolean; go?: boolean }
/** plan: all is well and nothing was done. refused: `why`. nothing: the deploy reached nobody. The others are the words of the live check, and `returned` is the way back. */
export interface Card { state: 'plan' | 'refused' | Row['state']; worker: string; place: string; commit: string; was: string; version: string; undo: Undo; why: string[]; said: Said[]; stays: string; returned?: Return }
export interface Said { step: string; problems: string[]; skipped?: string }

/** What a command of a project may know of this computer. Anything else, a key first, is left out. */
const KNOWS = /^(PATH|LANG|LC_\w+|TZ|TMPDIR|TEMP|TMP|NPM_CONFIG_CACHE|SYSTEMROOT|COMSPEC|PATHEXT|WINDIR)$/i;
/** An environment without our keys, and an empty home folder: the sign-in of the vendor is a file in the real one. */
export const clean = (env: Machine['env'], home: string): Record<string, string | undefined> =>
  ({ ...Object.fromEntries(Object.entries(env).filter(([name]) => KNOWS.test(name))), HOME: home, USERPROFILE: home, CI: 'true', GIT_CONFIG_GLOBAL: join(home, 'none'), GIT_OPTIONAL_LOCKS: '0' });

interface Ran { ok: boolean; out: string }
/** The code of the command decides. Nothing here reads its words to say that it went well. */
const run = ([file = '', ...args]: Command, cwd: string, env: Record<string, string | undefined>): Promise<Ran> => new Promise((done) =>
  void execFile(file, args, { cwd, env, maxBuffer: 1 << 28, timeout: 30 * 60_000 }, (error, out, err) => done({ ok: !error, out: `${out}${error ? `${err}${out || err ? '' : error.message}` : ''}` })));
const lastLines = (text: string) => text.trim().split('\n').slice(-20);

// ── What the gate works out alone ────────────────────────────────────────────────────────────────────────

const SETTINGS = /^wrangler\.(jsonc?|toml)$/, TAG = 12;
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((one): one is string => typeof one === 'string') : []);
const keys = (x: unknown): string[] => (typeof x === 'object' && x !== null ? Object.keys(x) : []);
const added = ({ was, now }: { was: string; now: string }) => { const old = new Set(was.split('\n')); return now.split('\n').filter((l) => !old.has(l)).join('\n'); };

const MOVES = /\bDROP\s+(TABLE|COLUMN)\b|\bRENAME\s+(TO|COLUMN|\S+\s+TO)\b|\b(INSERT\s+(OR\s+\w+\s+)?|REPLACE\s+)INTO\b[^;]*?\bSELECT\b|\.deleteAll\(/i;
const REWRITES = /\b(DELETE\s+FROM|UPDATE\s+(OR\s+\w+\s+)?\S+\s+SET|(INSERT\s+(OR\s+\w+\s+)?|REPLACE\s+)INTO)\b/i, CHANGES = /\bDELETE\s+FROM\b|\bUPDATE\s+(OR\s+\w+\s+)?\S+\s+SET\b|\bREPLACE\s+INTO\b/i;
const STORES = /\bCREATE\s+(\w+\s+)?(TABLE|INDEX)\b|\bADD\s+COLUMN\b|\.put\(/i, SHAPES = /#hub-core\/(steps|record\/|outbox)/, FILLS = /#hub-core\/steps\/fill/;
/** What never reaches the vendor, and the library, whose own words say « UPDATE » everywhere: there, only a new step counts. */
const ASIDE = /(^|\/)tests?\/|\.test\.\w+$|\.md$/, LIBRARY = /^hub-core\//;
/** The SQL of each numbered step, whole: a step can hold its verb and its table on two lines. */
const stepsIn = (file: string, text: string) => (file.endsWith('.sql') ? [text] : [...text.matchAll(/\bsql\s*:\s*(`(?:\\[^]|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g)].map((m) => m[1]!));
/** The undo class, read from what changes. A doubt takes the higher one, and the message of the commit can only raise it. */
export function undoOf({ closes, changed, before, now, said }: { closes: boolean; changed: Now['changed']; before: Config | null; now: Config; said?: Undo | undefined }): Undo {
  const texts = Object.entries(changed).filter(([file]) => !ASIDE.test(file)).map(([file, c]) => {
    const old = stepsIn(file, c.was);
    return { now: c.now, more: added(c), steps: stepsIn(file, c.now).filter((s) => !old.includes(s)).join(';\n'), ours: !LIBRARY.test(file) };
  }).filter((c) => c.more.trim());
  const had = new Set(before ? storesOf(before) : []);
  const found: Undo = closes ? 'C'
    : texts.some((c) => MOVES.test(c.steps) || CHANGES.test(c.steps) || (c.ours && (MOVES.test(c.more) || FILLS.test(c.now) || (SHAPES.test(c.now) && REWRITES.test(c.more))))) ? 'D'
      : texts.some((c) => STORES.test(c.more) || SHAPES.test(c.now)) || storesOf(now).some((s) => !had.has(s)) ? 'B' : 'A';
  return said && said > found ? said : found;
}

/** `secrets`: the names of the secrets that the live Worker holds. */
export function settingsProblems({ now, before, secrets, files }: { now: Config; before: Config | null; secrets: readonly string[]; files: readonly string[] }): string[] {
  const asked = strings((now.secrets as Record<string, unknown> | undefined)?.required), vars = keys(now.vars), out: string[] = [];
  for (const name of secrets) if (!asked.includes(name)) out.push(vars.includes(name) ? `the variable ${name} would erase the secret of the same name` : `the secret ${name} is on the Worker and not under « secrets.required »`);
  for (const name of asked) if (vars.includes(name)) out.push(`${name} is a variable and a secret: the variable would erase the secret`);
  if (now.keep_vars) out.push('« keep_vars » hides what was typed in the dashboard: write each variable in the file');
  // The deploy tool leaves the schedules alone when the file has no list, so a return could not take a new one away.
  if (!Array.isArray((now.triggers as Fields | undefined)?.crons)) out.push('write « triggers.crons » in the file, even as an empty list: without it, a return leaves the schedules of the newer release');
  const day = (c: Config) => JSON.stringify([c.compatibility_date, c.compatibility_flags]);
  if (before && day(before) !== day(now) && files.some((f) => !SETTINGS.test(f))) out.push('a new compatibility date ships alone, with no other change');
  return out;
}

/** Nobody is there to answer, so the deploy tool takes a domain from another Worker without a word, « --strict » or not. */
export const takenDomains = (config: Config, domains: readonly { hostname?: unknown; service?: unknown }[]): string[] =>
  (Array.isArray(config.routes) ? config.routes as unknown[] : []).flatMap((r) => {
    const { pattern, custom_domain: own } = (typeof r === 'object' && r !== null ? r : {}) as Fields, other = own ? domains.find((d) => d.hostname === pattern && d.service !== config.name) : undefined;
    return other ? [`the domain ${String(pattern)} belongs to the Worker « ${String(other.service)} », and this deploy would take it`] : [];
  });

/** The log, the vendor and the history must say the same before anything ships. */
export function disagreement(last: Row | null, serving: string | null, known: boolean): string | null {
  if (!last) return serving ? 'this Worker is live and the log has no row for it: look at it first' : null;
  if (!serving) return 'the log has rows for this Worker, and the vendor does not know it';
  if (last.version !== serving) return `the log ends on ${last.version.slice(0, 8)} and ${serving.slice(0, 8)} is live: somebody shipped by another road`;
  return known ? null : `the live commit ${last.commit.slice(0, TAG)} is not in the past of this one: bring it in first`;
}

// ── The one list of steps ────────────────────────────────────────────────────────────────────────────────

/** What only the steps of the gate's own see. */
interface Inside extends Now { m: Machine; vendor: Vendor; classes: Answer; home: string; proofs: () => Proof[]; seenLive: Config; again: boolean; yes: boolean; notes: string[] }
interface Step { pattern: string; when: (n: Inside) => boolean; built: boolean; ask: (facts: Partial<Facts>, n: Inside) => Promise<string[] | { none: string }> }
type Given<K extends keyof Facts> = Facts[K] extends Fact<infer T> ? T : never;
const always = () => true, toPeople = (n: Inside) => !n.practice;
/** Why a fact is missing. « none » needs a reason that a person can read. */
const missing = (key: string, fact: { none: string } | undefined) => (!fact ? [`say the fact « ${key} », or { none: '<why>' }`] : fact.none.trim().length > 9 ? fact : [`« ${key} » has no reason`]);

/** A step that needs no fact of the project. */
const own = (pattern: string, when: Step['when'], built: boolean, ask: (n: Inside) => string[] | Promise<string[]>): Step => ({ pattern, when, built, ask: async (_, n) => ask(n) });
/** A step that waits for a fact. A fact that nobody gave refuses. « none » is printed with its reason. */
const asks = <K extends Exclude<keyof Facts, 'live' | 'practice'>>(pattern: string, key: K, when: Step['when'], ask: (given: Given<K>, n: Inside) => string[] | Promise<string[]>): Step => ({
  pattern, when, built: true,
  ask: async (facts, n) => {
    const fact = facts[key] as Fact<Given<K>> | undefined;
    return typeof fact === 'function' ? ask(await fact(n), n) : missing(key, fact);
  },
});
const command = async (what: Command, n: Inside): Promise<string[]> => {
  const r = await run(what, n.m.project, clean(n.m.env, n.home));
  if (r.ok && n.fault) n.notes.push(...lastLines(r.out).filter(Boolean));
  return r.ok ? [] : lastLines(r.out);
};

/** The live commit that a drill can play. A row with no print was never shipped by this gate: its commit may know nothing of the practice place, so the first drill goes without it. */
const played = (was: Row | null) => (was?.print ? was.commit : null);

export const STEPS: readonly Step[] = [
  own('library-version', toPeople, false, (n) => command([...n.m.hub, 'gate', n.m.project, ...(n.fault ? ['--fault', n.fault] : [])], n)),
  // Rules, card, types, tests and dry build. A commit that is already live has passed it.
  own('one-check', (n) => !n.again, false, (n) => command([...n.m.check, n.commit], n)),
  { pattern: 'version-and-check', when: always, built: false, ask: async ({ live }) => (live ? [] : ['this Worker has no question for the live check: say the fact « live »']) },
  own('one-gate', always, true, async (n) => [
    // The drill ships the live commit again, beside a secret that only the next one names.
    ...settingsProblems({ now: n.config, before: n.before, secrets: n.was && !n.again ? await n.vendor.secrets(n.worker) : [], files: Object.keys(n.changed) }),
    ...takenDomains(n.config, await n.vendor.domains()),
    ...(n.undo === 'A' || n.stays || n.practice || !n.was ? [] : [`class ${n.undo}: write what a return leaves behind in the message of the commit, « Stays: … »`]),
  ]),
  own('object-classes', always, true, (n) => n.classes.problems),
  asks('clean-release', 'clean', always, (hits) => hits),
  asks('client-apart', 'apart', toPeople, ({ sets, common }) => sharedSets(sets, common)),
  asks('one-holder', 'holders', toPeople, ({ workers, holders }) => storeProblems(workers, holders)),
  asks('what-is-kept', 'kept', toPeople, async (kept, n) =>
    keptProblems({ ...kept, config: n.config, lifecycles: await n.vendor.rules(n.config), today: new Date(n.m.now()).toISOString().slice(0, 10) })),
  asks('bench-before-change', 'bench', toPeople, async (all) => (await Promise.all(all)).filter((why): why is string => why !== null)),
  // Never before a repair: what is broken live comes first.
  asks('copy-and-restore', 'copies', (n) => toPeople(n) && !n.fault && n.was !== null && (n.undo === 'C' || n.undo === 'D'), (drills, n) =>
    Object.entries(drills).filter(([, at]) => !at || n.m.now() - at.getTime() > 45 * 86_400_000).map(([cls, at]) => `${cls}: its last copy that was loaded back is ${at ? `of ${at.toISOString().slice(0, 10)}` : 'missing'}, and 45 days is the most`)),
  asks('fill-by-pages', 'filled', (n) => toPeople(n) && Object.values(n.changed).some((c) => /\bDROP\s+COLUMN\b/i.test(added(c))), ({ objects, finished, failures }) =>
    (finished < objects || failures ? [`an old column leaves: ${finished} of ${objects} objects have finished, and ${failures} rows failed`] : [])),
  asks('own-secret', 'secrets', (n) => toPeople(n) && n.was !== null, prints),
  {
    pattern: 'practice-place', when: always, built: true,
    ask: async ({ practice }, n) => {
      if (!practice || 'none' in practice) return missing('practice', practice);
      if (n.practice) return shared(n.seenLive, n.config, practice);
      const no = mayGoLive(n.proofs().at(-1), { worker: n.worker, commit: n.commit, live: played(n.was) });
      return no ? [no] : [];
    },
  },
  // Last, because the answer is old after a minute.
  {
    pattern: 'one-gate', when: (n) => toPeople(n) && !n.yes, built: true,
    ask: async ({ busy }, n) => (typeof busy === 'function' && !n.was ? [] : (await cuts(busy, n)).map((c) => `${c}: ask the person on air, then run it again with --yes`)),
  },
];
/** What a deploy would cut. A service that does not say it is taken as busy. */
async function cuts(fact: Fact<string[]> | undefined, n: Now): Promise<string[]> {
  if (typeof fact !== 'function') return fact ? [] : ['nobody said what a deploy would cut (the fact « busy »)'];
  const heard = await Promise.resolve().then(() => fact(n)).catch(() => null);
  return Array.isArray(heard) ? heard : ['the service did not say what a deploy would cut'];
}
/** Names only: a print is no secret, and it has no place in a log either. */
function prints({ bound, spares }: Given<'secrets'>): string[] {
  return Object.entries(bound).flatMap(([name, print]) => (!spares[name] ? [`${name}: it has no spare`] : spares[name] === print ? [] : [`${name}: the Worker holds another value than its spare`]));
}

async function askAll(steps: readonly Step[], facts: Partial<Facts>, n: Inside): Promise<Said[]> {
  const said: Said[] = [];
  for (const step of steps) {
    if (!step.when(n)) continue;
    // A step that breaks refuses. Silence is never a yes.
    const heard = await step.ask(facts, n).catch((e: unknown) => [e instanceof Error ? e.message : String(e)]);
    said.push('none' in heard ? { step: step.pattern, problems: [], skipped: heard.none } : { step: step.pattern, problems: heard });
  }
  return said;
}

// ── The vendor ───────────────────────────────────────────────────────────────────────────────────────────

class No extends Error { code: number; constructor(code: number, text: string) { super(text); this.code = code; } }
interface Version { id: string; tag: string; by: string; made: string }
type Fields = Record<string, unknown>;
const NOBODY = [10007, 10090, 10092], SECRET_CHANGED = 10220;

/** The questions that the gate asks the vendor's own interface. What does not answer throws, and nothing ships. */
export function vendorOf(m: Pick<Machine, 'account' | 'signIn' | 'fetch'>) {
  const ask = async (path: string, body?: object): Promise<{ result: unknown; info: Fields }> => {
    const r = await m.fetch(`https://api.cloudflare.com/client/v4/accounts/${m.account}${path}`, {
      headers: { authorization: `Bearer ${await m.signIn()}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(30_000), ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    const said = await r.json().catch(() => null) as { success?: boolean; result?: unknown; result_info?: Fields; errors?: { code: number; message: string }[] } | null;
    if (!said?.success) throw new No(said?.errors?.[0]?.code ?? 0, `the vendor said: ${said?.errors?.[0]?.message ?? `status ${r.status}`}`);
    return { result: said.result, info: said.result_info ?? {} };
  };
  /** Every page of a list. Some lists give the number of their pages, others only the count of what they hold. */
  const pagesOf = (info: Fields): number => {
    const all = info.total_pages ?? Math.ceil(Number(info.total_count ?? 0) / Number(info.per_page ?? 100));
    if (!Number.isFinite(Number(all))) throw new Error('the vendor gave a list and no number of pages');
    return Number(all);
  };
  const every = async (path: string, key?: string): Promise<Fields[]> => {
    const out: Fields[] = [];
    for (let page = 1, cursor = ''; ;) {
      const { result, info } = await ask(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      const items = key ? (result as Fields | null)?.[key] : result;
      if (!Array.isArray(items)) throw new Error(`the vendor gave no list for ${path.split('?')[0]}`);
      out.push(...items as Fields[]);
      cursor = typeof info.cursor === 'string' ? info.cursor : '';
      if (!cursor && page >= pagesOf(info)) return out;
      page++;
    }
  };
  const versionFrom = (v: Fields): Version => {
    const notes = (v.annotations ?? {}) as Fields;
    return { id: String(v.id), tag: String(notes['workers/tag'] ?? ''), by: String(notes['workers/triggered_by'] ?? ''), made: String((v.metadata as Fields | undefined)?.created_on ?? '') };
  };
  const orNull = <T>(work: Promise<T>): Promise<T | null> => work.catch((e: unknown) => { if (e instanceof No && NOBODY.includes(e.code)) return null; throw e; });
  const at = (worker: string) => `/workers/scripts/${worker}`;
  return {
    /** The one version that has all the traffic. Null: the vendor does not know this Worker. */
    async serving(worker: string): Promise<Version | null> {
      const all = await orNull(ask(`${at(worker)}/deployments`));
      const now = (all?.result as { deployments?: { versions: { version_id: string; percentage: number }[] }[] } | undefined)?.deployments?.[0]?.versions.filter((v) => v.percentage > 0);
      if (!now) return null;
      if (now.length !== 1) throw new Error('the traffic is split between two versions: finish that deployment first');
      return versionFrom((await ask(`${at(worker)}/versions/${now[0]!.version_id}`)).result as Fields);
    },
    async seen(worker: string, target: Row): Promise<Seen> {
      const all = (await every(`${at(worker)}/versions?deployable=true`, 'items')).map(versionFrom), mine = all.find((v) => v.id === target.version), here: Record<string, () => Promise<Fields[]>> = {
        bucket: () => every('/r2/buckets', 'buckets'), kv: () => every('/storage/kv/namespaces'), queue: () => every('/queues'),
      }, gone: string[] = [];
      for (const [kind, list] of Object.entries(here)) {
        const wanted = target.stores.filter((s) => s.startsWith(`${kind}:`));
        if (!wanted.length) continue;
        const names = new Set((await list()).map((one) => `${kind}:${String(one.name ?? one.queue_name ?? one.id)}`));
        gone.push(...wanted.filter((s) => !names.has(s)));
      }
      return { version: Boolean(mine), gone, secrets: all.filter((v) => mine && v.by === 'secret' && v.made > mine.made).map((v) => v.made) };
    },
    async classes(worker: string, removed: readonly string[]): Promise<Provisioned> {
      const list = await every('/workers/durable_objects/namespaces'), out = provisioned(worker, list);
      for (const n of list) if (n.script === worker && removed.includes(String(n.class))) {
        out[String(n.class)]!.objects = (await every(`/workers/durable_objects/namespaces/${String(n.id)}/objects`)).filter((o) => o.hasStoredData).length;
      }
      return out;
    },
    secrets: async (worker: string): Promise<string[]> => (await every(`${at(worker)}/secrets`)).map((s) => String(s.name)),
    domains: () => every('/workers/domains'),
    async rules(config: Config): Promise<NonNullable<Kept['lifecycles']>> {
      const buckets = storesOf(config).flatMap((s) => (s.startsWith('bucket:') ? [s.slice(7)] : []));
      return Object.fromEntries(await Promise.all(buckets.map(async (b) => [b, { rules: ((await ask(`/r2/buckets/${b}/lifecycle`)).result as { rules?: EndRule[] }).rules ?? [] }])));
    },
    /** All the traffic to one version. No force: when a secret changed, the vendor says so and we stop. Its own tool answers yes by itself. */
    async deploy(worker: string, version: string, message: string): Promise<string | null> {
      const body = { strategy: 'percentage', versions: [{ version_id: version, percentage: 100 }], annotations: { 'workers/message': message.slice(0, 100) }, code_update_strategy: { mode: 'immediate' } };
      return ask(`${at(worker)}/deployments`, body).then(() => null, (e: unknown) => {
        if (e instanceof No && e.code) return e.code === SECRET_CHANGED ? 'a secret took a new value since, and that version holds the older one' : e.message;
        throw e; // no answer: the row stays open, and the next start reads what is live
      });
    },
  };
}
type Vendor = ReturnType<typeof vendorOf>;

// ── The log and the locks ────────────────────────────────────────────────────────────────────────────────

const stamp = (m: Machine) => new Date(m.now()).toISOString().replace(/[:.]/g, '-');
const files = (folder: string, end: string) => (existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith(end)).sort() : []);
const json = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;

/** Every act has two files: one written before it, one after. An act with no second file was cut. */
export function logOf(m: Machine) {
  return {
    rows: (worker: string, place: string): (Row & { file: string })[] => files(m.log, '.open.json').flatMap((f) => {
      const row = json<Row>(join(m.log, f)), end = join(m.log, f.replace('.open.', '.closed.'));
      return row.worker === worker && row.place === place ? [{ ...row, ...(existsSync(end) ? json<Partial<Row>>(end) : {}), file: f }] : [];
    }),
    open(row: Row) {
      mkdirSync(m.log, { recursive: true });
      const file = `${row.worker}.${row.place}.${stamp(m)}.${crypto.randomUUID().slice(0, 4)}.open.json`;
      writeFileSync(join(m.log, file), `${JSON.stringify(row, null, 2)}\n`);
      return this.close({ ...row, file });
    },
    close: ({ file, ...row }: Row & { file: string }) => (end: Pick<Row, 'state' | 'version' | 'why'>): Row => {
      writeFileSync(join(m.log, file.replace('.open.', '.closed.')), `${JSON.stringify(end, null, 2)}\n`);
      return { ...row, ...end };
    },
    proofs: (worker: string): Proof[] => files(m.log, '.proof.json').filter((f) => f.startsWith(`${worker}.`)).map((f) => json<Proof>(join(m.log, f))),
    proved(proof: Proof) { mkdirSync(m.log, { recursive: true }); writeFileSync(join(m.log, `${proof.worker}.${stamp(m)}.proof.json`), `${JSON.stringify(proof, null, 2)}\n`); },
  };
}

const alive = (pid: number) => { try { return process.kill(pid, 0); } catch (e) { return (e as { code?: string }).code === 'EPERM'; } };
/** One at a time on this computer. The others wait, and a lock whose program is gone is given back. */
async function alone<T>(m: Machine, name: string, work: () => Promise<T>): Promise<T> {
  const place = join(m.locks, name), who = join(place, 'pid'), until = m.now() + 60 * 60_000;
  mkdirSync(m.locks, { recursive: true });
  for (let silent = 0; ;) {
    try { mkdirSync(place); break; } catch {
      const pid = existsSync(who) ? Number(readFileSync(who, 'utf8')) : 0;
      silent = pid ? 0 : silent + 1;
      if (pid ? !alive(pid) : silent > 5) { rmSync(place, { recursive: true, force: true }); continue; }
      if (m.now() > until) throw new Error(`another release holds « ${name} » for an hour, in program ${pid}`);
      await m.wait(2_000);
    }
  }
  writeFileSync(who, String(process.pid));
  try { return await work(); } finally { rmSync(place, { recursive: true, force: true }); }
}
function thisComputer(m: Machine): string {
  const file = join(m.locks, 'computer');
  mkdirSync(m.locks, { recursive: true });
  if (!existsSync(file)) writeFileSync(file, crypto.randomUUID().slice(0, 8));
  return readFileSync(file, 'utf8');
}

// ── The command ──────────────────────────────────────────────────────────────────────────────────────────

const BUILDING = ['build', 'base_dir'], READER = ['configPath', 'userConfigPath', 'topLevelName', 'definedEnvironments', 'targetEnvironment'];
const without = (config: Config, names: readonly string[]): Fields => Object.fromEntries(Object.entries(config).filter(([k, v]) => v !== undefined && !names.includes(k)));
const list = (folder: string): string[] => readdirSync(folder, { recursive: true }).map((f) => join(folder, f));

export function gateOf(facts: Partial<Facts>, m: Machine) {
  const vendor = vendorOf(m), log = logOf(m);
  /** Every sign-in that a program received. A long run can receive two. */
  const lent = new Set<string>(), signIn = async () => { const key = await m.signIn(); lent.add(key); return key; };
  const git = async (...args: string[]): Promise<string> => {
    const r = await run(['git', ...args], m.project, { ...clean(m.env, m.locks) });
    if (!r.ok) throw new Error(`git ${args[0]}: ${lastLines(r.out).join(' ')}`);
    return r.out;
  };
  /** No commit: the file as it stands in the folder. A return reads it there, because it must work on the day when Git does not answer. */
  const show = async (commit: string, file: string): Promise<string> => (commit ? git('show', `${commit}:./${file}`).catch(() => '') : readFileSync(join(m.project, file), 'utf8'));
  const placeOf = ({ client, practice }: Order) => (client ? `${client}${practice ? '-next' : ''}` : practice ? 'next' : 'live');
  /** The practice file is whole. The live file of several clients keeps one block for each. The file decides, because a client may be called « next ». */
  const block = (file: Fields, place: string) => (keys(file.env).includes(place) ? ['--env', place] : []);
  const deploying = async (home: string, more: Record<string, string> = {}) => ({ ...clean(m.env, home), CLOUDFLARE_API_TOKEN: await signIn(), CLOUDFLARE_ACCOUNT_ID: m.account, ...more });
  const hidden = (text: string) => [...lent].reduce((all, key) => (key ? all.replaceAll(key, '…') : all), text);

  /** The settings of a commit for one place, in both forms: one whole file, or one block for each client. `file` is what the deploy tool will read. */
  async function settingsAt(commit: string, order: Order, at: string): Promise<{ live: Config; now: Config; file: Fields } | null> {
    const names = commit ? (await git('ls-tree', '--name-only', commit, './')).split('\n') : readdirSync(m.project), name = names.find((f) => SETTINGS.test(f));
    if (!name) return null;
    mkdirSync(at, { recursive: true });
    const from = join(at, name), to = join(at, 'gate.json');
    if (!existsSync(from)) writeFileSync(from, await show(commit, name));
    const raw = m.read.raw(from), clients = keys(raw.env);
    // The tool takes the top of the file when it does not find the block, and ships the wrong company.
    if (clients.length ? !clients.includes(order.client ?? '') : order.client) throw new Error(clients.length ? `name the client: ${clients.join(', ')}` : 'this file has no block for a client');
    const live = m.read.seen(from, order.client || undefined);
    if (!order.practice) return { live, now: live, file: without(raw, []) };
    const own = facts.practice;
    if (!own || 'none' in own) throw new Error('this Worker has no practice place: say the fact « practice »');
    const file = without(practiceOf(order.client ? without(live, READER) : raw, own), READER);
    writeFileSync(to, JSON.stringify(file));
    return { live, now: m.read.seen(to), file };
  }

  /** classes.json as the commit holds it, and as it stands here. The gate marks a line after each deploy, the practice one first, so the marks alone may be unsaved. */
  async function linesAt(commit: string): Promise<{ lines: Line[]; here: Line[]; marksOnly: boolean }> {
    const file = join(m.project, 'classes.json'), held = JSON.parse(await show(commit, 'classes.json') || '[]') as Line[], here = existsSync(file) ? json<Line[]>(file) : [];
    const plain = (all: Line[]) => JSON.stringify(all.map((l) => ({ ...l, used: undefined }))), marksOnly = plain(held) === plain(here);
    return { lines: marksOnly ? here : held, here, marksOnly };
  }
  const where = async () => ({ prefix: (await git('rev-parse', '--show-prefix')).trim(), top: (await git('rev-parse', '--show-toplevel')).trim() });
  /** What this commit changes for this place, before anything is built. */
  async function measure(order: Order, commit: string, stage: string, work: string) {
    const settings = await settingsAt(commit, order, stage);
    if (!settings) throw new Error('this commit has no wrangler file');
    const { now: config } = settings, worker = String(config.name), place = placeOf(order), rows = log.rows(worker, place), was = rows.filter((r) => r.version && r.state !== 'nothing').at(-1) ?? null;
    const before = was && (await settingsAt(was.commit, order, join(work, 'before')).catch(() => null))?.now || null;
    // The neighbours too: a step can move data from there. « -z », because Git writes a name with an accent between quotes.
    const { prefix, top } = await where(), names = was ? (await git('-C', top, '--literal-pathspecs', 'diff', '-z', '--name-only', '--no-renames', was.commit, commit, '--', prefix || '.', ...(m.near ?? [])).catch(() => '')).split('\0').filter(Boolean).map((f) => posix.relative(prefix || '.', f)) : [];
    const changed = Object.fromEntries(await Promise.all(names.map(async (f) => [f, { was: await show(was!.commit, f), now: await show(commit, f) }])));
    const removed = Object.entries((config.exports ?? {}) as Record<string, Fields>).flatMap(([name, e]) => (e.state === 'deleted' ? [name] : []));
    const question: Question = {
      place, now: { settings: config as Settings, names: [] }, files: names, entry: relative(stage, resolve(stage, String(settings.file.main ?? ''))), lines: (await linesAt(commit)).lines,
      live: { release: before && was ? { settings: before as Settings, names: was.names } : null, classes: await vendor.classes(worker, removed) },
    };
    const message = await git('log', '-1', '--format=%B', commit), said = /^Undo: ([ABCD])\b/m.exec(message)?.[1] as Undo | undefined;
    return { ...settings, config, worker, place, rows, was, before, changed, question, stays: /^Stays: (.+)$/m.exec(message)?.[1]?.trim() ?? '', undo: undoOf({ closes: classChanges(question).closes, changed, before, now: config, said }) };
  }

  /** The commit in an empty folder. What Git does not hold is not there, and nothing of ours comes with it. */
  async function copyOf(commit: string, work: string): Promise<string> {
    const { prefix, top } = await where(), tree = join(work, 'stage');
    // The live commit, which the drill ships again, may be older than a neighbour.
    const near = (await Promise.all((m.near ?? []).map((one) => git('-C', top, 'cat-file', '-e', `${commit}:${one}`).then(() => [one], () => [])))).flat();
    mkdirSync(tree);
    await git('-C', top, '--literal-pathspecs', 'archive', '-o', join(work, 'commit.tar'), commit, ...(prefix ? [prefix, ...near] : []));
    // The tar of Git Bash takes « C: » at the head of a path for the name of a computer.
    const r = await run(['tar', '-xf', '../commit.tar'], tree, clean(m.env, work));
    if (!r.ok) throw new Error(`the copy of the commit failed: ${lastLines(r.out).join(' ')}`);
    const stage = resolve(tree, prefix), own = list(tree).filter((f) => /^(\.env|\.dev\.vars)(\.(?!example$|sample$).+)?$/.test(basename(f)));
    if (own.length) throw new Error(`the commit holds ${own.map((f) => relative(stage, f)).join(', ')}: a file of secrets never enters Git`);
    return stage;
  }

  const folderOf = (stage: string, config: Config): string => { const d = (config.assets as { directory?: string } | undefined)?.directory; return d ? resolve(stage, d) : ''; };
  /** Built once, by a program that has no sign-in. What is read, tested by its steps and published is this folder. */
  async function build(stage: string, home: string, work: string, order: Order, file: Fields) {
    const env = clean(m.env, home), meta = join(work, 'meta.json');
    writeFileSync(join(stage, 'gate.json'), JSON.stringify(file));
    // The cleaned public files are made after the build, and the tool refuses a folder that is not there yet.
    const assets = folderOf(stage, file), made = Boolean(assets) && !existsSync(assets);
    if (made) mkdirSync(assets, { recursive: true });
    const steps: Command[] = [m.install, [...m.tool, 'deploy', '--dry-run', '--config', join(stage, 'gate.json'), ...block(file, placeOf(order)), '--outdir', join(stage, 'compiled'), '--metafile', meta]];
    for (const what of steps) { const r = await run(what, stage, env); if (!r.ok) throw new Error(`${what.slice(0, 3).map((w) => basename(w)).join(' ')} failed\n${lastLines(r.out).join('\n')}`); }
    if (made && !readdirSync(assets).length) rmSync(assets, { recursive: true });
    rmSync(join(stage, 'compiled/README.md'), { force: true }); // the tool writes the hour in it, and the print would never be the same twice
    const [entry, out] = Object.entries(json<{ outputs: Record<string, { entryPoint?: string; exports?: string[] }> }>(meta).outputs).find(([, o]) => o.entryPoint) ?? [];
    if (!entry || !out) throw new Error('the build says no entry file');
    // The published settings name the compiled file, and no build command: nothing of the project runs beside the sign-in.
    // The compiled folder is flat, and holds modules alone: « prompts/voice.md » became « <hash>-voice.md », so a rule keeps the end of its pattern.
    const flat = (rules: unknown) => (Array.isArray(rules) ? { rules: (rules as Fields[]).map((r) => ({ ...r, globs: strings(r.globs).map((g) => `**/*${posix.basename(g).replace(/^\*+/, '')}`) })) } : {});
    const ready = (one: Fields) => ({ ...without(one, BUILDING), ...flat(one.rules), main: `compiled/${basename(entry)}`, no_bundle: true, find_additional_modules: true }), blocks = file.env as Record<string, Fields> | undefined;
    const ship = { ...ready(file), ...(blocks ? { env: Object.fromEntries(Object.entries(blocks).map(([c, b]) => [c, ready(b)])) } : {}) };
    writeFileSync(join(stage, 'ship.json'), JSON.stringify(ship, null, 2));
    return out.exports ?? [];
  }
  /** One print for all that is published: the settings, the compiled code and the public files. */
  function printOf(stage: string, config: Config): string {
    const assets = folderOf(stage, config), folders = [join(stage, 'compiled'), ...(assets ? [assets] : [])].filter((f) => existsSync(f)), print = createHash('sha256');
    for (const f of [join(stage, 'ship.json'), ...folders.flatMap(list).filter((p) => statSync(p).isFile())].sort()) print.update(`${relative(stage, f).replaceAll('\\', '/')}\0`).update(createHash('sha256').update(readFileSync(f)).digest('hex'));
    return print.digest('hex');
  }

  const questions = (n: Now): Live => { if (!facts.live) throw new Error('this Worker has no question for the live check: say the fact « live »'); return facts.live(n); };
  const triggers = (home: string) => async (target: Row): Promise<string[]> => {
    const file = join(m.copies, target.copy, 'ship.json');
    if (!target.copy || !existsSync(file)) return ['our own copy is not on this computer, so the routes and the schedules stayed as they were'];
    const r = await run([...m.tool, 'triggers', 'deploy', '--config', file, ...block(json<Fields>(file), target.place)], join(m.copies, target.copy), await deploying(home));
    return r.ok ? [] : ['the routes and the schedules were not set back', ...lastLines(hidden(r.out))];
  };

  /** An act that was cut is closed first, by what the vendor says now. It gives the row, closed. */
  async function settle(row: Row & { file: string }, n: Now, home: string): Promise<Row> {
    if (row.on !== thisComputer(m) && m.now() - Date.parse(row.at) < 60 * 60_000) throw new Error('another computer is shipping this Worker: wait for its row');
    const live = await vendor.serving(row.worker), close = log.close(row), landed = row.left ? live?.id === row.version : live && live.id !== row.was && live.tag === row.commit.slice(0, TAG);
    if (!live || (live.id === row.was && !landed)) return close({ state: 'nothing', version: '', why: ['it was cut before it reached anybody'] });
    if (!landed) return close({ state: 'unsure', version: live.id, why: ['another version is live: somebody shipped by another road'] });
    const unset = row.left ? await triggers(home)(row) : [], seen = await liveCheck(questions(n), live.id, { was: row.was, wrong: row.wrong }, m);
    return close({ state: seen.state, version: live.id, why: ['it was cut, and closed later', ...unset, ...seen.why] });
  }

  const roadOf = (n: Now, home: string): Road => ({
    rows: log.rows(n.worker, placeOf(n)), busy: () => (n.practice ? Promise.resolve([]) : cuts(facts.busy, n)), seen: (target) => vendor.seen(n.worker, target), open: (row) => log.open(row), triggers: triggers(home),
    deploy: (version, message) => vendor.deploy(n.worker, version, message), check: (version, left, wrong) => liveCheck(questions(n), version, { was: left, wrong }, m), on: thisComputer(m), now: () => new Date(m.now()).toISOString(),
  });
  /** An empty home folder and a folder for the work, gone at the end. */
  async function inside<T>(work: (folder: string, home: string) => Promise<T>): Promise<T> {
    const folder = mkdtempSync(join(tmpdir(), 'gate-')), home = join(folder, 'home');
    mkdirSync(home);
    try { return await work(folder, home); } finally { rmSync(folder, { recursive: true, force: true }); }
  }

  const ship = (order: Order): Promise<Card> => alone(m, 'release', () => inside(async (work, home) => {
    const go = order.go ?? false, practice = order.practice ?? false, head = (await git('rev-parse', 'HEAD')).trim();
    const commit = order.commit ? (await git('rev-parse', '--verify', `${order.commit}^{commit}`)).trim() : head;
    const card: Card = { state: 'refused', worker: '', place: placeOf(order), commit, was: '', version: '', undo: 'A', why: [], said: [], stays: '' };
    const refuse = (...why: string[]): Card => ({ ...card, why });
    if (!practice && commit !== head) return refuse('only the commit where this folder stands goes to people');
    const unsaved = (await git('status', '--porcelain', '--', '.')).split('\n').filter(Boolean);
    if (unsaved.some((l) => !l.endsWith('classes.json')) || (unsaved.length && !(await linesAt(head)).marksOnly)) return refuse('there is unsaved work here: commit it, or put it aside');

    const stage = await copyOf(commit, work);
    const change = await measure(order, commit, stage, work), { worker, place, rows, was, undo, stays } = change;
    Object.assign(card, { worker, was: was?.version ?? '', undo, stays });
    const now: Now = { worker, client: order.client ?? '', practice, fault: order.fault ?? '', commit, was, undo, stays, stage, config: change.config, before: change.before, changed: change.changed };
    const cut = rows.find((r) => r.state === 'shipping');
    if (cut) {
      if (!go) return refuse('the last act was cut: the next « go » closes its row first');
      const row = await settle(cut, now, home);
      return { ...refuse(`the last act was cut. Its row is closed: ${row.state}`, ...row.why, 'read it, then run this again'), version: row.version };
    }
    const serving = await vendor.serving(worker), known = !was || practice || await git('merge-base', '--is-ancestor', was.commit, commit).then(() => true, () => false);
    const no = disagreement(was, serving?.id ?? null, known);
    if (no) return refuse(no);

    const n: Inside = { ...now, m, vendor, home, classes: { changes: [], closes: false, problems: [] }, proofs: () => log.proofs(worker), seenLive: change.live, again: practice && log.rows(String(change.live.name), placeOf({ ...order, practice: false })).some((r) => r.commit === commit), yes: order.yes ?? false, notes: [] };
    card.said = await askAll(STEPS.filter((s) => !s.built), facts, n);
    const wrong = () => card.said.flatMap((s) => s.problems.map((p) => `${s.step} · ${p}`));
    if (wrong().length) return refuse(...wrong());
    const names = await build(stage, home, work, order, change.file);
    n.classes = classChanges({ ...change.question, now: { ...change.question.now, names } });
    card.said.push(...await askAll(STEPS.filter((s) => s.built), facts, n));
    if (wrong().length) return refuse(...wrong());

    const live = questions(now), before = was ? await askBefore(live, m) : { was: '', wrong: [] };
    if (!before) return refuse('our network or the vendor is down: nothing ships now');
    if (before.was && before.was !== was?.version) return refuse(`the address answers ${before.was.slice(0, 8)}, and the vendor says ${was?.version.slice(0, 8)}`);
    const print = printOf(stage, change.config);
    if (!go) return { ...card, state: 'plan' };

    // The build and the questions took minutes. Somebody else may have shipped meanwhile.
    if (((await vendor.serving(worker))?.id ?? '') !== (was?.version ?? '')) return refuse('another release went live during the tests: start again from it');
    const copy = join(worker, place, `${stamp(m)}-${commit.slice(0, TAG)}`);
    cpSync(stage, join(m.copies, copy), { recursive: true, filter: (f) => basename(f) !== 'node_modules' });
    for (const one of (m.near ?? []).filter((x) => existsSync(join(work, 'stage', x)))) cpSync(join(work, 'stage', one), join(m.copies, copy, '.near', one), { recursive: true, filter: (f) => basename(f) !== 'node_modules' });
    const row: Row = { worker, place, at: new Date(m.now()).toISOString(), on: thisComputer(m), commit, was: was?.version ?? '', undo, stays, wrong: before.wrong, stores: storesOf(change.config), names, print, copy, state: 'shipping', version: '', why: order.fault ? [`repair: ${order.fault}`, ...n.notes] : [] };
    const close = log.open(row), told = join(work, 'told.json');
    // After a return of ours, the last act was made through the vendor's interface, and « --strict » stops at each of those.
    const sent = await run([...m.tool, 'deploy', '--config', join(stage, 'ship.json'), ...block(change.file, place), ...(was?.left ? [] : ['--strict']), '--tag', commit.slice(0, TAG), '--message', `commit ${commit}`], stage, await deploying(home, { WRANGLER_OUTPUT_FILE_PATH: told }));
    const version = existsSync(told) ? readFileSync(told, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Fields).find((l) => l.type === 'deploy')?.version_id : undefined;
    if (!sent.ok || typeof version !== 'string') {
      // A deploy can fail after it has landed. The vendor says which.
      const last = await settle(log.rows(worker, place).at(-1)!, now, home);
      Object.assign(card, { state: last.state, version: last.version, why: ['the deploy failed', ...lastLines(hidden(sent.out)), ...last.why] });
      if (last.state !== 'nothing') m.call(`${worker}: the deploy failed and something is live. The check says « ${last.state} »`);
    } else {
      const { here } = await linesAt(commit), marked = markUsed(here, n.classes.changes, place, worker, version);
      if (marked.some((l, i) => l !== here[i])) writeFileSync(join(m.project, 'classes.json'), `${JSON.stringify(marked, null, 2)}\n`);
      const seen = await liveCheck(live, version, before, m), leaks = practice || seen.state === 'bad' ? [] : await servedLeaks(now);
      close({ state: seen.state, version, why: [...row.why, ...seen.why, ...leaks] });
      Object.assign(card, { state: seen.state, version, why: [...seen.why, ...leaks] });
      if (leaks.length || (!practice && seen.state === 'unsure')) m.call(`${worker}: ${[...leaks, ...seen.why].join('. ')}`);
    }
    if (card.state !== 'bad' || practice) return card;

    if (undo === 'C' || undo === 'D') { m.call(`${worker} is wrong live, and its class is ${undo}: nothing goes back by itself`); return card; }
    const returned = await goBack(roadOf(now, home), { live: card.version, why: card.why.join('. ') || 'the live check failed', yes: order.yes ?? false, go: true });
    if (returned.state !== 'back') m.call(`${worker} is wrong live, and the way back says « ${returned.state} »: ${[...returned.why, ...returned.next].join('. ')}`);
    return { ...card, returned };
  }));

  /** What a stranger receives is read once more. It is live already, so a person decides. */
  async function servedLeaks(n: Now): Promise<string[]> {
    const fact = facts.served;
    if (typeof fact !== 'function') return fact ? [] : ['nobody read the live files again: say the fact « served »'];
    try {
      const { site, files: all, names } = await fact(n), out: string[] = [];
      for (const file of all) {
        const r = await m.fetch(new URL(file, site).href, { signal: AbortSignal.timeout(30_000) });
        if (r.status !== 200) out.push(`${file}: the live address answered ${r.status}`);
        else out.push(...readServed(file, new Uint8Array(await r.arrayBuffer()), names).map(sayHit));
      }
      return out;
    } catch (e) { return [`the live files were not read again: ${e instanceof Error ? e.message : String(e)}`]; }
  }

  /** Reads one place, with nothing built: for a note and a drill. */
  const look = async <T>(order: Order, work: (n: Now, home: string, change: Awaited<ReturnType<typeof measure>>) => Promise<T>): Promise<T> => inside(async (folder, home) => {
    const commit = (await git('rev-parse', order.commit ?? 'HEAD')).trim(), c = await measure(order, commit, join(folder, 'stage'), folder);
    return work({ worker: c.worker, client: order.client ?? '', practice: order.practice ?? false, fault: '', commit, was: c.was, undo: c.undo, stays: c.stays, stage: '', config: c.config, before: c.before, changed: c.changed }, home, c);
  });
  const back = (order: Order & { to?: string; why: string; drill?: boolean }): Promise<Return> => alone(m, 'release', () => inside(async (folder, home) => {
    const settings = await settingsAt('', order, join(folder, 'stage'));
    if (!settings) throw new Error('this folder has no wrangler file');
    const { now: config } = settings, worker = String(config.name), rows = log.rows(worker, placeOf(order)), was = rows.filter((r) => r.version).at(-1) ?? null;
    const n: Now = { worker, client: order.client ?? '', practice: order.practice ?? false, fault: '', commit: was?.commit ?? '', was, undo: 'A', stays: '', stage: '', config, before: config, changed: {} };
    const stop = (...why: string[]): Return => ({ state: 'none', to: null, why, stays: [], next: ['Read the log, then run it again.'] });
    const cut = rows.find((r) => r.state === 'shipping');
    if (cut && !order.go) return stop('the last act was cut: the next « go » closes its row first');
    if (cut) await settle(cut, n, home);
    const live = await vendor.serving(worker);
    if (!live) return stop('the vendor does not know this Worker');
    return goBack(roadOf(n, home), { live: live.id, why: order.why, ...(order.to ? { to: order.to } : {}), yes: order.yes ?? false, drill: order.drill ?? false, go: order.go ?? false });
  }));

  /** The drill of practice-place, with the gate's own ship and back. Its proof stays in the log, and the live release asks for it. */
  const practice = (order: Order): Promise<Proof> => look({ ...order, practice: false }, async (n, _, { config }) => {
    const own = facts.practice;
    if (!own || 'none' in own) throw new Error('this Worker has no practice place: say the fact « practice »');
    const { write, read } = own, place = { ...order, practice: true, go: true }, delay = (config as Settings).durable_objects?.code_update_strategy?.max_delay;
    return alone(m, `drill-${n.worker}`, async () => {
      const proof = await drill({
        write, read, wait: m.wait, now: m.now,
        ship: async (commit) => { const c = await ship({ ...place, commit }); if (c.state !== 'live' && c.state !== 'older') throw new Error(c.why.join('. ') || c.state); return c.version; },
        back: async (to) => { const r = await back({ ...place, to, why: 'drill', drill: true }); if (r.state !== 'back') throw new Error([r.state, ...r.why].join('. ')); },
      }, { worker: n.worker, commit: n.commit, live: played(n.was), undo: n.undo, ...(delay ? { delay } : {}) });
      log.proved(proof);
      return proof;
    });
  });

  /** A row for what went live by another road: a secret set by hand, a Worker older than this log. It is asked the same questions. */
  const note = (order: Order & { why: string }): Promise<Row> => alone(m, 'release', () => look(order, async (n) => {
    const live = await vendor.serving(n.worker);
    if (!live) throw new Error('the vendor does not know this Worker');
    const same = !order.commit || n.commit === n.was?.commit ? n.was : null; // a new secret under the same code, or other code
    const row: Row = { worker: n.worker, place: placeOf(order), at: new Date(m.now()).toISOString(), on: thisComputer(m), commit: same?.commit ?? n.commit, was: n.was?.version ?? '', undo: same ? 'A' : n.undo, stays: same ? '' : n.stays, wrong: [], stores: storesOf(n.config), names: same?.names ?? [], print: same?.print ?? '', copy: same?.copy ?? '', state: 'shipping', version: '', why: [] };
    const seen = await liveCheck(questions(n), live.id, { was: row.was, wrong: [] }, m), end = { state: seen.state, version: live.id, why: [order.why, ...seen.why] };
    return order.go ? log.open(row)(end) : { ...row, ...end };
  }));

  return { ship, back, practice, note, rows: (worker: string, place = 'live') => log.rows(worker, place) };
}

// ── The words ────────────────────────────────────────────────────────────────────────────────────────────

const VALUED = ['--client', '--fault', '--to', '--commit'];
const HELP = `ship | practice | back | note "<why>" | log <worker>
  --client <name>   one block of the file      --fault "<what is broken live>"   a repair goes first
  --to <version>    a version that you name    --yes                             the person on air agreed
  --commit <id>     for « note »: the commit that is live
  go                does it. Without this word, the command says what it would do`;
/** Gives 0 when it did what was asked, or when the plan has nothing against it. */
export async function main(words: readonly string[], facts: Partial<Facts>, m: Machine): Promise<number> {
  const [verb = '', ...rest] = words, given: Record<string, string> = {}, loose: string[] = [], odd: string[] = [];
  let go = false, yes = false;
  for (let i = 0; i < rest.length; i++) {
    const word = rest[i]!;
    if (VALUED.includes(word)) { const value = rest[++i]; if (!value || value === 'go' || value.startsWith('--')) odd.push(`${word} needs its value`); else given[word] = value; }
    else if (word === 'go') go = true;
    else if (word === '--yes') yes = true;
    else if (word.startsWith('--') || loose.length || !['back', 'note', 'log'].includes(verb)) odd.push(`« ${word} » is not a word of « ${verb} »`);
    else loose.push(word);
  }
  // A word that is passed over is a wish that nobody heard: « ship practice go » would reach people.
  if (odd.length) { m.say(`refused · ${odd.join('. ')}`); m.say(HELP); return 1; }
  const { '--client': client, '--fault': fault, '--to': to, '--commit': commit } = given, why = loose[0] ?? '';
  const order: Order = { go, yes, ...(client ? { client } : {}), ...(fault ? { fault } : {}), ...(commit ? { commit } : {}) }, gate = gateOf(facts, m);
  const lines = (all: readonly string[], mark = '  ') => all.forEach((l) => m.say(`${mark}${l}`));
  const sayReturn = (r: Return) => { m.say(`way back · ${r.state}${r.to ? ` · to ${r.to.version} of ${r.to.at.slice(0, 16)}` : ''}`); lines(r.why); if (r.stays.length) { m.say('what stays:'); lines(r.stays); } lines(r.next, '→ '); };
  try {
    if (verb === 'ship') {
      const c = await gate.ship(order);
      m.say(`${c.state} · ${c.worker} · ${c.place} · commit ${c.commit.slice(0, TAG)} · class ${c.undo} · before ${c.was || 'nothing'}${c.version ? ` · now ${c.version}` : ''}`);
      for (const s of c.said) if (s.skipped) m.say(`  ${s.step} · not asked: ${s.skipped}`);
      lines(c.why);
      if (c.state === 'plan') m.say('Nothing was done. Say « go » to ship it.');
      if (c.returned) sayReturn(c.returned);
      return c.state === 'live' || c.state === 'older' || c.state === 'plan' ? 0 : 1;
    }
    if (verb === 'back') { const r = await gate.back({ ...order, ...(to ? { to } : {}), why: why || 'asked by a person' }); sayReturn(r); return r.state === 'back' || r.state === 'plan' ? 0 : 1; }
    if (verb === 'practice' && go) { const p = await gate.practice(order); m.say(`${p.state} · ${p.worker} · ${p.why}`); return p.state === 'failed' || p.state === 'unsure' ? 1 : 0; }
    if (verb === 'practice') { m.say('It would run the drill of this commit in the practice place. Say « go ».'); return 0; }
    if (verb === 'note' && why) { const r = await gate.note({ ...order, why }); m.say(`${r.state} · ${r.version}${go ? '' : ' · nothing was written: say « go »'}`); lines(r.why); return r.state === 'bad' || r.state === 'unsure' ? 1 : 0; }
    if (verb === 'log' && why) { for (const r of gate.rows(why, client)) m.say(`${r.at.slice(0, 16)} · ${r.state} · ${r.version || '-'} · ${r.commit.slice(0, TAG)} · class ${r.undo}${r.left ? ` · left ${r.left}` : ''}`); return 0; }
    m.say(HELP);
    return 1;
  } catch (e) { m.say(`refused · ${e instanceof Error ? e.message : String(e)}`); return 1; }
}
