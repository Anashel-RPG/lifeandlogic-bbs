// follows: need, proof, edge
// The discussions that a window asks for: their newest answers, the older ones that the person opened, and what is never asked twice.
import { describe, expect, it } from 'vitest';
import type { PostRow, Talk } from '../../workers/bbs/src/shapes/conf';
import { TalkFeed } from '../../workers/bbs/app/conf/talks';

const row = (n: number, more: Partial<PostRow> = {}): PostRow => ({ n, from: { id: 'p_mara', name: 'Mara' }, subject: `Message ${n}`, at: n, size: 100, files: 0, state: 'live', thread: n,
  parent: null, depth: 0, ...more });
const answer = (n: number, thread: number, more: Partial<PostRow> = {}): PostRow => row(n, { thread, parent: thread, depth: 1, ...more });
const numbers = (rows: readonly PostRow[]): number[] => rows.map((one) => one.n);
/** A board whose list holds two discussions to a page, and whose history comes by three answers. */
function board(rows: readonly PostRow[]) {
  const b = { v: 1, rows: [...rows], asked: [] as string[], slow: [] as number[] };
  const answers = (all: readonly PostRow[], thread: number): PostRow[] => all.filter((one) => one.thread === thread && one.n !== thread).sort((x, y) => y.n - x.n);
  const feed = new TalkFeed({
    async talks({ down, next }) {
      b.asked.push(`talks${next ? ` ${next}` : ''}`);
      const all = [...b.rows], { v } = b, wait = b.slow.shift(); if (wait) await new Promise((done) => { setTimeout(done, wait); });
      const heads = [...new Set(all.map((one) => one.thread))].map((thread) => ({ thread, newest: Math.max(...all.filter((one) => one.thread === thread).map((one) => one.n)) }))
        .sort((x, y) => (down ? y.newest - x.newest : x.newest - y.newest)).filter((h) => !next || (down ? h.newest < Number(next) : h.newest > Number(next)));
      const page = heads.slice(0, 2), more = heads.length > 2;
      return { v, last: all.length, more, next: more ? String(page.at(-1)!.newest) : null, ...(next ? {} : { gone: [99] }), rows: page.map(({ thread }): Talk => { const kids = answers(all, thread);
        return { topic: all.find((one) => one.n === thread)!, answers: kids.length, last: kids.slice(0, 3), newest: numbers(kids) }; }) };
    },
    older(thread, before) {
      b.asked.push(`${thread} before ${before}`); const kids = answers(b.rows, thread).filter((one) => one.n < before);
      return Promise.resolve({ v: b.v, rows: kids.slice(0, 3), more: kids.length > 3 });
    },
  });
  return { b, feed, says: (n: number, thread = n) => { b.rows.push(n === thread ? row(n) : answer(n, thread)); b.v++; } };
}
/** 1 has the answers 5 to 14. 2, 3 and 4 stand alone. */
const start = () => board([row(1), row(2), row(3), row(4), ...Array.from({ length: 10 }, (_, i) => answer(i + 5, 1))]);
const heads = (feed: TalkFeed): number[] => feed.list().map((talk) => talk.topic.n);

