// follows: need, proof, edge
// What a conference shows without the network: the answers that this device kept, and a message that was read in the other place.
import '../kit/screen';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const shelf = vi.hoisted(() => new Map<string, { data: unknown }>());
vi.mock('../../workers/bbs/app/kit/shelf', async (real) => ({ ...(await real<object>()), copyOf: (key: string) => Promise.resolve(shelf.get(key) ?? null),
  keepCopy: (key: string, data: unknown) => { shelf.set(key, { data }); return Promise.resolve(); } }));
const { call, heardVersion, isOff } = await import('../../workers/bbs/app/kit/api'), { askAbove, askPost } = await import('../../workers/bbs/app/conf/known');
const C = 'c-harbour', post = (n: number) => ({ n, from: { id: 'p_mara', name: 'Mara' }, subject: `Message ${n}`, at: n, size: 9, files: 0, state: 'live', thread: 1, parent: null, depth: 0, body: `Words ${n}`, attached: [] });
const { signal } = new AbortController(), asked: string[] = []; let there = true;
beforeEach(() => { shelf.clear(); asked.length = 0; there = true;
  vi.stubGlobal('fetch', (to: string) => { asked.push(to); if (!there) return Promise.reject(new TypeError('no network'));
    const path = to.split('?')[0]!, n = Number(/posts\/(\d+)/.exec(path)?.[1]); return Promise.resolve(Response.json(path.endsWith('/above') ? { post: post(n), above: [post(n - 1)], more: false } : n ? post(n) : { v: 4, rows: [], more: false, next: null, path })); }); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('a conference without the network', () => {
  it('gives back its discussions and their history from this device', async () => {
    const talks = () => call('GET /api/conferences/:id/talks', { id: C }, { down: true }, { signal }), older = () => call('GET /api/conferences/:id/talks/:n', { id: C, n: 1 }, { before: 9 }, { signal });
    const had = [await talks(), await older()]; there = false; expect([await talks(), await older()]).toEqual(had);
  });
  it('gives back a message with what it answers', async () => { const had = await askAbove(C, 7, signal); there = false; expect(await askAbove(C, 7, signal)).toEqual(had); expect(had.above).toHaveLength(1); });
  it('opens in its own window what was read beside the list', async () => { await askAbove(C, 7, signal); there = false; expect((await askPost(C, 7, signal)).body).toBe('Words 7'); });
  it('shows beside the list what was read in its own window, and says that it is a part', async () => {
    await askPost(C, 8, signal); there = false; expect(await askAbove(C, 8, signal)).toMatchObject({ post: { body: 'Words 8' }, above: [], part: true });
  });
  it('says so for a message that was never read', async () => { there = false; expect(isOff(await askPost(C, 9, signal).catch((e: unknown) => e))).toBe(true); });
  it('says the version that it heard at each of the new doors', async () => {
    heardVersion(C, 12); await call('GET /api/conferences/:id/talks', { id: C }, { down: true }, { signal }); await call('GET /api/conferences/:id/talks/:n', { id: C, n: 1 }, { before: 9 }, { signal }); await askAbove(C, 7, signal); await call('GET /api/conferences/:id/announcements', { id: C }, {}, { signal }); await call('GET /api/conferences/:id/find', { id: C }, { q: 'har' }, { signal });
    expect(asked.filter((to) => /[?&]v=12\b/.test(to))).toHaveLength(5); expect([...shelf.keys()].some((key) => key.includes('v='))).toBe(false);
  });
});
