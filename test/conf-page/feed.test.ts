// follows: need, proof
// The pages of a conference: what the window asks for, and what it never asks for twice.
import { describe, expect, it } from 'vitest';
import type { Posts, PostRow } from '../../workers/bbs/src/shapes/conf';
import { Feed, type Asked } from '../../workers/bbs/app/conf/feed';

const row = (n: number, more: Partial<PostRow> = {}): PostRow => ({ n, from: { id: 'p_mara', name: 'Mara' }, subject: `Message ${n}`, at: n, size: 100, files: 0, state: 'live', thread: n,
  parent: null, depth: 0, ...more });
/** A board with `count` messages, 50 to a page, in the order of a heading. */
function board(count: number) {
  const asked: Asked[] = [], b = { v: 1, rows: Array.from({ length: count }, (_, i) => row(i + 1)), asked, slow: [] as number[] };
  const ask = async (q: Asked): Promise<Posts> => {
    asked.push(q);
    // What the board answers is what it had when the question came.
    const all = [...b.rows], v = b.v, last = all.at(-1)?.n ?? 0, by = q.sort === 'size' ? 'size' : 'at', wait = b.slow.shift();
    if (wait) await new Promise((done) => { setTimeout(done, wait); });
    const sorted = all.sort((x, y) => x[by] - y[by] || x.n - y.n); if (q.down) sorted.reverse();
    const at = q.next ? sorted.findIndex((r) => r.n === Number(q.next)) + 1 : 0;
    if (q.next && !at) throw new Error('lost');
    const rows = sorted.slice(at, at + 50), more = sorted.length > at + 50;
    return { v, last, rows, more, next: more ? String(rows.at(-1)!.n) : null, ...(q.next ? {} : { gone: [3] }) };
  };
  return { b, feed: new Feed(ask, (e) => e instanceof Error && e.message === 'lost') };
}
const numbers = (feed: Feed): number[] => feed.list().map((r) => r.n);
const down = (from: number, to: number): number[] => Array.from({ length: from - to + 1 }, (_, i) => from - i);

describe('the messages that a window asks for', () => {
  it('begins with the newest page, and goes down to the first message', async () => {
    const { feed, b } = board(120);
    await feed.start(); expect(numbers(feed)).toEqual(down(120, 71)); expect(feed.gone).toEqual([3]);
    while (feed.more) await feed.next();
    expect(numbers(feed)).toEqual(down(120, 1)); expect(b.asked).toHaveLength(3);
  });
  it('asks again for all that it shows when a message changed', async () => {
    const { feed, b } = board(120);
    await feed.start(); await feed.next(); b.rows[90] = row(91, { state: 'removed', size: 0 }); b.v++;
    await feed.fresh();
    expect(feed.list().find((r) => r.n === 91)!.state).toBe('removed'); expect(feed.list().length).toBe(100);
  });
  it('gives every row once in the order of a heading, both ways', async () => {
    const { feed, b } = board(130); b.rows = b.rows.map((r) => ({ ...r, size: (r.n * 37) % 41 }));
    for (const way of [false, true]) {
      await feed.start({ by: 'size', down: way }); while (feed.more) await feed.next();
      const sizes = feed.list().map((r) => r.size * (way ? -1 : 1));
      expect(new Set(numbers(feed)).size).toBe(130); expect(sizes).toEqual([...sizes].sort((x, y) => x - y));
    }
  });
  it('keeps the newer answer when an older page comes late', async () => {
    const { feed, b } = board(70);
    await feed.start(); b.slow = [40]; const late = feed.next(); await new Promise((done) => { setTimeout(done, 5); });
    // The older page left with message 10 as it was. The message is removed while that page is on its way.
    expect(b.asked).toHaveLength(2); b.rows[9] = row(10, { state: 'removed', size: 0 }); b.v++; await Promise.all([late, feed.fresh()]);
    while (feed.more) await feed.next();
    expect(numbers(feed)).toEqual(down(70, 1)); expect(feed.list().find((r) => r.n === 10)!.state).toBe('removed');
  });
  it('begins a sorted list again when the post that named the next page is gone', async () => {
    const { feed, b } = board(120);
    await feed.start({ by: 'size', down: false }); expect(numbers(feed)).toHaveLength(50);
    b.rows.splice(49, 1); b.v++; await feed.next();
    expect(numbers(feed)).toHaveLength(100); expect(numbers(feed)).not.toContain(50);
    while (feed.more) await feed.next();
    expect(numbers(feed)).toHaveLength(119);
  });
  it('shows a decision at once, and the next answer of the board stands over it', async () => {
    const { feed, b } = board(3), state = () => feed.list().find((r) => r.n === 2)!.state;
    b.rows[1] = row(2, { state: 'pending' }); await feed.start(); expect(state()).toBe('pending');
    expect([feed.decided(2, 'live'), state()]).toEqual([true, 'live']); expect(feed.decided(9, 'live'), 'a row that is not here').toBe(false);
    // The writer took it back meanwhile. What the page knew of the board has not moved, so it asks for all of it again.
    b.rows[1] = row(2, { state: 'removed', size: 0 }); b.v++; await feed.fresh(); expect(state()).toBe('removed');
  });
  it('goes on after a page that failed', async () => {
    let fails = true; const { feed: good } = board(1);
    const feed = new Feed(async () => { if (fails) throw new Error('cut'); return { v: 1, last: 1, rows: [row(1)], more: false }; });
    await expect(feed.start()).rejects.toThrow('cut'); fails = false; await feed.start(); expect(numbers(feed)).toEqual([1]); expect(numbers(good)).toEqual([]);
  });
});
