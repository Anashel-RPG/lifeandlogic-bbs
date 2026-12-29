// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { KEYS, layoutOf, WEIGHT, weightOf, WINDOWS } from '../../workers/bbs/src/desk/layout';
import { applied, folded, NOTHING, SINGLES } from '../../workers/bbs/src/desk/marks';
import { changeOf, settingsOf } from '../../workers/bbs/src/desk/settings';
import type { Mark } from '../../workers/bbs/src/shapes/desk';

const C = 'c-harbour';
const range = (from: number, to: number, by = 1) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);
/** The posts that this mark says are read, up to a number. */
function readIn({ upto, read, unread }: Mark, last: number): number[] {
  const ahead = new Set(read), back = new Set(unread);
  return range(1, last).filter((n) => (n <= upto ? !back.has(n) : ahead.has(n)));
}

describe('what is read', () => {
  it('one hundred thousand posts read one by one, in any order, stay one number', () => {
    let up = NOTHING(C), down = NOTHING(C);
    for (let n = 1; n <= 100_000; n += 1000) up = applied(up, { read: range(n, n + 999) });
    for (let n = 99_001; n > 0; n -= 1000) down = applied(down, { read: range(n, n + 999) });
    expect(up).toEqual({ conference: C, upto: 100_000, read: [], unread: [] });
    expect(down).toEqual(up);
  });
  it('the fold writes the same posts with fewer numbers', () => {
    const mark: Mark = { conference: C, upto: 3, read: range(5, 60).filter((n) => n % 7), unread: [2] }, made = folded(mark, 20);
    expect(made.read.length + made.unread.length).toBeLessThanOrEqual(20);
    expect(readIn(made, 80)).toEqual(readIn(mark, 80));
  });
  it('a mark never names more posts than its ceiling, and the newest flags are the ones that stay', () => {
    const made = applied(NOTHING(C), { read: range(2, 100_000, 2) }), last = made.unread.at(-1)!;
    expect(made.read.length + made.unread.length).toBeLessThanOrEqual(SINGLES);
    expect([last, made.upto + 1, made.read.at(-1)]).toEqual([made.upto - 1, made.read[0]! - 1, 100_000]);
    // Marked unread by hand, many times: the newest stay.
    const back = applied({ ...NOTHING(C), upto: 50 }, { unread: range(1, 40) }, 10);
    expect(back).toEqual({ conference: C, upto: 50, read: [], unread: range(31, 40) });
  });
  it('« all » clears what came before it and leaves a later flag alone', () => {
    expect(applied({ conference: C, upto: 9, read: [12], unread: [2, 8] }, { all: 5 })).toEqual({ conference: C, upto: 9, read: [12], unread: [8] });
    expect(applied({ conference: C, upto: 2, read: [6, 7], unread: [1] }, { all: 5 })).toEqual({ conference: C, upto: 7, read: [], unread: [] });
  });
});

describe('a layout', () => {
  const box = { rect: [10, 20, 300, 200], zoomed: false };
  it('there are nine keys, and a window comes back as it was', () => {
    expect(KEYS).toHaveLength(9);
    const whole = { mail: { ...box, zoomed: true, split: 120, open: 2, kind: 'mail', given: { id: 'x' }, small: true } };
    expect(layoutOf(whole)).toEqual(whole);
  });
  it('what is no window is left out, and the others stay', () => {
    const odd = { a: null, b: { rect: [1, 2, 3] }, c: { rect: [1, 2, 'x', 4] }, 'd e': box, ok: { ...box, extra: 'no', given: { id: 'x', n: 4 } } };
    expect(layoutOf(odd)).toEqual({ ok: { ...box, given: { id: 'x' } } });
    for (const nothing of [null, undefined, 4, 'x', [box]]) expect(layoutOf(nothing)).toEqual({});
  });
  it('over eighty windows, the closed ones leave first, the oldest place before the others', () => {
    const all = Object.fromEntries(range(1, 100).map((n) => [`w-${n}`, n <= 10 ? { ...box, open: n } : box])), made = Object.keys(layoutOf(all));
    expect(made).toHaveLength(WINDOWS);
    expect(made).toEqual([...range(1, 10), ...range(31, 100)].map((n) => `w-${n}`));
  });
  it('over sixteen thousand bytes, windows leave until it fits, and accents count for what they weigh', () => {
    const made = layoutOf(Object.fromEntries(range(1, 60).map((n) => [`w-${n}`, { ...box, open: n, kind: 'post', given: { id: 'é'.repeat(300) } }]))), count = Object.keys(made).length;
    expect(weightOf(made)).toBeLessThanOrEqual(WEIGHT);
    expect(weightOf(made)).toBeGreaterThan(WEIGHT - 800);
    expect(Object.keys(made)[0]).toBe(`w-${61 - count}`);
  });
});

describe('the settings', () => {
  it('a new member opens with two clicks, nothing plays, and nobody sees them', () => {
    const facts = { lang: 'fr', zone: 'America/Toronto' } as const;
    expect(settingsOf(undefined, facts)).toEqual({
      look: 'stripes', icons: 'workshop', lang: 'fr', remember: true, single: false,
      autoplay: false, ownLook: false, sound: false, textSize: 100, zone: 'America/Toronto', listed: false, online: false, chat: false, deskIcons: {},
    });
  });
  it('only what the shape names is read, and a wrong value names its field', () => {
    const came = { look: 'early', single: true, standing: 'member', deskIcons: { mail: 'airmail', bad: '../x', 'a b': 'help' } };
    expect(changeOf(came)).toEqual({ look: 'early', single: true, deskIcons: { mail: 'airmail' } });
    const wrong = { look: 'other', icons: 4, single: 'yes', zone: 'Nowhere/Land', textSize: 1000, deskIcons: 'x' };
    for (const [field, value] of Object.entries(wrong)) expect(() => changeOf({ [field]: value }), field).toThrow(expect.objectContaining({ word: 'BAD_REQUEST', why: field }));
  });
});
