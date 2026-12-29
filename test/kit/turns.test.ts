// follows: proof, rule
import { describe, expect, it } from 'vitest';
import type { Draft } from '../../workers/bbs/src/shapes/mail';
import { added, after, comeback, first, isMore, onlyHere, owedOf, settled, shelved, spread, stillWaiting, TRIES, waitingFor, type Waiting } from '../../workers/bbs/app/kit/turns';

const draft = (id: string, subject = id): Draft => ({ id, rev: 1, to: [{ kind: 'person', id: 'p-mara', name: 'Mara Chen' }], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject,
  body: 'Clear to the west.', files: [], parent: null, priority: 'normal', at: 1 });
const row = (...ids: string[]): readonly Waiting[] => ids.reduce<readonly Waiting[]>((all, id, i) => added(all, waitingFor(draft(id), 100 + i)), []);

describe('the messages that wait', () => {
  it('they leave in the order in which the person pressed Send', () => {
    let now = row('a', 'b', 'c');
    const left: string[] = [];
    for (let one = first(now); one; one = first(now)) { left.push(one.id); now = settled(now, one.id, after(one, null)); }
    expect(left).toEqual(['a', 'b', 'c']);
  });
  it('the same message pressed twice stays one, in its place, with its last text', () => {
    const now = added(row('a', 'b'), waitingFor(draft('a', 'New title'), 900));
    expect(now.map((w) => [w.id, w.title, w.at])).toEqual([['a', 'New title', 100], ['b', 'b', 101]]);
  });
  it('without an answer the first one keeps its place, and nothing passes it', () => {
    const now = row('a', 'b'), one = first(now)!;
    for (const kind of ['offline', 'slow'] as const) expect(after(one, { kind, code: '' })).toBe('again');
    expect(after(one, { kind: 'refused', code: 'WAIT' })).toBe('again');
    expect(after(one, { kind: 'refused', code: 'SIGN_IN' })).toBe('again');
    expect(first(settled(now, 'a', 'again'))?.id).toBe('a');
  });
  it('a refused one comes back with its reason and its text, and the next one leaves', () => {
    const now = row('a', 'b'), how = after(first(now)!, { kind: 'refused', code: 'CLOSED' }), next = settled(now, 'a', how, 'reader');
    expect(how).toBe('returned');
    expect(next[0]).toMatchObject({ id: 'a', state: 'returned', why: 'reader', draft: { body: 'Clear to the west.' } });
    expect(first(next)?.id).toBe('b');
    expect(stillWaiting(next)).toBe(1);
  });
  it('a service that always fails on one message ends by giving it back', () => {
    let now = row('a', 'b');
    for (let n = 1; n < TRIES; n++) { const how = after(first(now)!, { kind: 'fault', code: 'TRY_AGAIN' }); expect(how).toBe('again'); now = settled(now, 'a', how, '', true); }
    expect(after(first(now)!, { kind: 'fault', code: 'TRY_AGAIN' })).toBe('returned');
  });
});

describe('what has not left this device', () => {
  it('a message that the browser refused to keep is only in this page, until it leaves', () => {
    const before = row('a', 'b'), now = shelved(shelved(before, 'a', false), 'b', true);
    expect([onlyHere(before), onlyHere(now), onlyHere(settled(now, 'a', 'gone'))]).toEqual([0, 1, 0]);
  });
  it('a message that is in the page and on the shelf is counted once', () => {
    expect(owedOf([{ id: 'b' }, { id: 'c' }, ...row('a', 'b')], 2)).toEqual({ messages: 3, drafts: 2 });
  });
  it('a sign-out asks once, and asks again only when there is more than what was told', () => {
    const owed = (messages: number, drafts: number) => ({ messages, drafts }), told = owed(1, 1);
    expect([isMore(owed(0, 0)), isMore(owed(0, 1)), isMore(owed(1, 0))]).toEqual([false, true, true]);
    expect([isMore(owed(1, 1), told), isMore(owed(0, 1), told), isMore(owed(1, 2), told), isMore(owed(2, 0), told)]).toEqual([false, false, true, true]);
  });
});

describe('what the whole board hears at once', () => {
  it('the wait grows with the size of the board, and a small one answers within a second', () => {
    expect([0, 12, 2_500].map((here) => spread(here, 1))).toEqual([500, 500, 500]);
    expect([25_000, 100_000, 1_000_000].map((here) => spread(here, 1))).toEqual([5_000, 20_000, 20_000]);
    expect(spread(undefined, 1)).toBe(3_000);
  });
  it('after a cut, 100,000 lines come back over 30 seconds, at most 210 a second for each lobby, and a small board as before', () => {
    expect([0, 100, 1_000].map((here) => comeback(here, 1))).toEqual([0, 30, 300]);
    expect([100_000, 1_000_000].map((here) => comeback(here, 1))).toEqual([30_000, 30_000]);
    expect(comeback(undefined, 1)).toBe(10_000);
    const seconds = Array.from({ length: 40 }, () => 0), many = 100_000;
    // The library adds one to four seconds of its own.
    for (let i = 0; i < many; i++) seconds[Math.floor((comeback(many, i / many) + 1_000 + ((i * 7_919) % 3_000)) / 1_000)]! += 1 / 16;
    expect(Math.max(...seconds)).toBeLessThanOrEqual(210);
  });
  it('100,000 pages leave 5,000 at most in each second', () => {
    const seconds = new Map<number, number>(), many = 100_000;
    for (let i = 0; i < many; i++) { const at = Math.floor(spread(many, i / many) / 1_000); seconds.set(at, (seconds.get(at) ?? 0) + 1); }
    expect(seconds.size).toBe(20);
    expect(Math.max(...seconds.values())).toBeLessThanOrEqual(5_001);
  });
});
