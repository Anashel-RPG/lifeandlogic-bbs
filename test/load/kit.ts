// follows: proof, place
// What every measure of this folder shares: a store filled in blocks by SQL, and one question to its object with the rows that it read and wrote.
import { runInDurableObject } from 'cloudflare:test';
import { expect, vi } from 'vitest';
import { quoted, tablesIn } from '#hub-core/object/tables';

/** One statement of a question, with all its runs added up. `plan`: how SQLite finds the rows, for the statements that read many. */
export interface Statement { readonly sql: string; runs: number; read: number; written: number; ms: number; plan?: readonly string[] }
export interface Figure {
  readonly store: string; readonly ask: string;
  /** Rows as the platform counts them. Each entry of the key-value side counts as one row too. */
  readonly read: number; readonly written: number;
  /** Bytes of the answer as JSON, and how many lines it holds. */
  readonly bytes: number; readonly rows: number;
  /** On the computer that ran it. A guide only: the rows are the real figure. */
  readonly ms: number;
  /** The three statements that read the most. */
  readonly most: readonly Statement[];
}
/** A statement that reads more than this shows its plan. */
const MANY = 500;
const bytesOf = (answer: unknown): number => new TextEncoder().encode(JSON.stringify(answer) ?? '').length;
const short = (sql: string): string => sql.replace(/\s+/g, ' ').trim().slice(0, 240);
const rowsOf = (answer: unknown): number => {
  if (Array.isArray(answer)) return answer.length;
  const rows = (answer as { rows?: unknown } | null | undefined)?.rows;
  return Array.isArray(rows) ? rows.length : answer === null || answer === undefined ? 0 : 1;
};

interface Heard { readonly statements: Map<string, Statement>; read: number; written: number }
type Exec = (this: SqlStorage, sql: string, ...given: unknown[]) => SqlStorageCursor<Record<string, SqlStorageValue>>;
type Entries = Record<'get' | 'put' | 'delete' | 'list', (...given: never[]) => unknown>;

/** Runs `work` and counts what this object asks of its store meanwhile. The clock of the statements counts the reading of their rows by `toArray` and `one`. */
async function heard<T>(state: DurableObjectState, work: () => T | Promise<T>): Promise<{ answer: T; heard: Heard; ms: number }> {
  const { sql, kv } = state.storage, mine: Heard = { statements: new Map(), read: 0, written: 0 }, cursors: { one: Statement; cursor: SqlStorageCursor<never>; given: unknown[] }[] = [];
  const table = Object.getPrototypeOf(sql) as { exec: Exec }, real = table.exec, entries = Object.getPrototypeOf(kv) as Entries, was = { ...pick(entries) };
  table.exec = function exec(this: SqlStorage, text, ...given) {
    const began = performance.now(), cursor = real.call(this, text, ...given);
    if (this !== sql) return cursor;
    const key = short(text), one = mine.statements.get(key) ?? { sql: key, runs: 0, read: 0, written: 0, ms: 0 };
    one.runs++;
    one.ms += performance.now() - began;
    mine.statements.set(key, one);
    cursors.push({ one, cursor: cursor as never, given: [text, ...given] });
    return cursor;
  };
  for (const name of ['get', 'put', 'delete', 'list'] as const) entries[name] = function entry(this: unknown, ...given: never[]) {
    if (this === kv) mine[name === 'get' || name === 'list' ? 'read' : 'written']++;
    return was[name].apply(this, given);
  };
  const began = performance.now();
  try {
    const answer = await work(), ms = performance.now() - began;
    for (const { one, cursor } of cursors) { one.read += cursor.rowsRead; one.written += cursor.rowsWritten; mine.read += cursor.rowsRead; mine.written += cursor.rowsWritten; }
    for (const { one, given } of cursors) if (one.read > MANY && !one.plan && /^\s*(SELECT|DELETE|UPDATE|WITH)/i.test(given[0] as string))
      one.plan = real.call(sql, `EXPLAIN QUERY PLAN ${given[0] as string}`, ...given.slice(1)).toArray().map((r) => String(r.detail));
    return { answer, heard: mine, ms };
  } finally { table.exec = real; Object.assign(entries, was); }
}
const pick = ({ get, put, delete: remove, list }: Entries): Entries => ({ get, put, delete: remove, list });

/** The figures of a run are said on one line each, and tools/load/run.mjs reads them there. */
export const say = (kind: 'figure' | 'store' | 'fact', what: object): void => { console.log(`load:${kind} ${JSON.stringify(what)}`); };

