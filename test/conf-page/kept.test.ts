// follows: proof
// What the letters of the filter keep of the messages that a window has, and how many the window says that it found.
import { describe, expect, it } from 'vitest';
import type { PostRow, Posts } from '../../workers/bbs/src/shapes/conf';
import { Feed, NEWEST } from '../../workers/bbs/app/conf/feed';
import { countOf, lettersOf, matches } from '../../workers/bbs/app/conf/kept';

const row = (n: number, name: string, subject: string, more: Partial<PostRow> = {}): PostRow => ({ n, from: { id: `p_${name}`, name }, subject, at: n * 10, size: 100 - n, files: 0, state: 'live', thread: n, parent: null, depth: 0, ...more });
const numbers = (rows: readonly PostRow[]): number[] => rows.map((one) => one.n);
const rows = [row(1, 'Zoé Finch', 'The harbour'), row(2, 'Ada Lark', 'Re: Harbour lights'), row(3, 'Hart Crane', 'Fog'), row(4, 'Ada Lark', 'Étés'), row(5, 'Harold', 'Gone', { state: 'removed' }), row(6, 'Mo', 'Re(2): Finches')];

describe('the letters of the filter, over the messages that are here', () => {
  it('keep a live message by the beginning of a word of its name or of its title', () => {
    const found = (text: string): number[] => numbers(matches(rows, text, NEWEST));
    expect(found('har')).toEqual([3, 2, 1]);
    expect(found('FIN')).toEqual([6, 1]);
    expect(found('ete')).toEqual([4]);
    expect(found('the har')).toEqual([1]);
    for (const text of ['arb', 'inch', 're', 'gone', 'zz']) expect(found(text), text).toEqual([]);
  });
  it('keep each message once, in the order of a heading', () => {
    const twice = [...rows, ...rows];
    expect(numbers(matches(twice, 'har', { by: 'at', down: false }))).toEqual([1, 2, 3]);
    expect(numbers(matches(twice, 'har', { by: 'size', down: false }))).toEqual([3, 2, 1]);
    expect(numbers(matches(twice, 'har', { by: 'who', down: false }))).toEqual([2, 3, 1]);
    expect(numbers(matches(twice, 'har', { by: 'subject', down: true }))).toEqual([1, 2, 3]);
  });
});
describe('how many messages the filter found', () => {
  it('is what the board said, until every row is here', async () => {
    let more = true, page: readonly PostRow[] = rows.slice(0, 2);
    const feed = new Feed(async (): Promise<Posts> => ({ v: 1, last: 6, rows: page, more, next: more ? '2' : null }));
    await feed.start(NEWEST);
    const kept = { name: 'Ada Lark', count: 40, feed, sort: NEWEST };
    expect(countOf(kept, feed.list())).toBe(40);
    more = false; page = rows;
    await feed.fresh();
    expect(countOf(kept, feed.list())).toBe(5);
    expect(countOf(lettersOf('har'), matches(rows, 'har', NEWEST))).toBe(3);
  });
});
