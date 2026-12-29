// follows: proof, view
import { env, runInDurableObject } from 'cloudflare:test';
import { alarmNow } from '#hub-core/check/cut';
import { refuse } from '#hub-core/door/refusal';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Words } from '../../workers/bbs/src/inside';
import { ringNow } from '../kit';
import { tells } from './told';
import { Index } from '../../workers/bbs/src/search/words';

const DAY = Date.UTC(2026, 0, 5), HARBOUR = 'c-harbour', CLOSED = 'c-closed1';
let count = 0;
const index = () => env.INDEXES.getByName(`words-${++count + 100}`), all = () => `words-${count + 100}`;
const post = (n: number, over: Partial<Words> = {}): Words => ({ conference: HARBOUR, n, from: '101', subject: `Post ${n}`, body: 'The beacon is lit', at: DAY + n, ...over });
const numbers = (spots: unknown) => (spots as { n: number }[]).map((s) => s.n);
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => { vi.restoreAllMocks(); });

describe('the words of the posts', () => {
  it('finds without accents or capitals, the newest first, only in the conferences named', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1, { body: 'Un café à la JETÉE' }));
    await i.learn(a, post(2, { subject: 'Cafeteria' }));
    await i.learn(a, post(1, { conference: CLOSED, body: 'cafe' }));
    expect(await i.find(a, 'CAFÉ', [HARBOUR], 10)).toMatchObject([{ conference: HARBOUR, n: 2 }, { conference: HARBOUR, n: 1 }]);
    expect(numbers(await i.find(a, 'cafe jetee', [HARBOUR], 10))).toEqual([1]);
    expect(await i.find(a, 'cafe', ['c-nowhere'], 10)).toEqual([]);
    expect(await i.find(a, 'cafe', [], 10)).toEqual([]);
  });
  it('a question never names a conference, a column or an order of the table', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1, { conference: CLOSED, body: 'secret' }));
    await i.learn(a, post(1, { body: 'plain' }));
    for (const q of ['secret', 'cclosed1', 'place:cclosed1', 'plain" OR place:"cclosed1', 'plain) OR (secret', 'plain NOT x', '"', '*', '{place}:cclosed1']) {
      expect((await i.find(a, q, [HARBOUR], 10) as unknown as { conference: string }[]).filter((s) => s.conference === CLOSED), q).toEqual([]);
    }
    expect(await i.find(a, 'charbour', [HARBOUR], 10)).toEqual([]);
  });
  it('looks in the files, in the posts, or in both', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1, { files: 'tide-table.pdf Times of the spring' }));
    await i.learn(a, post(2, { body: 'A tide table' }));
    expect(numbers(await i.find(a, 'tide', [HARBOUR], 10))).toEqual([2, 1]);
    expect(numbers(await i.find(a, 'tide', [HARBOUR], 10, 'files'))).toEqual([1]);
    expect(numbers(await i.find(a, 'tide', [HARBOUR], 10, 'posts'))).toEqual([2]);
  });
  it('somebody who may read many conferences finds what is in them, page after page, and nothing from another one', async () => {
    const i = index(), a = all(), mine = [HARBOUR, ...Array.from({ length: 150 }, (_, n) => `c-many${n}`)];
    for (let n = 1; n <= 6; n++) await i.learn(a, post(n, n % 2 ? {} : { conference: CLOSED }));
    const first = await i.find(a, 'beacon', mine, 2) as unknown as { id: number; conference: string; n: number }[];
    expect(first).toMatchObject([{ conference: HARBOUR, n: 5 }, { conference: HARBOUR, n: 3 }]);
    expect(await i.find(a, 'beacon', mine, 10, 'both', first[1]!.id)).toMatchObject([{ conference: HARBOUR, n: 1 }]);
    // What other conferences hold is long: the page is filled all the same.
    await runInDurableObject(i, (_, { storage }) => {
      storage.sql.exec(`WITH RECURSIVE every (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM every WHERE n < 1100) INSERT INTO places (id, conference, n, who)
        SELECT ? + n, '${CLOSED}', 100 + n, NULL FROM every`, (DAY + 100) * 1000);
      storage.sql.exec(`WITH RECURSIVE every (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM every WHERE n < 1100) INSERT INTO words (rowid, place, subject, body, files)
        SELECT ? + n, 'cclosed1', '', 'beacon', '' FROM every`, (DAY + 100) * 1000);
    });
    expect(numbers(await i.find(a, 'beacon', mine, 10))).toEqual([5, 3, 1]);
  });
  it('goes on after the last one found', async () => {
    const i = index(), a = all();
    for (let n = 1; n <= 5; n++) await i.learn(a, post(n, { at: DAY }));
    const first = await i.find(a, 'beacon', [HARBOUR], 2) as unknown as { id: number; n: number }[];
    expect(numbers(first)).toEqual([5, 4]);
    expect(numbers(await i.find(a, 'beacon', [HARBOUR], 10, 'both', first[1]!.id))).toEqual([3, 2, 1]);
  });
  it('the same post twice is one, and it says its last words', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1));
    await i.learn(a, post(1));
    expect(numbers(await i.find(a, 'beacon', [HARBOUR], 10))).toEqual([1]);
    await i.learn(a, post(1, { body: 'Dark now' }));
    expect(await i.find(a, 'beacon', [HARBOUR], 10)).toEqual([]);
  });
  it('another object answers that nothing is there', async () => {
    const i = index();
    for (const answer of [await i.learn('words-1', post(1)), await i.find('words-1', 'beacon', [HARBOUR], 1), await i.unlearn('words-1', HARBOUR, 1), await i.forget('words-1',
      '101')]) expect(answer).toMatchObject({ refused: 'NOT_FOUND' });
  });
});

