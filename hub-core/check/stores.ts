// follows: home, proof, simple
// Finds a store with two hands and a binding that nothing uses. It holds text only: the project's own program reads the files.
import { bare } from '#hub-core/check/card';

/** One Worker in one place, live or practice: its settings, as the deploy tool's own reader gives them, and all the code that ships, the library included. */
export interface Deployed { config: object; code: string }
/**
 * One line of holders.json, under the store's name, « bucket:records ». Every other Worker asks the holder by a door, apart from those named here with a reason:
 * `reads` is lasting, and its code opens a bucket by readOnly() alone. `leaving` shared the store before this rule, and stops at its next change.
 */
export interface Holder { holder: string; reads?: Record<string, string>; leaving?: Record<string, string> }
export type Holders = Record<string, Holder>;

type Fields = Record<string, unknown>;
/** The settings that open a store: its kind, and the field that says which one it is. */
const STORES: Record<string, readonly [kind: string, field: string]> = {
  r2_buckets: ['bucket', 'bucket_name'], kv_namespaces: ['kv', 'id'], d1_databases: ['d1', 'database_id'], hyperdrive: ['database', 'id'],
  vectorize: ['index', 'index_name'], secrets_store_secrets: ['key', 'secret_name'], 'durable_objects.bindings': ['object', 'class_name'],
};
/** The settings that open no store, or one that many may write to: a queue has many writers and one reader. */
const PLAIN = new Set(['vars', 'secrets', 'services', 'queues.producers', 'send_email', 'ratelimits', 'ai', 'browser', 'images', 'version_metadata', 'assets',
  'analytics_engine_datasets', 'pipelines', 'media', 'logfwdr.bindings', 'workflows', 'worker_loaders', 'dispatch_namespaces', 'mtls_certificates']);
/** Here the name in the code is called « name ». Everywhere else it is called « binding ». */
const NAMED = ['durable_objects.bindings', 'send_email', 'ratelimits', 'unsafe.bindings', 'logfwdr.bindings'];

const isFields = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x);
interface Bound { path: string; name: string; entry: Fields }

/** Every binding of the settings, at any depth, of a kind that we know or not. */
function boundIn(value: unknown, path = ''): Bound[] {
  if (Array.isArray(value)) return value.flatMap((v) => boundIn(v, path));
  if (!isFields(value)) return [];
  const name = value[NAMED.includes(path) ? 'name' : 'binding'];
  if (path && typeof name === 'string') return [{ path, name, entry: value }];
  return Object.entries(value).flatMap(([key, v]): Bound[] => {
    if (path) return boundIn(v, `${path}.${key}`);
    if (key === 'vars') return Object.keys(isFields(v) ? v : {}).map((n) => ({ path: key, name: n, entry: {} }));
    if (key === 'secrets') return (isFields(v) && Array.isArray(v.required) ? v.required : []).map((n) => ({ path: key, name: String(n), entry: {} }));
    return ['env', 'previews', 'define'].includes(key) ? [] : boundIn(v, key);
  });
}

/**
 * Does the code reach for this name? By « .NAME », in a text, or taken out by braces: « const { NAME } = env », « fetch(request, { NAME }) { ».
 * A field of a type, « OLD: Queue », and a comment are not a use.
 */
