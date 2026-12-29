// follows: proof, quiet
import * as diagnostics from 'node:diagnostics_channel';
import { DurableObject } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { metered, told, type Told } from '../../workers/bbs/src/meter';
import { onStorage } from './help';

type Listen = (hear: (message: unknown) => void) => void;
const line = diagnostics.channel('ll-bbs') as unknown as { subscribe: Listen; unsubscribe: Listen };
let all: Told[] = [];
const hear = (message: unknown): void => { all.push(message as Told); };
beforeEach(() => { all = []; line.subscribe(hear); });
afterEach(() => { line.unsubscribe(hear); vi.useRealTimers(); vi.restoreAllMocks(); });

class ProbeOwn extends DurableObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) { super(ctx, env); ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS t (id INTEGER PRIMARY KEY, v TEXT)'); }
  get sql(): SqlStorage { return this.ctx.storage.sql; }
  get kv(): SyncKvStorage { return this.ctx.storage.kv; }
  fill(rows: number): void { for (let i = 0; i < rows; i++) this.sql.exec('INSERT INTO t (v) VALUES (?)', 'x'); }
}
class Probe extends metered(ProbeOwn) {}
const turn = () => new Promise((done) => setTimeout(done, 0));
/** The rows that were told since the last look. */
const rows = async (): Promise<[number, number]> => { await turn(); const sum = all.reduce<[number, number]>(([a, b], { r }) => [a + (r?.[0] ?? 0), b + (r?.[1] ?? 0)], [0, 0]); all = []; return sum; };
const probe = (work: (one: Probe) => Promise<void>): Promise<void> => onStorage(`probe-${crypto.randomUUID()}`, async (state) => { const one = new Probe(state, {} as Cloudflare.Env); await rows(); await work(one); });

it('says the line that answers', () => {
  told('GET /health');
  expect(all).toEqual([{ d: 'GET /health' }]);
});

it('counts the rows of an object, read and written, in one message for each turn', () => probe(async (one) => {
  one.fill(10);
  await turn();
  expect(all).toHaveLength(1);
  expect(await rows()).toEqual([0, 10]);
  one.sql.exec('SELECT * FROM t').toArray();
  expect(await rows()).toEqual([10, 0]);
  one.sql.exec('SELECT * FROM t WHERE id = 3').one();
  [...one.sql.exec('SELECT * FROM t LIMIT 4').raw()];
  expect(await rows()).toEqual([5, 0]);
  one.kv.put('a', 1); one.kv.put('b', 2); one.kv.get('a'); one.kv.delete('a');
  expect([...one.kv.list()]).toEqual([['b', 2]]);
  expect(await rows()).toEqual([2, 3]);
}));

it('counts what a cursor reads after the turn where it was opened, once', () => probe(async (one) => {
  one.fill(20);
  await rows();
  const cursor = one.sql.exec('SELECT * FROM t');
  let told = 0;
  for (let i = 0; i < 4; i++) {
    for (let n = 0; n < 4; n++) expect(cursor.next().done).toBe(false);
    for (let n = 0; n < 10; n++) { one.sql.exec('SELECT 1').toArray(); told += (await rows())[0]; } // others work while it waits
  }
  expect(told).toBe(cursor.rowsRead);
  expect(told).toBeGreaterThanOrEqual(16);
}));

it('counts thousands of questions of one turn, and a cursor that is read among them', () => probe(async (one) => {
  one.fill(500);
  await rows();
  const cursor = one.sql.exec('SELECT * FROM t'), others: number[] = [];
  for (let i = 0; i < 400; i++) {
    cursor.next();
    for (let n = 0; n < 8; n++) { const other = one.sql.exec('SELECT * FROM t LIMIT 3'); other.toArray(); others.push(other.rowsRead); }
  }
  expect((await rows())[0]).toBe(cursor.rowsRead + others.reduce((sum, n) => sum + n, 0));
}));

it('keeps its messages few in a long job, and loses no row', () => probe(async (one) => {
  for (let i = 0; i < 3000; i++) { one.kv.put('n', i); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }
  await turn();
  expect(all.length).toBeLessThan(1400);
  expect(all.length).toBeGreaterThan(1000);
  expect(all.reduce((sum, one) => sum + (one.r?.[1] ?? 0), 0)).toBeGreaterThan(3000 * 0.98);
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
  one.kv.put('n', 0);
  expect(await rows()).toEqual([0, 3001]);
}));

it('changes nothing when the counting breaks', () => probe(async (one) => {
  vi.spyOn(globalThis, 'queueMicrotask').mockImplementation(() => { throw new Error('broken'); });
  one.fill(3);
  expect(one.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM t').one().n).toBe(3);
  expect(() => one.sql.exec('SELECT * FROM no_such_table')).toThrow(/no such table/);
  expect(Probe.name).toBe('Probe');
  vi.restoreAllMocks(); // in the same turn, or the test runner meets the broken one in its own work
}));