describe('what leaves', () => {
  it('a post that was removed, and removed again, is not found', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1));
    expect([await i.unlearn(a, HARBOUR, 1), await i.unlearn(a, HARBOUR, 1)]).toEqual([true, true]);
    expect(await i.find(a, 'beacon', [HARBOUR], 10)).toEqual([]);
  });
  it('a conference that ended leaves whole, and the others stay', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1));
    await i.learn(a, post(1, { conference: CLOSED }));
    await i.unlearn(a, HARBOUR, null);
    await alarmNow(() => i);
    expect(await i.find(a, 'beacon', [HARBOUR, CLOSED], 10)).toMatchObject([{ conference: CLOSED }]);
    await runInDurableObject(i, (_, { storage }) => { expect(storage.sql.exec('SELECT conference FROM sources').toArray()).toEqual([{ conference: CLOSED }]); });
  });
  it('a member who left: their posts go, a late one is not taken, and no word stays in the pages of the index', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1, { body: 'zanzibar' }));
    await i.learn(a, post(2, { from: '102' }));
    expect(await i.forget(a, '101')).toEqual({ gone: 1, more: false });
    expect(await i.forget(a, '101')).toEqual({ gone: 0, more: false });
    await i.learn(a, post(3, { body: 'zanzibar' }));
    expect(await i.find(a, 'zanzibar', [HARBOUR], 10)).toEqual([]);
    const held = () => runInDurableObject(i, (_, { storage }) => storage.sql.exec<{ block: ArrayBuffer }>('SELECT block FROM words_data').toArray()
      .some((r) => new TextDecoder('latin1').decode(r.block).includes('anzibar')));
    expect(await held()).toBe(true);
    await runInDurableObject(i, async (o) => { expect(await (o as unknown as { jobs(): Record<string, { run(): unknown }> }).jobs()['clean']!.run()).toBeNull(); });
    expect(await held()).toBe(false);
    expect(numbers(await i.find(a, 'beacon', [HARBOUR], 10))).toEqual([2]);
  });
});

describe('built again', () => {
  /** `quiet`: the test runs the work by hand, so no clock may start it too. */
  const again = (i: DurableObjectStub<Index>, quiet = false) => runInDurableObject(i, async (o, { storage }) => {
    storage.transactionSync(() => (o as unknown as { opening(a: object): void }).opening({ sent: [], erased: ['103'], highest: null }));
    if (quiet) await storage.deleteAlarm();
  });
  const rings = async (i: DurableObjectStub<Index>, times = 5) => { for (let k = 0; k < times; k++) await ringNow(() => i); };

  it('asks each conference page by page, and a post that had left does not come back', async () => {
    const i = index(), a = all();
    for (const n of [1, 2, 3]) await i.learn(a, post(n));
    const asked = tells((_, after) => (after === 0 ? { rows: [post(1), post(3)], more: true } : { rows: [post(4), post(5, { from: '103' })], more: false }));
    await again(i);
    await rings(i);
    // The alarm of the runtime can ring beside ours, and a page that is asked twice changes nothing.
    expect([...new Set(asked.mock.calls.map(([, after]) => after))]).toEqual([0, 3]);
    expect(numbers(await i.find(a, 'beacon', [HARBOUR], 10))).toEqual([4, 3, 1]);
  });
  it('a post removed while its page is on the way is not found afterwards', async () => {
    const i = index(), a = all(), pages = [[post(1), post(2)], [post(1)]];
    const asked = tells(() => ({ rows: pages.shift() ?? [], more: false }));
    await again(i, true);
    await runInDurableObject(i, async (o, { storage }) => {
      const { run } = (o as unknown as { jobs(): Record<string, { run(): Promise<unknown> }> }).jobs()['build']!;
      storage.sql.exec("INSERT OR REPLACE INTO sources (conference, after) VALUES (?, 0)", HARBOUR);
      const going = run();
      o.unlearn(a, HARBOUR, 2);
      await going;
      expect(storage.sql.exec('SELECT n FROM places').toArray()).toEqual([]);
      await run();
      expect(storage.sql.exec('SELECT n FROM places').toArray()).toEqual([{ n: 1 }]);
    });
    expect(asked).toHaveBeenCalledTimes(2);
  });
  it('a conference that no longer exists leaves, and one that is silent is asked later', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1));
    await i.learn(a, post(1, { conference: CLOSED }));
    tells((id) => (id === CLOSED ? refuse('NOT_FOUND') : refuse('TRY_AGAIN')));
    await again(i);
    await rings(i, 6);
    await runInDurableObject(i, (_, { storage }) => { expect(storage.sql.exec('SELECT conference, after, tries > 0 AS tried FROM sources').toArray()).toEqual([{ conference: HARBOUR, after: 0,
      tried: 1 }]); });
  });
  it('the copy of the night is made, and holds no word of a post', async () => {
    const i = index(), a = all();
    await i.learn(a, post(1, { body: 'zanzibar' }));
    const path = await i.copyNow();
    expect(path).toEqual(expect.any(String));
    const { objects } = await env.COPIES.list(), texts = await Promise.all(objects.filter((o) => o.key.includes(a)).map(async (o) => (await env.COPIES.get(o.key))!.text()));
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.join('')).toContain(HARBOUR);
    expect(texts.join('')).not.toContain('zanzibar');
  });
  it('a conference with older posts that were never sent is asked for them', async () => {
    const i = index(), a = all();
    tells(() => ({ rows: [post(1), post(2)], more: false }));
    await i.learn(a, post(2));
    await rings(i, 1);
    expect(numbers(await i.find(a, 'beacon', [HARBOUR], 10))).toEqual([2, 1]);
  });
});