function uses(name: string, code: string): boolean {
  const n = `${name.replace(/\$/g, '\\$&')}(?![\\w$])`, some = '(?:[^{}]|\\{[^{}]*\\})*';
  const taken = `\\{${some}(?<![\\w$])${n}${some}\\}\\s*(?:=(?!>)|:\\s*[\\w.]*Env\\b|[^(){}]*\\)\\s*(?::[^={;]*)?(?:=>|\\{))`;
  return new RegExp(`\\.${n}|(?<!\\bEnv\\[\\s*)['"\`]${n}['"\`]|${taken}`).test(code);
}
/** All the bindings at once, or one by a name that nobody can read here: « env[name] », « Object.values(env) ». What is read as `unknown`, as release/version does, opens nothing. */
const ANY_OF_THEM = /(?<!:\s*unknown\s*=\s*)\benv\s*(?:\?\.\s*)?\[(?!\s*['"`][^'"`$]*['"`]\s*\])|\bObject\.(?:values|entries)\(\s*(?:this\.)?env\s*\)/;
/** A Preview has bindings of its own, and it is one more hand on what they open. */
const withPreviews = ({ config, code }: Deployed): Deployed[] => {
  const { name, previews } = config as Fields;
  return [{ config, code }, ...(isFields(previews) ? [{ config: { ...previews, name: `${String(name)}-preview` }, code }] : [])];
};
const said = (why: unknown): boolean => typeof why === 'string' && why.trim().length > 9;

/** Every reason to refuse, one sentence each. Give it every Worker of the account in one call, each place of each one. */
export function storeProblems(workers: readonly Deployed[], holders: Holders): string[] {
  const out: string[] = [], stores = new Map<string, { holder: string | undefined; hands: Map<string, string[]> }>(), codes = new Map<string, string>();
  for (const { config, code } of workers.flatMap(withPreviews)) {
    const worker = String((config as Fields).name), plain = bare(code);
    codes.set(worker, plain);
    for (const { path, name, entry } of boundIn(config)) {
      if (path !== 'version_metadata' && !uses(name, plain)) out.push(`${worker}: ${name} is bound, and the code never uses it. Take it out`);
      const store = STORES[path];
      if (!store) {
        if (!PLAIN.has(path)) out.push(`${worker}: « ${path} » is new to this check. Say in the library's check/stores.ts whether it opens a store`);
        continue;
      }
      const [kind, field] = store, owner = kind === 'object' ? String(entry.script_name ?? worker) : undefined;
      if (typeof entry[field] !== 'string') { out.push(`${worker}: ${name} does not say its ${field}`); continue; }
      const id = `${kind}:${owner ? `${owner}/` : ''}${entry[field]}`, seen = stores.get(id) ?? { holder: owner ?? holders[id]?.holder, hands: new Map<string, string[]>() };
      seen.hands.set(worker, [...(seen.hands.get(worker) ?? []), name]);
      stores.set(id, seen);
    }
  }

  for (const [id, { holder, hands }] of stores) {
    if (!holder && hands.size > 1) out.push(`${id}: ${[...hands.keys()].sort().join(' and ')} hold it. Write its one holder in holders.json, and the others ask that Worker by a door`);
    for (const [worker, names] of holder ? hands : []) {
      if (worker === holder) continue;
      const { reads = {}, leaving = {} } = holders[id] ?? {};
      if (Object.hasOwn(leaving, worker)) continue;
      if (!Object.hasOwn(reads, worker)) { out.push(`${id}: ${worker} binds it, and ${holder} holds it. Ask ${holder} by a door`); continue; }
      const past = (name: string) => uses(name, codes.get(worker)!.replace(new RegExp(`\\breadOnly\\(\\s*[\\w.]*\\.${name}\\s*\\)`, 'g'), ''));
      if (!id.startsWith('bucket:')) continue;
      if (ANY_OF_THEM.test(codes.get(worker)!)) out.push(`${id}: ${worker} may only read it, and its code opens a binding by a name that this check cannot read. Write each one, readOnly(env.${names[0]})`);
      if (names.some(past)) out.push(`${id}: ${worker} may only read it. Write readOnly(env.${names[0]}), and nothing else with this binding`);
    }
  }

  // The list only gets shorter: a line that nobody needs any more would let the binding come back in silence.
  for (const [id, { holder, reads, leaving }] of Object.entries(holders)) {
    const hands = stores.get(id)?.hands;
    if (!hands || (!id.startsWith('object:') && !hands.has(holder))) out.push(`${id}: holders.json says that ${holder} holds it, and ${holder} does not bind it`);
    for (const [worker, why] of Object.entries({ ...reads, ...leaving })) {
      if (!hands?.has(worker)) out.push(`${id}: ${worker} no longer binds it. Take its name out of holders.json`);
      else if (!said(why)) out.push(`${id}: say why ${worker} binds it`);
    }
  }
  return out;
}
