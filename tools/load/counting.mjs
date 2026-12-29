// follows: proof, place
// Counts what a copy of the board asks of its objects, its buckets and its stores. people.mjs puts this file into the copy, on the practice place. No deploy holds it.
const SPACES = { PEOPLE: 'Person', CONFERENCES: 'Conference', ROOMS: 'Room', BOARDS: 'Board', DIRECTORIES: 'Directory', INDEXES: 'Index', DESKS: 'Desk', ACCESSES: 'Access', WATCHES: 'Watch',
  PRINTS: 'PrintIndex', TRIES: 'Tries' }, BUCKETS = ['FILES', 'COPIES'];
/** The object `board` and its lobbies are of one class, and carry very different loads. */
const classOf = (name, id) => (name === 'Board' && String(id).startsWith('lobby-') ? 'Lobby' : name);

let doors = {}, calls = {}, rang = {}, cursors = [], entries = {};
const add = (list, key, many = 1) => { list[key] = (list[key] ?? 0) + many; };

const counted = (it, to, by) => new Proxy({}, { get: (_, method) => (method === 'then' || method === 'id' || method === 'name' ? it[method] : (...given) => {
  add(calls, `${by} > ${to}.${String(method)}`);
  return it[method](...given);
}) });
const space = (it, name, by) => new Proxy({}, { get: (_, how) => (...given) => (how === 'getByName' ? counted(it.getByName(...given), classOf(SPACES[name], given[0]), by) : it[how](...given)) });
/** What a door or an object receives as its settings. Each call that it makes to an object or to a bucket is written down first. */
export const counting = (env, by) => new Proxy(env, { get: (on, name) =>
  (Object.hasOwn(SPACES, name) ? space(on[name], name, by) : BUCKETS.includes(name) ? counted(on[name], name, by) : on[name]) });

/** The door of a request, with the person who knocks: `p_… GET /api/conferences/:id/posts`. */
export function doorOf(request) {
  const who = /__Host-session=s1\.([\w-]+)\./.exec(request.headers.get('cookie') ?? '')?.[1] ?? 'nobody';
  const path = new URL(request.url).pathname.split('/').map((p) => (/^(?:[a-z]-.{3,}|\d+|[\da-f-]{16,})$/i.test(p) ? ':id' : p)).join('/'), door = `${who} ${request.method} ${path}`;
  add(doors, door);
  return door;
}

/** Whose store this is. The rows of its statements are read when somebody asks for the counts: a cursor knows them at its end. */
const owners = new WeakMap();
let watched = false;
export function watch({ storage, id }, className) {
  const { sql, kv } = storage, name = classOf(className, id.name);
  for (const it of [storage, sql, kv]) owners.set(it, name);
  if (watched) return name;
  watched = true;
  const tables = Object.getPrototypeOf(sql), { exec } = tables, both = Object.getPrototypeOf(kv), whole = Object.getPrototypeOf(storage), { setAlarm } = whole;
  tables.exec = function counted(...given) { const cursor = exec.apply(this, given); cursors.push([owners.get(this) ?? 'unknown', cursor]); return cursor; };
  for (const method of ['get', 'put', 'delete', 'list']) {
    const real = both[method];
    both[method] = function counted(...given) { add(entries, `${owners.get(this) ?? 'unknown'} ${method === 'get' || method === 'list' ? 'read' : 'written'}`); return real.apply(this, given); };
  }
  whole.setAlarm = function counted(...given) { add(entries, `${owners.get(this) ?? 'unknown'} written`); return setAlarm.apply(this, given); };
  return name;
}
export const ring = ({ id }, className) => { add(rang, classOf(className, id.name)); };

/** Everything since the last time, and the counts start again. */
export function take() {
  const rows = {};
  const row = (name) => (rows[name] ??= { read: 0, written: 0 });
  for (const [name, cursor] of cursors) { row(name).read += cursor.rowsRead; row(name).written += cursor.rowsWritten; }
  for (const [key, many] of Object.entries(entries)) { const [name, how] = key.split(' '); row(name)[how] += many; }
  const all = { doors, calls, rang, rows };
  doors = {}; calls = {}; rang = {}; cursors = []; entries = {};
  return all;
}

/** The changes that put the count into the copy: each text is found once in its file. */
const ENTRY = 'workers/bbs/src/index.ts', BASE = 'hub-core/object/base.ts', COUNT = 'hub-core/door/count.ts', FROM = "'../../tools/load/counting.mjs'";
const adds = (file, from, more) => ({ file, from, to: `${from}\n${more}` });
export const EDITS = [
  { file: ENTRY, from: 'type Env = Cloudflare.Env;', to: "import { counting, doorOf } from '../../../tools/load/counting.mjs';\ntype Env = Cloudflare.Env;" },
  // The entry is wrapped whole, so that a change inside it changes nothing here.
  { file: ENTRY, from: 'export default {', to: 'const entry = {' },
  adds(ENTRY, '} satisfies ExportedHandler<Env>;', 'export default { fetch: (request, env, ctx) => entry.fetch(request, counting(env, doorOf(request)), ctx) };'),
  adds(BASE, "import { DurableObject } from 'cloudflare:workers';", `import { counting, ring, take, watch } from ${FROM};`),
  { file: BASE, from: '    super(ctx, env);', to: '    super(ctx, counting(env, watch(ctx, new.target.name)));' },
  adds(BASE, '  override async alarm(info?: AlarmInvocationInfo): Promise<void> {', '    ring(this.ctx, this.constructor.name);'),
  adds(BASE, '  static readonly ALREADY: Already | undefined = undefined;', '  loadCounts() { return take(); }'),
  adds(COUNT, "import { DurableObject, waitUntil } from 'cloudflare:workers';", `import { ring, watch } from ${FROM};`),
  adds(COUNT, '  #armed = false;', "  constructor(ctx, env) { super(ctx, env); watch(ctx, 'Tries'); }"),
  adds(COUNT, '  override async alarm(): Promise<void> {', "    ring(this.ctx, 'Tries');"),
];
