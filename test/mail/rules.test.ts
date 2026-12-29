// follows: proof
import { describe, expect, it } from 'vitest';
import type { Addressee } from '../../workers/bbs/src/shapes/base';
import { answerTitle, audience, cleanBody, DAY, forwardTitle, keyIn, onceEach, orderOf, quoted, timesOf, type Pace, type Source } from '../../workers/bbs/src/mail/rules';

const p = (id: string): Addressee => ({ kind: 'person', id, name: id }), names = (list: readonly Addressee[]) => list.map((a) => a.id);
describe('titles and quotes', () => {
  it('counts the answers: Re, then Re(2), then Re(3), whatever wrote the mark', () => {
    const one = answerTitle('Tides'), two = answerTitle(one), three = answerTitle(two);
    expect([one, two, three]).toEqual(['Re: Tides', 'Re(2): Tides', 'Re(3): Tides']);
    expect([answerTitle('RE : Re: Tides'), answerTitle('re(9): Tides'), answerTitle('Reef')]).toEqual(['Re(3): Tides', 'Re(10): Tides', 'Re: Reef']);
    expect(answerTitle('x'.repeat(200))).toHaveLength(200);
    expect(forwardTitle('Fwd: Tides')).toBe('Fwd: Tides');
  });
  it('quotes each line, and a quote again', () => expect(quoted('One\n\n> two\n')).toBe('> One\n>\n>> two'));
  it('a quote that is too long stops at a whole line and says so', () => {
    const text = quoted(Array.from({ length: 5000 }, () => 'y'.repeat(99)).join('\n'));
    expect(text.length).toBeLessThan(200_000);
    expect(text.split('\n').at(-1)).toBe('…');
    expect(new Set(text.split('\n').slice(0, -1).map((l) => l.length))).toEqual(new Set([101]));
    expect(quoted('z'.repeat(199_999)).split('\n').map((l) => l.length)).toEqual([198_000, 1]);
  });
  it('keeps the blanks of a text, and leaves out what no screen shows', () => expect(cleanBody('  a\r\nb\u202e\u0000  \n')).toBe('  a\nb  \n'));
});
describe('who gets an answer', () => {
  const base: Source = { parent: { kind: 'letter', id: 'l-1' }, from: { id: 'ann', name: 'ann' }, to: [p('me'), p('bob')], cc: [p('cy'), p('ann')], subject: '', body: '', at: 0, conference: null,
    mine: false };
  it('the sender alone, or everybody but me, and each one once', () => {
    expect(audience(base, 'sender', 'me')).toEqual({ to: [p('ann')], cc: [] });
    const all = audience(base, 'all', 'me');
    expect([names(all.to), names(all.cc)]).toEqual([['ann', 'bob'], ['cy']]);
  });
  it('a post: its author, its conference, or both', () => {
    const c: Addressee = { kind: 'conference', id: 'c-1', name: 'c' }, post = { ...base, to: [], cc: [], conference: c };
    expect((['sender', 'conference', 'all'] as const).map((to) => names(audience(post, to, 'me').to))).toEqual([['ann'], ['c-1'], ['c-1', 'ann']]);
  });
  it('my own letter: the people it went to, and nobody who left', () => {
    const mine = { ...base, from: { id: 'me', name: 'me' }, to: [p('bob'), p('')], mine: true };
    expect(names(audience(mine, 'sender', 'me').to)).toEqual(['bob']);
    expect(names(audience({ ...base, from: { id: null, name: '' } }, 'sender', 'me').to)).toEqual([]);
  });
  it('somebody in two lists stays in the first one', () => expect(onceEach([[p('a'), p('a')], [p('a'), p('b')], [p('b')]]).map(names)).toEqual([['a'], ['b'], []]));
});
describe('the orders and the pace', () => {
  it('a page key of another order is refused', () => {
    expect(keyIn('["ann",5,"l-1"]', orderOf({ sort: 'who' }))).toEqual(['ann', 5, 'l-1']);
    expect([keyIn('[5,"l-1"]', orderOf({ sort: 'who' })), keyIn('{', orderOf({})), keyIn('["a","b"]', orderOf({}))]).toEqual([null, null, null]);
  });
  const young = { posts: { burst: 2, seconds: 20 }, strangers: 2 }, none: Pace = { level: null, strangers: [] }, now = 1e12;
  it('one letter to many people counts once, and each conference counts', () => {
    const { due } = timesOf(none, [p('a'), p('b'), { kind: 'conference', id: 'c-1', name: '' }, { kind: 'conference', id: 'c-2', name: '' }], () => true, young, now);
    expect(due.map((d) => d - now)).toEqual([0, 0, 0, 20_000]);
  });
  it('the stranger past the count of the day leaves a day after the first one, and the next one a day after the second', () => {
    const { due, pace } = timesOf(none, ['a', 'b', 'c', 'd', 'e'].map(p), () => false, young, now);
    expect(due.map((d) => d - now)).toEqual([0, 0, DAY, DAY, 2 * DAY]);
    const again = timesOf({ ...pace, level: null }, [p('c'), p('friend')], (who) => who === 'friend', young, now + 5);
    expect(again.due.map((d) => d - now)).toEqual([DAY, 5]);
  });
});
