// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { applied, isRead, joined, nextUnreadIn, NONE, unreadIn } from '../../workers/bbs/app/kit/marks';

const C = 'c-harbour';
describe('unread', () => {
  it('the count is the last number, minus what the mark says is read', () => {
    expect(unreadIn(NONE(C), 0)).toBe(0);
    expect(unreadIn(NONE(C), 7)).toBe(7);
    expect(unreadIn({ conference: C, upto: 5, read: [7], unread: [2, 3] }, 8)).toBe(4); // 2, 3, 6 and 8
    // A mark that is ahead of the tree, or that names posts which are not there yet, never gives a count below zero.
    expect(unreadIn({ conference: C, upto: 9, read: [12], unread: [] }, 7)).toBe(0);
    expect(unreadIn({ conference: C, upto: 9, read: [], unread: [8, 9] }, 8)).toBe(1);
  });
  it('the count and the state of each post always agree', () => {
    let mark = NONE(C);
    const acts = [{ read: [3] }, { read: [1, 2] }, { unread: [2] }, { read: [9, 6, 4] }, { all: 7 }, { unread: [5, 9] }, { read: [5, 8] }, { all: 10 }, { unread: [1, 10] }];
    for (const act of acts) {
      mark = applied(mark, { conference: C, ...act });
      const all = Array.from({ length: 11 }, (_, i) => i + 1);
      expect(unreadIn(mark, 11), JSON.stringify(act)).toBe(all.filter((n) => !isRead(mark, n)).length);
    }
    expect(mark).toEqual({ conference: C, upto: 10, read: [], unread: [1, 10] });
  });
  it('posts read one after the other become one number, and a post marked unread comes back', () => {
    const mark = applied(NONE(C), { conference: C, read: [2, 1, 3, 5] });
    expect(mark).toEqual({ conference: C, upto: 3, read: [5], unread: [] });
    expect(isRead(applied(mark, { conference: C, unread: [2] }), 2)).toBe(false);
  });
  it('next unread goes on after the open post, then starts again from the first', () => {
    const mark = { conference: C, upto: 5, read: [6], unread: [2] };
    expect(nextUnreadIn(mark, 8, 2)).toBe(7);
    expect(nextUnreadIn(mark, 8, 8)).toBe(2);
    expect(nextUnreadIn({ ...mark, unread: [] }, 6, 6)).toBeNull();
  });
  it('the number of a post that was opened leaves, whatever comes after it', () => {
    for (const then of [{ all: 9 }, { unread: [4] }, { read: [5] }]) expect(joined({ conference: C, read: [4] }, { conference: C, ...then }).read, JSON.stringify(then)).toContain(4);
    expect(isRead(applied(NONE(C), joined({ conference: C, read: [4] }, { conference: C, unread: [4] })), 4)).toBe(false);
  });
  it('two changes that wait make one, and it does the same as both', () => {
    const start = { conference: C, upto: 2, read: [6], unread: [1] };
    for (const [a, b] of [[{ read: [3, 4] }, { unread: [4] }], [{ unread: [2] }, { all: 5 }], [{ all: 4 }, { unread: [3] }], [{ read: [9] }, { all: 6 }], [{ unread: [6] }, { read: [6] }]] as const) {
      const first = { conference: C, ...a }, then = { conference: C, ...b };
      // The same state can be written in two ways, so each post is compared.
      const one = applied(start, joined(first, then)), two = applied(applied(start, first), then), posts = Array.from({ length: 12 }, (_, i) => i + 1);
      expect(posts.map((n) => isRead(one, n)), JSON.stringify([a, b])).toEqual(posts.map((n) => isRead(two, n)));
      expect(unreadIn(one, 12)).toBe(unreadIn(two, 12));
    }
  });
});
