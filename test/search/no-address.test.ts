// follows: proof, quiet
// The words of an email address are in no index: a visitor who asks for one letter after the other learns nothing, by the answer or by its time.
import { env, evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Words } from '../../workers/bbs/src/inside';
import type { Index } from '../../workers/bbs/src/search/words';
import { ringNow } from '../kit';
import { tells } from './told';

const HARBOUR = 'c-harbour', AT = Date.UTC(2026, 0, 5);
const post = (n: number, over: Partial<Words> = {}): Words => ({ conference: HARBOUR, n, from: '101', subject: 'Boats', body: 'Write to jane.roe@example.test about the beacon', at: AT + n, ...over });
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => { vi.restoreAllMocks(); });

describe('an email address in a post', () => {
  it('is found by none of its words, in the title, the text and the files, and the rest of the post is', async () => {
    const all = 'words-901', index = env.INDEXES.getByName(all), found = async (q: string) => (await index.find(all, q, [HARBOUR], 10) as unknown as { n: number }[]).map((one) => one.n);
    await index.learn(all, post(1));
    await index.learn(all, post(2, { subject: 'From jane.roe @ example.test', body: 'The beacon', files: 'jane.roe@example.test.txt' }));
    for (const q of ['jane', 'j', 'roe', 'jane.roe', 'example', 'jane.roe@example.test', 'email address']) expect([q, await found(q)]).toEqual([q, []]);
    expect(await found('beacon')).toEqual([2, 1]);
    expect(await found('write about')).toEqual([1]);
  });
  it('leaves the words of the posts that an older release had learned', async () => {
    const all = 'words-902', index = () => env.INDEXES.getByName(all) as unknown as DurableObjectStub<Index>, asked = tells(() => ({ rows: [post(1)], more: false }));
    await index().learn(all, post(1));
    await runInDurableObject(index(), (_, { storage }) => {
      // As the first release left it: the words of the address, and a list of steps that ends before this one.
      storage.sql.exec("INSERT INTO words (rowid, place, subject, body, files) SELECT id + 1, 'charbour', 'boats', 'jane roe example test', '' FROM places");
      storage.sql.exec('DELETE FROM words WHERE rowid = (SELECT id FROM places)');
      storage.sql.exec('UPDATE places SET id = id + 1');
      const steps = storage.kv.get<string[]>('steps')!;
      expect(steps.at(-1)).toBe('post-words again');
      storage.kv.put('steps', steps.slice(0, -1));
    });
    expect(await index().find(all, 'jane', [HARBOUR], 10)).toHaveLength(1);
    await evictDurableObject(index());
    for (let i = 0; i < 5 && !asked.mock.calls.length; i++) await ringNow(index);
    expect(asked).toHaveBeenCalledWith(HARBOUR, 0);
    expect(await index().find(all, 'jane', [HARBOUR], 10)).toEqual([]);
    expect(await index().find(all, 'beacon', [HARBOUR], 10)).toHaveLength(1);
  });
});
