// follows: undo, record, apart
import { DurableObject } from 'cloudflare:workers';
import { refuse, type Refusal } from '#hub-core/door/refusal';
import { failed, log } from '#hub-core/log';
import { BaseObject, type Job } from '#hub-core/object/base';
import { accountOf } from '#hub-core/object/name';
import { quoted, tablesIn } from '#hub-core/object/tables';
import { waitAfter } from '#hub-core/object/wait';

interface Table { name: string; columns: string[]; rows: number }
/** The last file of a copy. It is written when every page has been read back, so a copy without it never counted. */
export interface CopyList {
  v: 1; class: string; name: string; at: string; steps: string[]; tables: Table[]; entries: number;
  /** What the class leaves out on purpose, counted. A name that finds nothing says 0: it may be badly written. */
  leftOut: Record<string, number>; page: number; pages: { sha256: string; size: number }[];
}
/** What an operator says before the object opens again. */
export interface Opening {
  /** What `copyState` shows as owed and that has already left. It is taken off the list. */
  sent: { kind: string; target: string }[];
  /** The people erased since the copy or the moment. */
  erased: string[];
  /** The highest number that anybody outside has seen, or null when the object gives none. */
  highest: number | null;
  /** The newer files that the operator has read, and leaves as they are. */
  read?: readonly string[];
}
/** `loading`: pages come in. `loaded`: every page is there and equal. `leaving`: about to go back to a moment. `returned`: it went back. */
interface Way { state: 'loading' | 'loaded' | 'leaving' | 'returned'; path: string; at: string; upTo?: string | undefined; page?: number; of: number; tries?: number; next?: number; why?: string; triggers?: string[]; undo?: string | undefined }
export interface CopyState {
  state: 'open' | Way['state']; path: string | null; page: number; of: number; why: string | null;
  /** When this way back began, and the mark that undoes a return. */
  since: string | null; undo: string | null;
  copied: { path: string; at: string; rows: number } | null;
  /** The oldest thousand of the `owing` things that would leave. */
  owed: { kind: string; target: string; ref: string; since: number }[]; owing: number; jobs: string[];
  /** The files that say more than this object, and that the last `reopen` could not bring back. */
  newer: string[];
}

const DAY = 86_400_000, HELD = 20_000, RING = 600_000, DRILL_TRIES = 4;
/** Pages on their way to the bucket at the same time. The platform opens six connections at once for one call. */
const AT_ONCE = 6;
/** The bucket drops a copy after 30 days, so an object that sleeps makes its copy again in the middle of that time. */
const RENEWED = 14 * DAY;
/** The entries that say where this object itself stands. A copy never holds them. */
const OWN = new Set(['steps', 'loading', 'copied', 'opened']);
const iso = (): string => new Date().toISOString();
const hex = (bytes: ArrayBuffer): string => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
const printOf = async (text: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const pagePath = (path: string, page: number): string => `${path}/${String(page).padStart(5, '0')}.json`;

// ── Values. JSON loses bytes, dates, maps and « undefined », so these are written with their kind. What has no kind here stops the copy. ──
const VIEWS = { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array, DataView };
function pack(value: unknown): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0) ? value : { $: 'number', v: Object.is(value, -0) ? '-0' : String(value) };
  if (typeof value === 'bigint') return { $: 'bigint', v: String(value) };
  if (value === undefined) return { $: 'undefined' };
  if (Array.isArray(value)) return Array.from(value, pack);
  if (value instanceof Date) return { $: 'Date', v: pack(value.getTime()) };
  if (value instanceof Map) return { $: 'Map', v: Array.from(value, ([k, v]) => [pack(k), pack(v)]) };
  if (value instanceof Set) return { $: 'Set', v: Array.from(value, pack) };
  if (value instanceof ArrayBuffer) return { $: 'ArrayBuffer', v: base64(new Uint8Array(value)) };
  if (ArrayBuffer.isView(value) && value.constructor.name in VIEWS) return { $: value.constructor.name, v: base64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) };
  const above: unknown = typeof value === 'object' ? Object.getPrototypeOf(value) : undefined;
  if (above !== Object.prototype && above !== null) throw new TypeError('a value of this kind cannot be copied');
  const fields = Object.entries(value).map(([k, v]) => [k, pack(v)] as const);
  return Object.hasOwn(value, '$') ? { $: 'object', v: fields } : Object.fromEntries(fields);
}
function unpack(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unpack);
  if (typeof value !== 'object' || value === null) return value;
  if (!Object.hasOwn(value, '$')) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, unpack(v)]));
  const { $: kind, v } = value as { $: string; v: unknown }, inside = unpack(v);
  switch (kind) {
    case 'undefined': return undefined;
    case 'number': return Number(v);
    case 'bigint': return BigInt(v as string);
    case 'Date': return new Date(inside as number);
    case 'Map': return new Map(inside as [unknown, unknown][]);
    case 'Set': return new Set(inside as unknown[]);
    case 'object': return Object.fromEntries(inside as [string, unknown][]);
  }
  const bytes = Uint8Array.from(atob(v as string), (c) => c.charCodeAt(0)).buffer;
  if (kind === 'ArrayBuffer') return bytes;
  if (!Object.hasOwn(VIEWS, kind)) throw new TypeError('the copy holds a kind of value that this code does not know');
  return Reflect.construct(VIEWS[kind as keyof typeof VIEWS], [bytes]);
}
function base64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

