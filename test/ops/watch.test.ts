// follows: proof, quiet
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '#hub-core/object/base';
import { deskAt, watchAt } from '../../workers/bbs/src/ask';
import { callOperators } from '../../workers/bbs/src/ops/call';
import { mended, sign, unwell, watched } from '../../workers/bbs/src/ops/signs';
import { DAY, env, letters, type Env } from '../kit';
import { operator } from './help';

const watch = () => watchAt(env), HOUR = 3_600_000;
const now = async () => (await watch().now('watch')) as { at: number; what: string }[];
/** Time passes for the alerts of the watch: what waits is due now. */
const pass = async (ms: number) => {
  await runInDurableObject(watch(), (object, { storage }) => {
    storage.sql.exec('UPDATE alerts SET opened = opened - ?, settled = settled - ?, told = told - ?', ms, ms, ms);
    (object as unknown as { wakeFor(job: string): void }).wakeFor('mail');
  });
  await runDurableObjectAlarm(watch());
};
const about = async (code: string) => (await letters()).filter((one) => one.subject.includes(code));
afterEach(() => { vi.restoreAllMocks(); });

describe('the watch', { timeout: 60_000 }, () => {
  it('writes one letter for one trouble however often it is said, shows it in the console, then says that it is repaired', async () => {
    const a = await operator();
    for (let i = 0; i < 20; i++) await sign(env, 'WORK_LATE', 'Person');
    await pass(HOUR / 60);
    await pass(0);
    expect((await about('WORK_LATE')).map((one) => [one.to, one.subject.includes('To repair')])).toEqual([[['operator@example.com'], true]]);
    const alerts = (await a.ask('GET /api/ops')).body.alerts;
    expect(alerts.map((one) => one.what)).toEqual([expect.stringMatching(/waited for more than an hour.*Person, 20 times/) as string]);
    await mended(env, 'WORK_LATE', 'Person');
    expect(await now()).toEqual([]);
    await pass(HOUR);
    expect((await about('WORK_LATE')).length).toBe(2);
  });
  it('keeps a letter that could not leave, and says so in the console', async () => {
    await sign(env, 'BOARD_FAILS', 'worker');
    await runInDurableObject(watch(), async (object, { storage }) => {
      storage.sql.exec('UPDATE alerts SET opened = opened - 60000');
      const inside = object as unknown as { env: Env; jobs(): Record<string, Job>; }, real = inside.env;
      inside.env = { ...real, OPERATORS: '' } as Env;
      await expect(inside.jobs().mail!.run(new AbortController().signal)).rejects.toThrow();
      inside.env = real;
    });
    expect((await now())[0]?.what).toContain('has not left: a key or a setting is missing');
    await pass(0);
    expect((await about('BOARD_FAILS')).length).toBe(1);
  });
  it('refuses a letter to nobody', async () => {
    for (const OPERATORS of [undefined, '', 'nobody'])
      await expect(callOperators({ ...env, OPERATORS } as Env, { subject: 'x', text: 'x', html: 'x', key: 'test/one/two' })).rejects.toThrow('no operator is named');
  });
  it('names a copy that is too old, and is quiet once a new one is there', async () => {
    const look = () => runInDurableObject(watch(), async (object) => { await (object as unknown as { jobs(): Record<string, Job> }).jobs().look!.run(new AbortController().signal); });
    const list = (days: number) => env.COPIES.put(`copies/desk/Desk/desk/${new Date(Date.now() - days * DAY).toISOString()}/list.json`, '{}');
    await look();
    expect((await now()).filter((one) => one.what.includes('copy.'))).toEqual([]); // the watch has just begun
    await list(16);
    await look();
    expect((await now()).map((one) => one.what)).toContainEqual(expect.stringContaining('copy.Desk'));
    await list(0);
    await look();
    expect((await now()).filter((one) => one.what.includes('copy.Desk'))).toEqual([]);
    await runInDurableObject(watch(), (_, { storage }) => { storage.kv.put('began', Date.now() - 4 * DAY); });
    await look();
    expect((await now()).map((one) => one.what)).toContainEqual(expect.stringContaining('copy.Board'));
  });
  it('hears of failed answers, counts them and writes once a minute at most', async () => {
    const lines = () => runInDurableObject(watch(), (_, { storage }) => storage.sql.exec<{ count: number }>(
      "SELECT count FROM alerts WHERE code = 'BOARD_FAILS' AND settled IS NULL").toArray().map((one) => one.count));
    const before = (await lines())[0] ?? 0;
    await unwell(env, 200);
    expect((await lines())[0] ?? 0).toBe(before);
    const at = Date.now() + DAY, wrote: number[] = [];
    for (const after of [0, 1, 2, 3, 61]) {
      expect(await watch().fell('watch', at + after * 1000)).toBe(true);
      wrote.push(((await lines())[0] ?? 0) - before);
    }
    expect(wrote).toEqual([1, 1, 1, 1, 5]);
    expect(await watch().fell('other')).toMatchObject({ refused: 'NOT_FOUND' });
    const fell = vi.fn(() => Promise.resolve(true));
    await unwell({ WATCHES: { getByName: () => ({ fell }) } } as unknown as Env, 503);
    expect(fell).toHaveBeenCalledTimes(1);
  });
  it('hears of a copy that fails and of work that is late, once, then that they are well', async () => {
    const said: string[] = [], hears = (more: string) => (_: string, one: { code: string }) => { said.push(one.code + more); return Promise.resolve(true); };
    const stub = { report: hears(''), settled: hears(' ends') };
    const e = { WATCHES: { getByName: () => stub } } as unknown as Env, signal = new AbortController().signal;
    await runInDurableObject(deskAt(env), async (_, state) => {
      let fails = true;
      const jobs = watched(state, e, 'Desk', { copy: { seconds: 1, run: () => { if (fails) throw new Error('no copy'); return null; } }, outbox: { seconds: 1, run: () => null } });
      for (let i = 0; i < 2; i++) await expect(jobs.copy!.run(signal)).rejects.toThrow('no copy');
      fails = false;
      for (let i = 0; i < 2; i++) await jobs.copy!.run(signal);
      expect(said).toEqual(['COPY_FAILED', 'COPY_FAILED ends']);
      const { sql } = state.storage;
      sql.exec("INSERT INTO owed (kind, target, ref, mark, since, tries, next) VALUES ('x', 'x', '', '', ?, 1, 9e15)", Date.now() - 2 * HOUR);
      for (let i = 0; i < 2; i++) await jobs.outbox!.run(signal);
      sql.exec("DELETE FROM owed WHERE kind = 'x'");
      await jobs.outbox!.run(signal);
      expect(said.slice(2)).toEqual(['WORK_LATE', 'WORK_LATE ends']);
    });
  });
});
