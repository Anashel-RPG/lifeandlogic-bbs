// follows: proof, undo
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { personAt, watchAt } from '../../workers/bbs/src/ask';
import { watched } from '../../workers/bbs/src/ops/signs';
import { DAY, env, member, type Env } from '../kit';

/** A copy of one member in small pages, through a bucket that counts the pages on their way. The page `lost` never arrives. */
async function copy(lost = -1): Promise<{ most: number; pages: number; list: number; said: string }> {
  const { num } = await member('Cora Copy');
  return runInDurableObject(personAt(env, num), async (object, { storage }) => {
    for (let i = 0; i < 20; i++) storage.kv.put(`page/${i}`, 'x'.repeat(100));
    const own = object.constructor as unknown as { PAGE: number }, was = own.PAGE, inside = object as unknown as { copies(): R2Bucket; copyNow(): Promise<string> }, real = inside.copies();
    const seen = { most: 0, pages: 0, list: 0, said: '' };
    let now = 0;
    const put = async (key: string, body: string, how?: R2PutOptions): Promise<R2Object | null> => {
      if (key.endsWith('/list.json')) seen.list++; else if (seen.pages++ === lost) throw new Error('the bucket is silent');
      seen.most = Math.max(seen.most, ++now);
      await scheduler.wait(5);
      try { return await real.put(key, body, how); } finally { now--; }
    };
    inside.copies = () => ({ put, get: (key: string) => real.get(key), head: (key: string) => real.head(key) }) as unknown as R2Bucket;
    own.PAGE = 100;
    try { await inside.copyNow(); } catch (e) { seen.said = (e as Error).message; } finally { own.PAGE = was; }
    return seen;
  });
}

describe('the copy of the night', () => {
  it('sends six pages at the same time, and the list last', async () => {
    const { most, pages, list, said } = await copy();
    expect(pages).toBeGreaterThan(6);
    expect({ most, list, said }).toEqual({ most: 6, list: 1, said: '' });
  });
  it('has no list when one page did not arrive, so it never counts as a copy', async () => {
    expect(await copy(3)).toMatchObject({ list: 0, said: 'the bucket is silent' });
  });
  it('waits for the next night when the object is too big, and says so once', async () => {
    const said: string[] = [], word = (what: string) => async (_: string, it: { code: string }) => { said.push(it.code + what); return true; };
    const e = { ...env, WATCHES: { getByName: () => ({ report: word(''), settled: word(' ends') }) } } as unknown as Env;
    await runInDurableObject(watchAt(env), async (_, state) => {
      let big = true;
      const { copy: job } = watched(state, e, 'Person', { copy: { seconds: 1, run: () => { if (big) throw new RangeError('the object is too big to be copied in one moment'); return null; } } });
      const run = async () => job!.run(new AbortController().signal);
      const next = await run(), after = (next ?? 0) - Date.now();
      expect([after > DAY - 60_000, after <= DAY]).toEqual([true, true]);
      await run();
      expect(said).toEqual(['COPY_TOO_BIG']);
      big = false;
      expect(await run()).toBeNull();
      expect(said).toEqual(['COPY_TOO_BIG', 'COPY_TOO_BIG ends']);
    });
  });
});
