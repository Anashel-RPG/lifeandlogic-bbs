// follows: proof
import { describe, expect, it } from 'vitest';
import { FELL, lineOf, pace, SILENT, standOf, without, type About, type Kept } from '../../workers/bbs/src/chat/rule';
import type { Level } from '../../workers/bbs/src/bucket';

const TALK = { burst: 5, seconds: 1 }, row: Kept = { n: 4, id: 'line-0001', who: 'p_1', name: 'Alma', text: 'Hello', at: 9, kind: 'said', shut: null };

describe('the pace of one person', () => {
  it('five lines go at once, then the page waits one second a line, and a caller that never waits is stopped', () => {
    let level: Level | null = null;
    const waits: (number | null)[] = [];
    for (let i = 0; i < 12; i++) { const turn = pace(level, TALK, 1000); waits.push(turn?.wait ?? null); level = turn?.level ?? level; }
    expect(waits).toEqual([0, 0, 0, 0, 1000, 2000, 3000, 4000, 5000, 6000, null, null]);
    // The page that waits what it was told is never stopped.
    level = null; let now = 0;
    for (let i = 0; i < 40; i++) { const turn = pace(level, TALK, now); expect(turn?.wait).toBeLessThanOrEqual(1000); level = turn!.level; now += turn!.wait; }
  });
});
describe('who is there', () => {
  it('stays while one of their lines gives a sign, and leaves when every line is silent', () => {
    expect(standOf({ beats: [0, 20_000], opened: [], leaves: null }, 40_000)).toEqual({ gone: false, look: 20_000 + SILENT, leaves: null });
    expect(standOf({ beats: [0], opened: [], leaves: null }, SILENT)).toMatchObject({ gone: true });
    expect(standOf({ beats: [0], opened: [], leaves: null }, SILENT - 1)).toMatchObject({ gone: false, look: SILENT });
  });
  it('keeps the place of a line that fell until its time, also when nobody told that it fell', () => {
    expect(standOf({ beats: [], opened: [], leaves: 5000 }, 4999)).toEqual({ gone: false, look: 5000, leaves: 5000 });
    expect(standOf({ beats: [], opened: [], leaves: 5000 }, 5000)).toMatchObject({ gone: true });
    expect(standOf({ beats: [], opened: [], leaves: null }, 1000)).toEqual({ gone: false, look: 1000 + FELL, leaves: 1000 + FELL });
  });
  it('an opened line is no sign of life: it never makes a place last longer', () => {
    expect(standOf({ beats: [], opened: [9000], leaves: 10_000 }, 10_000)).toMatchObject({ gone: true });
    expect(standOf({ beats: [0], opened: [SILENT - 1], leaves: null }, SILENT)).toMatchObject({ gone: true });
    expect(standOf({ beats: [], opened: [0], leaves: null }, 1000)).toMatchObject({ gone: false, look: SILENT });
    expect(standOf({ beats: [9500], opened: [9000], leaves: 10_000 }, 10_000)).toMatchObject({ gone: false, leaves: null });
  });
});
describe('a room whose maker leaves the board', () => {
  const room: About = { name: 'Garden', about: 'Dana wrote this', hidden: true, by: { id: 'p_1', name: 'Dana' }, ours: false, made: 9 };
  it('loses their text and their name, keeps its own name, and changes for nobody else', () => {
    expect(without(room, 'p_1')).toEqual({ ...room, about: '', by: { id: null, name: 'Former member' } });
    expect(without(room, 'p_2')).toBe(room);
    const board: About = { ...room, ours: true, by: { id: null, name: 'The Test Board' } };
    expect(without(board, 'p_1')).toBe(board);
    // Written by the release before this one, when only the name left. The next visit takes the text, once.
    const old = without({ ...room, by: { id: null, name: '' } }, 'p_1');
    expect(old).toMatchObject({ name: 'Garden', about: '' });
    expect(without(old, 'p_1')).toBe(old);
  });
});
describe('what a line shows', () => {
  it('a line that was taken away keeps its number and nothing else', () => {
    expect(lineOf(row)).toEqual({ n: 4, id: 'line-0001', who: { id: 'p_1', name: 'Alma' }, text: 'Hello', at: 9, kind: 'said' });
    for (const shut of ['fold', 'remove', 'seal']) expect(JSON.stringify(lineOf({ ...row, shut }))).not.toMatch(/Hello|Alma|p_1|line-0001/);
    expect(lineOf({ ...row, who: null, name: '', text: '', kind: 'gone' })).toMatchObject({ n: 4, text: '', kind: 'gone', who: { id: null } });
  });
});
