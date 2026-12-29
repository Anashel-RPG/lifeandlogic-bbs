// follows: proof, binding
// The rows of real calls to one object of the board that is heard, against a count made here, at the platform's own methods, of the same calls on the same empty object.
import { env as raw, runInDurableObject } from 'cloudflare:test';
import { afterEach, expect, it, vi } from 'vitest';
import type { Marks } from '#hub-core/session/access';
import { accessAt, BOARD } from '../../workers/bbs/src/ask';
import type { Access } from '../../workers/bbs/src/index';
import type { TelemetryObjects } from '../../workers/bbs/src/shapes/ops';
import { env } from '../kit';

const heard = (raw as unknown as { HEARD_ACCESS: DurableObjectNamespace<Access> }).HEARD_ACCESS;
afterEach(() => { vi.restoreAllMocks(); });
const seen = async () => ((await env.TELEMETRY!.view('objects', 'hour')) as TelemetryObjects).classes.find((one) => one.name === 'Access')!;

/** Two operators come in, one comes back, and the object is asked how much it holds. */
const marks = (word: string): Marks => ({ person: [`${word}-print-of-an-address`], plain: [], domain: [] });
async function play(at: () => DurableObjectStub<Access>): Promise<unknown> {
  const held = [];
  for (const word of ['first', 'second', 'first']) held.push(await at().enter(BOARD, marks(word)));
  expect(held.every((one) => one !== null)).toBe(true);
  return at().rows(BOARD);
}

it('counts the rows that the calls of an object read and wrote, as a direct count does', async () => {
  // Another object of the class gives the methods of the platform, before the one that is counted wakes.
  const direct = { read: 0, wrote: 0 }, cursors: SqlStorageCursor<Record<string, SqlStorageValue>>[] = [];
  await runInDurableObject(env.ACCESSES.getByName('somebody:else'), (_, { storage }) => {
    const sql = Object.getPrototypeOf(storage.sql) as SqlStorage, kv = Object.getPrototypeOf(storage.kv) as SyncKvStorage;
    const { exec } = sql, { get, put, delete: gone, list } = kv;
    vi.spyOn(sql, 'exec').mockImplementation(function (this: SqlStorage, ...given) { const cursor = exec.apply(this, given); cursors.push(cursor); return cursor as never; });
    vi.spyOn(kv, 'get').mockImplementation(function (this: SyncKvStorage, ...given) { direct.read++; return get.apply(this, given) as never; });
    vi.spyOn(kv, 'put').mockImplementation(function (this: SyncKvStorage, ...given) { direct.wrote++; put.apply(this, given); });
    vi.spyOn(kv, 'delete').mockImplementation(function (this: SyncKvStorage, ...given) { direct.wrote++; return gone.apply(this, given); });
    vi.spyOn(kv, 'list').mockImplementation(function (this: SyncKvStorage, ...given) { const all = [...list.apply(this, given)]; direct.read += all.length; return all as never; });
  });
  const here = await play(() => accessAt(env));
  for (const { rowsRead, rowsWritten } of cursors) { direct.read += rowsRead; direct.wrote += rowsWritten; }
  vi.restoreAllMocks();

  expect(await play(() => heard.getByName(`${BOARD}:access`))).toBe(here);
  for (let i = 0; i < 40 && (await seen()).calls < 4; i++) await new Promise((done) => setTimeout(done, 250));
  const { calls, read, wrote } = await seen();
  expect({ calls, read, wrote }).toEqual({ calls: 4, ...direct });
  expect(direct.read).toBeGreaterThan(20);
  expect(direct.wrote).toBeGreaterThan(5);
});

it('says how many rows the list of the operators holds, and refuses another name', async () => {
  const at = env.ACCESSES.getByName('rows:access');
  const own = await runInDurableObject(at, (_, { storage }) => ['entries', 'prints', 'access_lines']
    .reduce((n, table) => n + storage.sql.exec(`SELECT * FROM ${table}`).toArray().length, [...storage.kv.list()].filter(([key]) => key !== 'steps').length));
  expect(await at.rows('rows')).toBe(own);
  await at.enter('rows', marks('first'));
  expect(await at.rows('rows')).toBeGreaterThan(own);
  expect(await at.rows(BOARD)).toMatchObject({ refused: 'NOT_FOUND' });
});
