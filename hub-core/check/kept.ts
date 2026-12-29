// follows: need, proof, simple
// Reads stores.txt, the register of what a Worker keeps, and compares it with the settings and with the erase. One line for each store:
//   where | kind | what it is | who reads it | how long | what an erase does with it
// where: « Class.table », « Class.entry:<id> », « bucket/<client>/folder/ », or the binding of a KV or a D1 that is leaving. A name between < > changes.
// how long: « 10 minutes », « 30 days », « until an erase », « until 2027-03-01 », « no end ».
// an erase: « self », the name of a place that the erase visits, or « stays: » and the reason.

import { quoted, tablesIn } from '#hub-core/object/tables';

const KINDS = ['record', 'row', 'view', 'state', 'copy', 'raw', 'trail', 'mark'];
/** What came from outside, and who read a client's data: no date ends them, and no code deletes them. */
const FOREVER = ['raw', 'trail'];
interface Line { at: string; where: string; kind: string; what: string; readers: string; long: string; end: string }

type Fields = Record<string, unknown>;
/** One rule of a bucket, as in the file that the deploy tool sends with « r2 bucket lifecycle set ». */
export interface EndRule { id?: string; enabled?: boolean; conditions?: { prefix?: string }; deleteObjectsTransition?: { condition: { type: string; maxAge?: number } } }
export interface Kept {
  /** The text of stores.txt. */
  register: string;
  /** The settings of the Worker, as the deploy tool reads them. */
  config: object;
  /** Each class that erases, with the names of its places and what its receipt says that it leaves. */
  erases: Readonly<Record<string, { places: readonly string[]; stays: readonly string[] }>>;
  /** What the alarm ends by its date, by the same names as in the register. */
  ends: readonly string[];
  /** The rules of each bucket that has some, by the bucket's name. */
  lifecycles?: Readonly<Record<string, { rules: readonly EndRule[] }>>;
  /** 2026-12-24. */
  today: string;
}

const linesOf = (register: string): Line[] => register.split('\n').flatMap((text, i) => {
  if (!text.trim() || text.startsWith('#')) return [];
  const [where = '', kind = '', what = '', readers = '', long = '', end = '', ...more] = text.split('|').map((part) => part.trim());
  return [{ at: `stores.txt:${i + 1}`, where, kind, what, readers, long, end: more.length ? '' : end }];
});
/** « 1 day » and « 90 days », in seconds. */
const secondsOf = (long: string): number => parseInt(long, 10) * (/day/.test(long) ? 86_400 : /hour/.test(long) ? 3600 : 60);
const list = (value: unknown): Fields[] => (Array.isArray(value) ? value : []);
/** Every store that the settings open. A class of another Worker has its line over there. */
function storesOf(config: Fields): string[] {
  const names = (key: string, field: string): unknown[] => list(config[key]).map((one) => one[field]);
  const classes = list((config.durable_objects as Fields | undefined)?.bindings).filter((b) => !b.script_name).map((b) => b.class_name);
  const lives = (e: Fields): boolean => e.type === 'durable-object' && (e.state ?? 'created') === 'created';
  const own = Object.entries((config.exports ?? {}) as Record<string, Fields>).filter(([, e]) => lives(e)).map(([name]) => name);
  const others = [names('r2_buckets', 'bucket_name'), names('kv_namespaces', 'binding'), names('d1_databases', 'binding'), names('hyperdrive', 'binding'), names('vectorize', 'index_name')].flat();
  return [...new Set([...classes, ...own, ...others].map(String))];
}
const inStore = (where: string, store: string): boolean => where === store || where.startsWith(`${store}.`) || where.startsWith(`${store}/`);

