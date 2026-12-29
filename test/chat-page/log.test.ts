// follows: proof, rule
import { describe, expect, it } from 'vitest';
import type { PersonRef } from '../../workers/bbs/src/shapes/base';
import type { Line } from '../../workers/bbs/src/shapes/chat';
import { afterSending, cut, EMPTY, hereOf, inviteId, laid, newsIn, removed, restAfter, rowsOf, trimmed, type Own } from '../../workers/bbs/app/chat/log';

const anna: PersonRef = { id: 'p_anna', name: 'Anna Wells' }, mara: PersonRef = { id: 'p_mara', name: 'Mara Chen' }, jon: PersonRef = { id: 'p_jon', name: 'Jon Bell' };
const line = (n: number, who = mara, kind: Line['kind'] = 'said', at = n): Line => ({ n, id: kind === 'gone' ? '' : `l-${n}`, who, text: kind === 'said' ? `text ${n}` : '', at, kind });
const read = (log: Parameters<typeof rowsOf>[0], own: readonly Own[] = [], more: { blocked?: string[]; shown?: number[] } = {}) =>
  rowsOf(log, own, { me: anna, blocked: new Set(more.blocked), shown: new Set(more.shown), dayOf: (at) => (at < 1000 ? 'Monday' : 'Tuesday') });
const texts = (rows: ReturnType<typeof read>): string[] => rows.map((r) => (r.kind === 'line' ? r.text : r.kind));

describe('the lines of a room', () => {
  it('each line is there once and in the order of its number, whatever the order of arrival', () => {
    const log = laid(laid(laid(EMPTY, [line(3), line(1)]), [line(2), line(3)]), [line(1)]);
    expect(log.lines.map((l) => l.n)).toEqual([1, 2, 3]);
    expect(log.last).toBe(3);
  });
  it('a line that was removed loses its text and keeps its place', () => {
    const log = removed(laid(EMPTY, [line(1), line(2)]), 1);
    expect(texts(read(log))).toEqual(['gone', 'text 2']);
    expect(JSON.stringify(log)).not.toContain('text 1');
  });
  it('the board opens a folded line again, and it takes its old place', () => {
    const log = laid(removed(laid(EMPTY, [line(1), line(2)]), 1), [line(1)]);
    expect(texts(read(log))).toEqual(['text 1', 'text 2']);
  });
  it('older lines come before, and the end of a long talk stays', () => {
    const log = laid(laid(EMPTY, [line(50)], true), [line(48), line(49)], false);
    expect([log.lines.map((l) => l.n), log.last, log.more]).toEqual([[48, 49, 50], 50, false]);
    const long = laid(EMPTY, Array.from({ length: 16 }, (_, i) => line(i + 1)));
    expect([trimmed(long, 10).lines.map((l) => l.n), trimmed(long, 10).more, trimmed(long, 11).lines.length]).toEqual([[7, 8, 9, 10, 11, 12, 13, 14, 15, 16], true, 16]);
  });
});
describe('what a person reads', () => {
  it('the lines of a blocked person are folded in one row that does not contain their words', () => {
    const log = laid(EMPTY, [line(1, jon), line(2), line(3), line(4, jon)]), rows = read(log, [], { blocked: ['p_mara'] });
    expect(texts(rows)).toEqual(['text 1', 'hidden', 'text 4']);
    expect(JSON.stringify(rows)).not.toContain('text 2');
    expect(texts(read(log, [], { blocked: ['p_mara'], shown: [2, 3] }))).toEqual(['text 1', 'text 2', 'text 3', 'text 4']);
  });
  it('my line shows at once at the end, and the line of the room takes its place', () => {
    const own = [{ id: 'l-3', text: 'mine', at: 3, slow: true }], log = laid(EMPTY, [line(1), line(2)]);
    expect(read(log, own).at(-1)).toMatchObject({ key: 'l-3', n: null, waits: true, mine: true });
    const said = read(laid(log, [line(3, anna)]), own);
    expect(said.filter((r) => r.key === 'l-3')).toHaveLength(1);
    expect(said.at(-1)).toMatchObject({ n: 3, waits: false, mine: true });
  });
  it('comings and goings that follow each other make one row, with the last word for each person', () => {
    const rows = read(laid(EMPTY, [line(1, mara, 'came'), line(2, jon, 'came'), line(3, mara, 'left'), line(4, anna, 'came'), line(5)]));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ kind: 'moves', came: [jon], left: [mara] });
  });
  it('a new day has its own row, and the first day has none', () => {
    expect(texts(read(laid(EMPTY, [line(1), line(2, mara, 'said', 2000), line(3, mara, 'said', 2001)])))).toEqual(['text 1', 'day', 'text 2', 'text 3']);
  });
  it('the count of new lines leaves out mine, those of a blocked person and those that were there', () => {
    const log = laid(EMPTY, [line(1), line(2)]);
    expect(newsIn([line(2), line(3), line(4, anna), line(5, jon), line(6, jon, 'came')], log, 'p_anna', new Set(['p_jon']))).toBe(1);
  });
  it('each person is there once, and I come first', () => {
    expect(hereOf([jon, mara, anna, jon], 'p_mara')).toEqual([mara, anna, jon]);
  });
});
describe('a line on its way', () => {
  it('a line that the board asked to wait leaves again, and a refused one comes back to the person', () => {
    expect(afterSending({ kind: 'offline', code: 'OFFLINE' }, 40)).toBe('again');
    expect(afterSending({ kind: 'slow', code: 'TIMEOUT' }, 40)).toBe('again');
    expect(afterSending({ kind: 'refused', code: 'WAIT' }, 40)).toBe('again');
    expect(afterSending({ kind: 'refused', code: 'CLOSED' }, 1)).toBe('back');
    expect([afterSending({ kind: 'fault', code: 'TRY_AGAIN' }, 5), afterSending({ kind: 'fault', code: 'TRY_AGAIN' }, 6)]).toEqual(['again', 'back']);
  });
  it('« Invite » pressed again for the same people is the same act, and after a refusal it is another one', () => {
    let made = 0;
    const same = inviteId(() => `id-${++made}`);
    expect([same.of(['p_jon', 'p_mara']), same.of(['p_mara', 'p_jon'])]).toEqual(['id-1', 'id-1']);
    expect([same.of(['p_mara']), same.of(['p_mara'])]).toEqual(['id-2', 'id-2']);
    same.refused();
    expect(same.of(['p_mara'])).toBe('id-3');
  });
  it('the rest grows at each failure, and stops at half a minute', () => { expect([1, 2, 3, 9].map(restAfter)).toEqual([1000, 2000, 4000, 30_000]); });
  it('a long text leaves in lines that lose no word', () => {
    expect(cut('  one two three  ', 7)).toEqual(['one two', 'three']);
    expect(cut('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
    expect(cut('   ', 4)).toEqual([]);
  });
});