describe('the discussions that a window asks for', () => {
  it('begins with the discussion that moved last, and its three newest answers', async () => {
    const { feed, b } = start(); await feed.start(); expect(heads(feed)).toEqual([1, 4]); expect(numbers(feed.loaded(1))).toEqual([14, 13, 12]); expect([feed.left(1), feed.left(4), feed.gone]).toEqual([7, 0, [99]]);
    while (feed.more) await feed.page(); expect(heads(feed)).toEqual([1, 4, 3, 2]); expect(b.asked).toEqual(['talks', 'talks 4']);
    await feed.page(); expect(b.asked).toHaveLength(2);
  });
  it('gives the oldest first when the person asks for it', async () => { const { feed } = start(); await feed.start(false); while (feed.more) await feed.page(); expect(heads(feed)).toEqual([2, 3, 4, 1]); expect(feed.down).toBe(false); });
  it('brings the older answers by pages, each one once', async () => {
    const { feed, b } = start(); await feed.start(); await feed.older(1); expect(numbers(feed.loaded(1))).toEqual([14, 13, 12, 11, 10, 9]); expect([feed.left(1), feed.hasHistory(1)]).toEqual([4, true]);
    await feed.older(1); await feed.older(1); expect(numbers(feed.loaded(1))).toEqual([14, 13, 12, 11, 10, 9, 8, 7, 6, 5]); b.asked.length = 0; await feed.older(1); expect([feed.left(1), b.asked]).toEqual([0, []]);
  });
  it('opens the history down to one message', async () => { const { feed } = start(); await feed.start(); await feed.older(1, 7); expect(numbers(feed.loaded(1))).toEqual([14, 13, 12, 11, 10, 9, 8, 7, 6]); });
  it('keeps the open history when a new answer comes', async () => {
    const { feed, says } = start(); await feed.start(); await feed.older(1); says(15, 1); await feed.fresh(); const got = numbers(feed.loaded(1));
    expect(got.slice(0, 7)).toEqual([15, 14, 13, 12, 11, 10, 9]); expect(new Set(got).size).toBe(got.length); expect(feed.left(1)).toBe(11 - got.length);
  });
  it('asks nothing when the board says the same version, and all that it shows when it moved', async () => {
    const { feed, b, says } = start(); await feed.start(); await feed.page(); b.asked.length = 0; await feed.fresh(1); expect(b.asked).toEqual([]);
    says(16, 2); await feed.fresh(2); expect(heads(feed)).toEqual([2, 1, 4, 3]); expect(b.asked).toHaveLength(2);
  });
  it('keeps one place for a discussion that moved between two pages', async () => { const { feed, says } = start(); await feed.start(false); expect(heads(feed)).toEqual([2, 3]); says(15, 2); await feed.page(); await feed.page(); expect(heads(feed)).toEqual([2, 3, 4, 1]); });
  it('finds a discussion on a later page, and says when there is none', async () => { const { feed } = start(); await feed.start(); expect([await feed.reach(2), heads(feed)]).toEqual([true, [1, 4, 3, 2]]); expect(await feed.reach(77)).toBe(false); });
  it('forgets the history of a discussion that is folded', async () => { const { feed } = start(); await feed.start(); await feed.older(1); feed.forget(1); expect(numbers(feed.loaded(1))).toEqual([14, 13, 12]); });
  it('keeps the newer discussions when an older answer of the board comes late', async () => {
    const { feed, b, says } = start(); await feed.start(); says(15, 1); b.slow = [40]; const late = feed.fresh(); await new Promise((done) => { setTimeout(done, 5); }); says(16, 1); await Promise.all([late, feed.fresh()]);
    expect(numbers(feed.loaded(1))).toEqual([16, 15, 14]);
  });
  it('shows a decision at once, in the newest answers and in the history', async () => {
    const { feed } = start(); await feed.start(); await feed.older(1); const state = (n: number) => feed.rows().find((one) => one.n === n)?.state;
    for (const n of [1, 13, 10]) { expect(feed.decided(n, 'removed')).toBe(true); expect(state(n)).toBe('removed'); } expect(feed.decided(2, 'removed')).toBe(false); expect(state(12)).toBe('live');
  });
  it('goes on after a page that failed', async () => {
    let fails = true; const feed = new TalkFeed({ talks: async () => { if (fails) throw new Error('cut'); return { v: 1, last: 1, more: false, next: null, rows: [{ topic: row(1), answers: 0, last: [], newest: [] }] }; }, older: () => Promise.reject(new Error('cut')) });
    await expect(feed.start()).rejects.toThrow('cut'); fails = false; await feed.start(); expect(heads(feed)).toEqual([1]);
  });
});