export interface Bench<O> {
  /** One question, counted. `times`: asked again so often first, so that the clock shows an object that is awake. */
  ask<T>(name: string, work: (object: O) => T | Promise<T>): Promise<T>;
  readonly object: O; readonly state: DurableObjectState; readonly figures: readonly Figure[];
}
/** Opens an object that a test filled, and gives what counts its questions. */
export async function measured<O extends Rpc.DurableObjectBranded>(store: string, stub: DurableObjectStub<O>, work: (bench: Bench<O>) => Promise<void>): Promise<readonly Figure[]> {
  const figures: Figure[] = [];
  await runInDurableObject(stub, async (object: O, state: DurableObjectState) => {
    const { sql } = state.storage, held = sql.databaseSize;
    // As the ceiling counts them each night.
    const many = tablesIn(sql).reduce((sum, { name }) => sum + sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quoted(name)}`).one().n, 0);
    await work({
      object, state, figures,
      async ask(name, question) {
        const { answer, heard: { statements, read, written }, ms } = await heard(state, () => question(object));
        const most = [...statements.values()].sort((a, b) => b.read + b.written - a.read - a.written).slice(0, 3).filter((s) => s.read + s.written > 0)
          .map((s) => ({ ...s, ms: Math.round(s.ms * 10) / 10 }));
        const figure: Figure = { store, ask: name, read, written, bytes: bytesOf(answer), rows: rowsOf(answer), ms: Math.round(ms * 10) / 10, most };
        figures.push(figure);
        say('figure', figure);
        await state.storage.sync(); // what it wrote is down before the next question, and outside its time
        return answer;
      },
    });
    say('store', { store, before: held, rows: many, bytes: sql.databaseSize });
  });
  return figures;
}

/** Adds rows in blocks. Each block is a change and a request of its own, so the store writes it down before the next one. Nothing passes by a door. */
export async function fill<O extends Rpc.DurableObjectBranded>(stub: DurableObjectStub<O>, many: number, block: number, put: (sql: SqlStorage, from: number, to: number) => void): Promise<void> {
  for (let at = 0; at < many; at += block) await runInDurableObject(stub, (_: O, { storage }: DurableObjectState) => {
    storage.transactionSync(() => { put(storage.sql, at, Math.min(many, at + block)); });
  });
}
type Row = readonly (string | number | null)[];
const AT_ONCE = 1_000;
/** Adds many rows with few statements. `into`: what follows INSERT, such as « INTO names (key, num) ». `same`: the last columns, when each row has the same values there, as SQL. */
export function rows(sql: SqlStorage, into: string, all: readonly Row[], same = ''): void {
  const columns = [...(all[0] ?? []).map((_, i) => `value ->> ${i}`), ...(same ? [same] : [])].join(', ');
  for (let i = 0; i < all.length; i += AT_ONCE) sql.exec(`INSERT ${into} SELECT ${columns} FROM json_each(?)`, JSON.stringify(all.slice(i, i + AT_ONCE))).toArray();
}

/** What an object says of itself to a test: its jobs, which no door reaches. */
export const jobOf = (object: unknown, name: string): ((signal?: AbortSignal) => unknown) => {
  const job = (object as { jobs(): Record<string, { run(signal: AbortSignal): unknown }> }).jobs()[name];
  if (!job) throw new Error(`no job « ${name} »`);
  return (signal = new AbortController().signal) => job.run(signal);
};
/** The copy of the night of this object: its pages, their size, and how long the object held its calls. `each`: how long the bucket takes for one page, in milliseconds.
 *  The bucket here is a stand-in that answers at once, so with 0 the time is the object's own work. */
export async function nightly<O>(bench: Bench<O>, bucket: R2Bucket, each = 0): Promise<void> {
  let puts = 0, gets = 0, size = 0, held = 0, began = 0;
  const { state, object } = bench, put = vi.spyOn(bucket, 'put'), get = vi.spyOn(bucket, 'get'), hold = state.blockConcurrencyWhile.bind(state);
  const name = each ? `the copy of the night, with ${each} ms for each page` : 'the copy of the night';
  // Each page is read back and compared, so the stand-in gives back what it was given.
  const kept = new Map<string, string>();
  put.mockImplementation((async (key: string, text: string) => {
    puts++;
    size += text.length;
    kept.set(key, text);
    if (each) await scheduler.wait(each);
    return { key };
  }) as never);
  get.mockImplementation(((key: string) => {
    gets++;
    const text = kept.get(key);
    kept.delete(key);
    return Promise.resolve(text === undefined ? null : { text: () => Promise.resolve(text) });
  }) as never);
  const timed = async (work: () => Promise<unknown>): Promise<unknown> => { began = Date.now(); try { return await hold(work); } finally { held = Date.now() - began; } };
  Object.defineProperty(state, 'blockConcurrencyWhile', { configurable: true, value: timed });
  try {
    const error = await bench.ask(name, async () => { try { await jobOf(object, 'copy')(); return null; } catch (e) { return String((e as Error).message); } });
    say('fact', { store: bench.figures.at(-1)?.store, what: name, puts, gets, size, held, holds: began > 0, error });
  } finally { put.mockRestore(); get.mockRestore(); delete (state as { blockConcurrencyWhile?: unknown }).blockConcurrencyWhile; }
}

/** The same figures on each computer: a small generator with a seed. */
export function dice(seed: number): (most: number) => number {
  let a = seed >>> 0;
  return (most) => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % most; };
}
const SOUNDS = [...'bcdfghjklmnprstvwyz'].flatMap((c) => [...'aeio'].map((v) => c + v));
const made: string[] = [];
/** An invented word for each number: the same number gives the same word, and two numbers give two words. */
export function wordAt(i: number): string {
  const known = made[i];
  if (known) return known;
  let word = '', left = i;
  do { word += SOUNDS[left % SOUNDS.length]!; left = Math.floor(left / SOUNDS.length); } while (left > 0);
  return (made[i] = word.length < 4 ? `${word}n` : word);
}
/** Words as people use them: the first ones very often, the last ones almost never. */
export const wordy = (roll: (most: number) => number, all: number): string => wordAt(Math.floor(all ** (roll(1_000_000) / 1_000_000)) - 1);

/** A question must stay under this many rows, whatever the size of the store. */
export const small = (figure: Figure | undefined, most: number): void => { expect(figure?.read, `${figure?.ask}: ${JSON.stringify(figure?.most[0])}`).toBeLessThanOrEqual(most); };