// ── Reading and writing an object's storage ──
/** Where SQLite keeps the last number of each AUTOINCREMENT. Without it, the number of a row that was removed is given again. */
const NUMBERS = 'sqlite_sequence';
/** The object's tables, those numbers last. The inner tables of a search index belong to the index, whose `rows` is -1. */
function tablesOf(sql: SqlStorage): Table[] {
  const numbers = sql.exec('SELECT 1 FROM sqlite_master WHERE name = ?', NUMBERS).toArray().map(() => ({ name: NUMBERS, kind: 'table', rowid: false }));
  return [...tablesIn(sql).filter((t) => t.kind !== 'inner'), ...numbers].map(({ name, kind, rowid }) => {
    const columns = sql.exec<{ name: string }>('SELECT name FROM pragma_table_info(?)', name).toArray().map((c) => c.name);
    // Another row or an index can point to the hidden number of a row, so it comes back too.
    if (rowid && kind === 'table' && !columns.some((c) => c.toLowerCase() === 'rowid')) columns.unshift('rowid');
    return { name, columns, rows: kind === 'index' ? -1 : sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quoted(name)}`).one().n };
  });
}
/** JavaScript rounds a whole number above 2^53, and the comparison would round it the same way. */
const rounds = (sql: SqlStorage, { name, columns }: Table): boolean => sql.exec(`SELECT 1 FROM ${quoted(name)} WHERE ${columns.map(quoted)
  .map((c) => `typeof(${c}) = 'integer' AND (${c} > 9223372036854774784 OR CAST(CAST(${c} AS REAL) AS INTEGER) <> ${c})`).join(' OR ')} LIMIT 1`).toArray().length > 0;
/** « sessions » is a table or an entry, and « code:* » is every entry that begins so. */
const leaves = (out: readonly string[], name: string): string | undefined => out.find((o) => (o.endsWith('*') ? name.startsWith(o.slice(0, -1)) : o === name));

/** Every entry and every row as one line of text each, always in the same order, cut in pages. A page passes its size only when one row does. */
function* pagesOf(storage: DurableObjectStorage, tables: readonly Table[], out: readonly string[], size: number): Generator<string, void> {
  let page = '';
  for (const line of linesOf(storage, tables, out)) {
    const text = JSON.stringify(line);
    if (page && page.length + text.length >= size) { yield page; page = ''; }
    page += page ? `\n${text}` : text;
  }
  if (page) yield page;
}
function* linesOf(storage: DurableObjectStorage, tables: readonly Table[], out: readonly string[]): Generator<unknown[], void> {
  yield [-1, 'due', pack(storage.kv.get('due') ?? {})]; // the base writes this one by itself, so it is always there
  for (const [key, value] of storage.kv.list()) if (!OWN.has(key) && key !== 'due' && !leaves(out, key)) yield [-1, key, pack(value)];
  // « NOT INDEXED » reads the table itself, so the order is the same before and after.
  for (const [i, table] of tables.entries()) {
    let looked = false;
    for (const row of storage.sql.exec(`SELECT ${table.columns.map(quoted).join(', ')} FROM ${quoted(table.name)} NOT INDEXED`).raw()) {
      if (!looked && row.some((v) => Number.isInteger(v) && !Number.isSafeInteger(v))) {
        if (rounds(storage.sql, table)) throw new RangeError(`« ${table.name} » holds a whole number above 2^53, which cannot be copied: keep it as text`);
        looked = true;
      }
      yield [i, ...row.map(pack)];
    }
  }
}
function putLine(storage: DurableObjectStorage, tables: readonly Table[], text: string): void {
  const [i, ...values] = unpack(JSON.parse(text)) as [number, ...SqlStorageValue[]];
  if (i === -1) return storage.kv.put(values[0] as string, values[1]);
  const { name, columns } = tables[i]!;
  if (name === NUMBERS) storage.sql.exec(`DELETE FROM ${NUMBERS} WHERE name = ?`, values[0]); // the rows that came in have just written one
  storage.sql.exec(`INSERT INTO ${quoted(name)} (${columns.map(quoted).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, ...values);
}

/** A file of the copies is written once and never replaced. */
async function putNew(bucket: R2Bucket, key: string, text: string): Promise<void> {
  if (!await bucket.put(key, text, { onlyIf: { etagDoesNotMatch: '*' }, httpMetadata: { contentType: 'application/json' } })) throw new Error('a file of this name is already there');
}
async function pageText(bucket: R2Bucket, path: string, page: number, sha256: string): Promise<string> {
  const text = await (await bucket.get(pagePath(path, page)))?.text();
  if (text === undefined || await printOf(text) !== sha256) throw new Error(`page ${page} is missing or has changed`);
  return text;
}
async function listOf(bucket: R2Bucket, path: string): Promise<CopyList | null> {
  const list = await (await bucket.get(`${path}/list.json`))?.json<CopyList>();
  return list?.v === 1 ? list : null;
}
async function newest(bucket: R2Bucket, prefix: string, end = '.json'): Promise<string | null> {
  let last: string | null = null, cursor: string | undefined;
  do {
    const page: R2Objects = await bucket.list({ prefix, ...(cursor && { cursor }) });
    last = page.objects.findLast((o) => o.key.endsWith(end))?.key ?? last;
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return last;
}
const folderOf = (cls: string, name: string): string => `${accountOf(name)}/${cls}/${name}`;

/** The path of the newest copy of an object that counts, or null. */
export const newestCopy = async (bucket: R2Bucket, cls: string, name: string): Promise<string | null> =>
  (await newest(bucket, `copies/${folderOf(cls, name)}/`, '/list.json'))?.slice(0, -'/list.json'.length) ?? null;

/** When a copy of this class was last loaded back and found equal, or null. */
export const lastDrill = async (bucket: R2Bucket, cls: string): Promise<Date | null> => {
  const key = await newest(bucket, `drills/${cls}/`);
  return key ? new Date(key.slice(`drills/${cls}/`.length, -'.json'.length)) : null;
};

/** The classes of a Worker that nothing copies and that nobody explained. A test of the project expects none. */
export const uncopied = (worker: Record<string, unknown>, madeAgainFrom: Readonly<Record<string, string>> = {}): string[] =>
  Object.entries(worker).filter(([name, c]) => typeof c === 'function' && c.prototype instanceof DurableObject && !(c.prototype instanceof CopiedObject) && !madeAgainFrom[name]).map(([name]) => name);

/** Before the first page. What the steps and the constructor have already written leaves, and a trigger waits for the end, because what it wrote is in the copy. One that feeds a table left out stays. */
function makeRoom({ sql, kv }: DurableObjectStorage, tables: readonly Table[], out: readonly string[]): string[] {
  const triggers = sql.exec<{ name: string; sql: string }>("SELECT name, sql FROM sqlite_master WHERE type = 'trigger'").toArray().filter((t) => !out.some((o) => t.sql.includes(o)));
  for (const { name } of triggers) sql.exec(`DROP TRIGGER ${quoted(name)}`);
  for (const { name } of tables) sql.exec(`DELETE FROM ${quoted(name)}`);
  for (const key of Array.from(kv.list(), ([k]) => k)) if (!OWN.has(key)) kv.delete(key);
  return triggers.map((t) => t.sql);
}

type Operated = Pick<CopiedObject, 'loadCopy' | 'returnTo' | 'copyState'>;
/** Calls loadCopy or returnTo. The object starts again in the middle, which ends the call with an error, so its state gives the answer. */
export async function wayBack(object: () => { [K in keyof Operated]: (...given: Parameters<Operated[K]>) => Promise<Awaited<ReturnType<Operated[K]>>> }, call: (o: ReturnType<typeof object>) => Promise<Refusal>): Promise<CopyState | Refusal> {
  const { since } = await object().copyState();
  try { return await call(object()); } catch (e) {
    const now = await object().copyState();
    if (now.state === 'open' || now.since === since) throw e; // nothing began, and an older way back is no answer to this call
    return now;
  }
}

/** An object that copies itself at night when it has changed, and that a copy or a moment can bring back. */
export abstract class CopiedObject<Env = Cloudflare.Env> extends BaseObject<Env> {
  /** The tables and entries that no copy holds: sessions, codes, tokens, and an index that the rows can make again. */
  static readonly LEFT_OUT: readonly string[] = [];
  /** The former names of this class. Their copies load too. */
  static readonly WAS: readonly string[] = [];
  /** The hour of the copies, UTC. Each object has its own second in it. */
  static readonly NIGHT: number = 8;
  static readonly PAGE: number = 1_000_000;
  /** Above this many bytes the pages leave one by one, while the object holds its calls. */
  static readonly IN_MEMORY: number = 16 * 1024 * 1024;

  #looked = false;
  /** The files that the last `reopen` could not bring back. */
  #newer: readonly string[] = [];
  readonly #own = this.constructor as typeof CopiedObject;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // The base has just set the alarm for the jobs that the copy brought, which can be tomorrow. A load asks for its own time.
    const way = this.#way;
    if (way?.state === 'loading' || (way && this.#drill)) void ctx.blockConcurrencyWhile(() => ctx.storage.setAlarm(way.next ?? Date.now()));
  }

  /** The bucket of the copies. It is another one than the bucket of the records. */
  protected abstract copies(): R2Bucket;
  /** In the write that opens the object again: erase these people again, and give the next number above the highest one seen. */
  protected abstract opening(after: Opening): void;
  /**
   * What this object sealed after its copy says more than its rows. An object that seals files writes those rows again, and gives the paths that it could not bring back.
   * `reopen` asks this first. It opens nothing while one of them is left that the operator has not read. It bears being run twice.
   */
  protected bringBack(): Promise<readonly string[]> { return Promise.resolve([]); }

  get #way(): Way | undefined { return this.ctx.storage.kv.get<Way>('loading'); }
  /** True while the rows of a copy come in, and the tables are those of its time. A constructor that reads its tables asks this first. */
  protected get loading(): boolean { return this.#way?.state === 'loading'; }
  get #name(): string {
    const { name } = this.ctx.id;
    if (!name) throw new Error('an object without a name has no place for its copy');
    return name;
  }
  get #folder(): string { return folderOf(this.#own.name, this.#name); }
  get #drill(): boolean { return accountOf(this.ctx.id.name) === 'drill'; }

  get #night(): number {
    const second = parseInt(this.ctx.id.toString().slice(0, 6), 16) % 3600, at = new Date().setUTCHours(this.#own.NIGHT, 0, second, 0);
    return at > Date.now() ? at : at + DAY;
  }
  /** Sits beside each write, in the same stretch. The copy of the coming night is then owed. */
  protected changed(): void { this.wakeFor('copy', this.#night); }

  /** While rows come in, the list of jobs is the one of the copy. A constructor asks again when the object starts with its rows. */
  protected override wakeFor(job: string, at?: number): void { if (!this.loading) super.wakeFor(job, at); }

  protected override jobs(): Readonly<Record<string, Job>> {
    return { copy: { seconds: 120, run: async (signal) => { await this.#copy(signal); return this.#night + RENEWED; } } };
  }

  /** While a copy or a moment comes back, whatever asks this first answers « try again ». Nobody ever reads a drill. */
  protected override bindTo(account: string): Refusal | undefined {
    if (this.#drill) return refuse('NOT_FOUND');
    return super.bindTo(account) ?? (this.#way ? refuse('TRY_AGAIN') : undefined);
  }

  /** Nothing that is owed leaves before an operator has opened the object. */
  override async alarm(info?: AlarmInvocationInfo): Promise<void> {
    if (this.#way?.state === 'loading') return this.#load();
    if (this.#way && this.#drill) return this.#endDrill();
    try {
      await this.#wentBack();
      if (this.#way) return; // read again after the wait: an operator may have looked at the same time
    } catch (e) {
      failed('STORE_FAILED', e, { object: this.#own.name, job: 'returns' });
      return this.ctx.storage.setAlarm(Date.now() + waitAfter(1));
    }
    await super.alarm(info);
  }

  // ── The copy ──
  /** A copy now, before a move or a risky change. */
  async copyNow(): Promise<string | Refusal> { return this.#way ? refuse('TRY_AGAIN') : (await this.#copy()).path; }

  async #copy(signal?: AbortSignal): Promise<{ path: string; at: string; rows: number }> {
    const { storage } = this.ctx, bucket = this.copies(), { LEFT_OUT: out, PAGE: page } = this.#own, at = iso(), path = `copies/${this.#folder}/${at}`;
    const list: CopyList = { v: 1, class: this.#own.name, name: this.#name, at, steps: [], tables: [], entries: 0, leftOut: Object.fromEntries(out.map((o) => [o, 0])), page, pages: [] };
    const read = (): Generator<string, void> => {
      const all = tablesOf(storage.sql), index = all.find((t) => t.rows < 0 && !leaves(out, t.name));
      if (index) throw new Error(`« ${index.name} » is an index made from other rows: leave it out by name and make it again in opening()`);
      list.steps = storage.kv.get<string[]>('steps') ?? [];
      list.tables = all.filter((t) => !leaves(out, t.name));
      const without = (left: string, rows: number): void => { list.leftOut[left] = (list.leftOut[left] ?? 0) + Math.max(rows, 0); };
      for (const t of all) { const left = leaves(out, t.name); if (left) without(left, t.rows); }
      for (const [key] of storage.kv.list()) { const left = leaves(out, key); if (left) without(left, 1); else if (!OWN.has(key)) list.entries++; }
      return pagesOf(storage, list.tables, out, page);
    };
    const send = async (pages: Iterable<string>, until: number): Promise<void> => {
      const going = new Set<Promise<void>>();
      let wrong: { e: unknown } | undefined;
      for (const text of pages) {
        signal?.throwIfAborted();
        if (wrong) break;
        if (Date.now() > until) throw new RangeError('the object is too big to be copied in one moment: split it');
        const at = list.pages.push({ sha256: '', size: text.length }) - 1, leave = async (): Promise<void> => {
          const sha256 = await printOf(text);
          list.pages[at] = { sha256, size: text.length };
          await putNew(bucket, pagePath(path, at), text);
        };
        const one: Promise<void> = leave().catch((e: unknown) => { wrong ??= { e }; }).finally(() => { going.delete(one); });
        going.add(one);
        if (going.size >= AT_ONCE) await Promise.race(going);
      }
      await Promise.all(going);
      if (wrong) throw wrong.e;
    };
    // Read in one stretch, so the copy is one moment. A write that comes while the pages leave is not in it, and owes another copy.
    if (storage.sql.databaseSize <= this.#own.IN_MEMORY) await send([...read()], Infinity);
    else {
      const wrong = await this.ctx.blockConcurrencyWhile(async () => { try { await send(read(), Date.now() + HELD); return null; } catch (e) { return { e }; } });
      if (wrong) throw wrong.e;
    }
    for (const [i, { sha256 }] of list.pages.entries()) await pageText(bucket, path, i, sha256);
    signal?.throwIfAborted();
    await putNew(bucket, `${path}/list.json`, JSON.stringify(list));
    const copied = { path, at, rows: list.entries + list.tables.reduce((sum, t) => sum + t.rows, 0) };
    storage.kv.put('copied', copied);
    log('job', { object: this.#own.name, job: 'copy', count: copied.rows, size: list.pages.reduce((sum, p) => sum + p.size, 0) });
    return copied;
  }

  // ── The way back from a file ──
  /**
   * Loads a copy into this object when it is empty, or into a drill. An object that holds something is copied as it is and emptied first,
   * and only for the sentence `REPLACE <class> <name> BY <path>`. It ends by a restart: call it through wayBack().
   */
  async loadCopy(path: string, typed = ''): Promise<Refusal> {
    const { storage } = this.ctx, cls = this.#own, list = await listOf(this.copies(), path);
    if (!list) return refuse('NOT_FOUND', 'no_list');
    if (![cls.name, ...cls.WAS].includes(list.class) || (!this.#drill && list.name !== this.#name)) return refuse('BAD_REQUEST', 'other_object');
    if (list.steps.some((name, i) => cls.STEPS[i]?.name !== name)) return refuse('CHANGED', 'other_steps');
    // What a load has brought so far is still in its copy. It can be replaced.
    const brought = this.#way?.state === 'loading' || this.#way?.state === 'loaded';
    if (!brought && !this.#drill && !this.#empty()) {
      if (typed !== `REPLACE ${cls.name} ${this.#name} BY ${path}`) return refuse('CHANGED', 'not_empty');
      await this.#closedFor(iso(), () => this.#copy());
    }
    const way: Way = { state: 'loading', path, at: iso(), upTo: list.steps.at(-1), page: 0, of: list.pages.length };
    const gone = storage.deleteAll();
    storage.kv.put('loading', way);
    storage.kv.put('due', {});
    await gone;
    await storage.setAlarm(Date.now());
    await storage.sync();
    // The constructor makes the tables, up to the steps of the copy, and the alarm brings the pages.
    this.ctx.abort('the object starts again to take a copy');
    return refuse('TRY_AGAIN');
  }

  /** A new object may already have asked for its jobs and finished its fills. Anything else is something to lose. */
  #empty(): boolean {
    return tablesOf(this.ctx.storage.sql).every((t) => t.rows <= 0 || t.name === 'fills' || t.name === NUMBERS) && [...this.ctx.storage.kv.list()].every(([key]) => OWN.has(key) || key === 'due');
  }

  async #load(): Promise<void> {
    const { storage } = this.ctx, bucket = this.copies(), began = Date.now(), way = this.#way!;
    const ring = (at: number, more: Partial<Way> = {}): Promise<void> => {
      storage.kv.put('loading', { ...this.#way!, ...more, next: at });
      return storage.setAlarm(at);
    };
    await ring(began + 60_000); // first, so that a load that is cut goes on
    await storage.sync();
    storage.sql.exec('PRAGMA foreign_keys = OFF'); // a row can point to a row of a later page. The load ends by a restart, which puts it back
    let why = 'list';
    try {
      const list = await listOf(bucket, way.path);
      if (!list) throw new Error('the list of pages is missing');
      for (let page = way.page!; page < list.pages.length; page++) {
        if (Date.now() - began > RING) return await ring(Date.now());
        why = `page_${page}`;
        const text = await pageText(bucket, way.path, page, list.pages[page]!.sha256);
        storage.transactionSync(() => {
          if (!page) storage.kv.put('loading', { ...this.#way!, triggers: makeRoom(storage, list.tables, this.#own.LEFT_OUT) });
          for (const line of text.split('\n')) putLine(storage, list.tables, line);
          storage.kv.put('loading', { ...this.#way!, page: page + 1, tries: 0, why: undefined });
        });
      }
      storage.transactionSync(() => {
        const { triggers = [], ...now } = this.#way!;
        for (const trigger of triggers) storage.sql.exec(trigger);
        storage.kv.put('loading', now);
      });
      // The same reading as the copy, over what is now here: each page must give the same print.
      let page = 0;
      for (const text of pagesOf(storage, list.tables, this.#own.LEFT_OUT, list.page)) {
        why = `different_${page}`;
        if (await printOf(text) !== list.pages[page++]?.sha256) throw new Error(`page ${page - 1} came back different`);
      }
      why = 'different_end';
      if (page !== list.pages.length) throw new Error('some pages did not come back');
    } catch (e) {
      const tries = (this.#way!.tries ?? 0) + 1;
      failed('STORE_FAILED', e, { object: this.#own.name, job: 'load', tries });
      if (this.#drill && tries >= DRILL_TRIES) return this.#endDrill(why); // a customer's rows do not stay in a drill
      return ring(Date.now() + waitAfter(tries), { tries, why });
    }
    storage.kv.put('loading', { state: 'loaded', path: way.path, at: way.at, page: way.of, of: way.of } satisfies Way);
    await storage.setAlarm(Date.now());
    await storage.sync();
    log('job', { object: this.#own.name, job: 'load', count: way.of, ms: Date.now() - began });
    this.ctx.abort('the copy is loaded, and the object starts again to take its later steps');
  }

  /** A drill ends here: the result is written outside, and the object is empty again. A failed one is written elsewhere, so lastDrill() never counts it. */
  async #endDrill(why?: string): Promise<void> {
    const { storage } = this.ctx, { path, at, of } = this.#way!, steps = storage.kv.get<string[]>('steps')?.length;
    await putNew(this.copies(), `drills/${why ? 'failed/' : ''}${this.#own.name}/${iso()}.json`, JSON.stringify({ path, pages: of, steps, equal: !why, why, ms: Date.now() - Date.parse(at) }));
    await storage.deleteAll();
  }

  // ── The way back to a moment ──
  /**
   * Takes this object back to a moment of the last 30 days, or to the `undo` of an earlier return, for the sentence `RETURN <class> <name> TO <moment>`.
   * The present state is copied and the way to undo is written outside first. It ends by a restart: call it through wayBack().
   */
  async returnTo(to: string, typed: string): Promise<Refusal> {
    const { storage } = this.ctx, bucket = this.copies(), time = Date.parse(to), at = iso(), isTime = /^\d{4}-\d\d-\d\dT/.test(to);
    if (typed !== `RETURN ${this.#own.name} ${this.#name} TO ${to}`) return refuse('BAD_REQUEST', 'not_confirmed');
    if (isTime ? !(time <= Date.now() && time > Date.now() - 30 * DAY) : !/^[\w-]{20,}$/.test(to)) return refuse('BAD_REQUEST', 'no_such_moment');
    if (this.#way?.state === 'loading') return refuse('TRY_AGAIN');
    await this.#closedFor(at, async () => {
      const { path } = await this.#copy();
      const mark = isTime ? await storage.getBookmarkForTime(time) : to, undo = await storage.getCurrentBookmark();
      await putNew(bucket, `returns/${this.#folder}/${at}.json`, JSON.stringify({ to, mark, undo, copy: path }));
      await storage.onNextSessionRestoreBookmark(mark);
    });
    await storage.sync();
    this.ctx.abort('the object goes back to a moment');
    return refuse('TRY_AGAIN');
  }

  /** Closes the object, then works. When the work fails the object is as it was, and the return that did not happen is forgotten. */
  async #closedFor(at: string, work: () => Promise<unknown>): Promise<void> {
    const { kv } = this.ctx.storage, was = this.#way;
    kv.put('loading', { state: 'leaving', path: '', at, of: 0 } satisfies Way);
    try { await work(); } catch (e) {
      if (was) kv.put('loading', was); else kv.delete('loading');
      kv.put('opened', iso());
      throw e;
    }
  }

  /** The object forgets that it went back, because its memory went back too. The bucket remembers, and is asked once in each life, before anything leaves. */
  async #wentBack(): Promise<void> {
    if (this.#looked) return;
    const { kv } = this.ctx.storage, bucket = this.copies(), folder = `returns/${this.#folder}/`, last = await newest(bucket, folder), at = last?.slice(folder.length, -'.json'.length);
    const known = (): boolean => !at || at <= (kv.get<string>('opened') ?? '') || this.#way?.at === at || this.#way?.state === 'returned';
    const file = known() ? null : await (await bucket.get(last!))!.json<{ undo?: string }>();
    this.#looked = true;
    if (file && !known()) kv.put('loading', { state: 'returned', path: last!, at: at!, of: 0, undo: file.undo } satisfies Way);
  }

  // ── The operator ──
  /** Where the object stands, and what it would send if it opened now. */
  async copyState(): Promise<CopyState> {
    const { kv, sql } = this.ctx.storage;
    if (this.#way?.state !== 'loading' && this.#way?.state !== 'loaded') await this.#wentBack();
    const way = this.#way, has = sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'owed'").toArray().length > 0;
    return {
      state: way?.state ?? 'open', path: way?.path || null, page: way?.page ?? 0, of: way?.of ?? 0, why: way?.why ?? null, since: way?.at ?? null, undo: way?.undo ?? null,
      copied: kv.get<{ path: string; at: string; rows: number }>('copied') ?? null,
      owed: has ? sql.exec<{ kind: string; target: string; ref: string; since: number }>('SELECT kind, target, ref, since FROM owed ORDER BY since LIMIT 1000').toArray() : [],
      owing: has ? sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM owed').one().n : 0,
      jobs: Object.keys(kv.get<Record<string, unknown>>('due') ?? {}), newer: [...this.#newer],
    };
  }

  /** Opens the object after a way back. What it sealed since then comes back first, what left already is taken off, the project's opening() runs, and the rest leaves. */
  async reopen(after: Opening): Promise<Refusal | null> {
    const { storage } = this.ctx, way = this.#way;
    if (!way || this.#drill) return refuse('CHANGED', 'not_closed');
    if (way.state === 'loading' || (storage.kv.get<string[]>('steps')?.length ?? 0) < this.#own.STEPS.length) return refuse('TRY_AGAIN');
    // A target badly written would leave a second time.
    if (!after.sent.every(({ kind, target }) => storage.sql.exec('SELECT 1 FROM owed WHERE kind = ? AND target = ?', kind, target).toArray().length)) return refuse('BAD_REQUEST', 'not_owed');
    this.#newer = (await this.bringBack()).filter((path) => !after.read?.includes(path));
    if (!this.#way) return refuse('CHANGED', 'not_closed'); // somebody else opened it during the wait
    if (this.#newer.length) return refuse('CHANGED', 'newer_files');
    storage.transactionSync(() => {
      for (const { kind, target } of after.sent) storage.sql.exec('DELETE FROM owed WHERE kind = ? AND target = ?', kind, target);
      this.opening(after);
      storage.kv.delete('loading');
      storage.kv.put('opened', iso());
    });
    this.changed();
    await storage.setAlarm(Date.now());
    return null;
  }
}