/** Every reason to refuse the release, one sentence each. */
export function keptProblems({ register, config, erases, ends, lifecycles = {}, today }: Kept): string[] {
  const lines = linesOf(register), stores = storesOf(config as Fields), out: string[] = [], places = new Set(Object.values(erases).flatMap((e) => e.places));
  const told = new Set(Object.values(erases).flatMap((e) => e.stays)), used = new Set(lines.map((l) => l.end));
  for (const store of stores) if (!lines.some((l) => inStore(l.where, store))) out.push(`stores.txt has no line for « ${store} »`);

  for (const { at, where, kind, what, readers, long, end } of lines) {
    const no = (why: string) => out.push(`${at} « ${where} »: ${why}`), stays = /^stays: \S.{5,}/.test(end);
    const dated = /^until (\d{4}-\d\d-\d\d)$/.exec(long)?.[1], lasts = /^\d+ (minute|hour|day)s?$/.test(long);
    if (![where, kind, what, readers, long, end].every(Boolean)) { no('six parts, with « | » between them'); continue; }
    if (!stores.some((store) => inStore(where, store))) no('the settings open no such store');
    if (!KINDS.includes(kind)) no(`its kind is one of ${KINDS.join(', ')}`);
    if (!dated && !lasts && !['until an erase', 'no end'].includes(long)) no(`« ${long} » is not a time that the check knows`);
    if (dated && dated < today) no('its last day has passed. Ask the owner for a yes, then remove it');
    if (/^(nobody|no one|none|[-?])/i.test(readers) && !dated && !FOREVER.includes(kind)) no('nobody reads it. Stop writing it, and give the day when it leaves');
    if (FOREVER.includes(kind) && (long !== 'no end' || !stays)) no(`« ${kind} » has no end, and an erase leaves it. Only the owner's yes removes it`);
    if (FOREVER.includes(kind) && /^[^/]+\/</.test(where)) no(`the erase of a client takes its whole folder. Put « ${kind} » in a folder of its own, before the client's number`);
    if (long === 'no end' && ![...FOREVER, 'copy', 'mark'].includes(kind)) no(`« ${kind} » needs an end`);
    if (long === 'until an erase' && stays) no('it leaves with an erase. Name the place that the erase visits');
    if (!stays && !(end === 'self' ? Object.keys(erases).some((c) => inStore(where, c)) : places.has(end))) no(`no erase of the code visits « ${end} »`);
    if (stays && kind !== 'mark' && !told.has(where)) no('it stays after an erase, and no receipt says so');
    if (lasts && kind !== 'copy' && !ends.includes(where)) no('no alarm ends it. Give its name to endRows and to « ends »');
    if (lasts && kind === 'copy' && !Object.entries(lifecycles).some(([bucket, { rules }]) => rules.some((r) => removes(r) && touches(bucket, r, where)))) no('no rule of its bucket ends it');
  }
  for (const place of places) if (!used.has(place)) out.push(`the erase visits « ${place} », and no line of stores.txt names it`);
  for (const name of [...ends, ...told]) if (!lines.some((l) => l.where === name)) out.push(`the code names « ${name} », and stores.txt does not have it`);

  // A rule of a bucket sees a folder and an age. It knows nothing of what is owed, of a proof or of an owner, so it serves copies alone.
  for (const [bucket, { rules }] of Object.entries(lifecycles)) for (const rule of rules.filter(removes)) {
    const under = lines.filter((l) => touches(bucket, rule, l.where)), name = `the rule « ${rule.id ?? rule.conditions?.prefix ?? 'without a name'} » of ${bucket}`;
    if (!under.length) out.push(`${name} removes files that no line describes`);
    for (const l of under) {
      if (l.kind !== 'copy') out.push(`${name} removes « ${l.where} », which is « ${l.kind} ». A rule serves copies only, in a bucket of their own`);
      else if (secondsOf(l.long) !== rule.deleteObjectsTransition!.condition.maxAge) out.push(`${name} and stores.txt do not give « ${l.where} » the same days`);
    }
  }
  return out;
}
const removes = (rule: EndRule): boolean => rule.enabled !== false && rule.deleteObjectsTransition !== undefined;
function touches(bucket: string, rule: EndRule, where: string): boolean {
  const folder = `${bucket}/${rule.conditions?.prefix ?? ''}`, fixed = where.split('<')[0]!;
  return inStore(where, bucket) && (fixed.startsWith(folder) || folder.startsWith(fixed));
}

// ── The drill: a test client is erased, then every store is read whole. For a test only ──

/** What is inside, by the names of the register. */
export type Inside = Record<string, string>;
const textOf = (value: unknown): string => JSON.stringify(value, (_, v: unknown) =>
  v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? new TextDecoder().decode(v) : v instanceof Map || v instanceof Set ? [...v] : typeof v === 'bigint' ? String(v) : v) ?? '';
/** The library's own entries: they say where an object stands. */
const OWN = /^(steps|due|loading|copied|opened)$|^eras(ed|ing):/;

export function insideObject(cls: string, storage: DurableObjectStorage): Inside {
  const out: Inside = {};
  for (const { name, kind, of } of tablesIn(storage.sql)) {
    if (kind === 'index') continue;
    // The inner tables of a search index count as the index.
    out[`${cls}.${of}`] = (out[`${cls}.${of}`] ?? '') + textOf(storage.sql.exec(`SELECT * FROM ${quoted(name)}`).toArray());
  }
  for (const [key, value] of storage.kv.list()) if (!OWN.test(key)) out[`${cls}.${key}`] = textOf(value);
  return out;
}

export async function insideBucket(name: string, bucket: R2Bucket): Promise<Inside> {
  const out: Inside = {};
  for (let cursor: string | undefined, more = true; more;) {
    const page: R2Objects = await bucket.list({ include: ['customMetadata'], ...(cursor && { cursor }) });
    for (const { key, customMetadata } of page.objects) out[`${name}/${key}`] = `${textOf(customMetadata)}${await (await bucket.get(key))?.text()}`;
    cursor = page.truncated ? page.cursor : undefined;
    more = page.truncated;
  }
  return out;
}

/**
 * What has no line in the register, and what still holds this number, or any other mark of the person, where the register does not say « stays ».
 * With `before`, read before the erase, it also names what has left although the register says « stays ».
 */
export function drill(register: string, who: string, inside: Inside, before: Inside = {}): string[] {
  const plain = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lines = linesOf(register).map((l) => ({ ...l, is: new RegExp(`^${l.where.split(/<[^>]*>/).map(plain).join('[^/]+')}${l.where.endsWith('/') ? '' : '$'}`) }));
  const lineOf = (name: string) => lines.find((l) => l.is.test(name));
  const lost = Object.entries(before).filter(([name, text]) => lineOf(name)?.end.startsWith('stays:') && (inside[name]?.length ?? -1) < text.length);
  return [...lost.map(([name]) => `« ${name} » has lost something, and stores.txt says that it stays`), ...Object.entries(inside).flatMap(([name, text]) => {
    const line = lineOf(name);
    if (!line) return [`« ${name} » is kept, and stores.txt has no line for it`];
    return !line.end.startsWith('stays:') && `${name}\n${text}`.includes(who) ? [`« ${name} » still holds « ${who} »`] : [];
  })];
}
