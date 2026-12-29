// follows: proof
// The comparison of the pictures: no tolerance, and an explanation covers its own rectangle alone.
import { describe, expect, it } from 'vitest';
import { compare, faultsOf, MOST, mostOf, reasonsFor, redrawnOf, type Picture } from '../../tools/pixel/compare.mjs';
import reasons from '../../tools/pixel/reasons.json';

const SCENES = ['desktop', 'splash', 'login', 'mail', 'read', 'compose', 'board', 'harbor', 'chat', 'directory', 'files', 'picture', 'movie', 'sound', 'settings', 'icons',
  'profile', 'search', 'history', 'access', 'calendar', 'session', 'offline', 'help'];
const picture = (change: readonly [x: number, y: number, by: number][] = []): Picture => {
  const data = new Uint8Array(10 * 8 * 4).fill(200);
  for (const [x, y, by] of change) data[(y * 10 + x) * 4 + 1] = 200 + by;
  return { width: 10, height: 8, data };
};

describe('two pictures', () => {
  it('the same picture has no different pixel', () => { expect(compare(picture(), picture())).toMatchObject({ different: 0, outside: 0, box: null }); });
  it('one level of one colour is a different pixel, and the tool says where', () => {
    expect(compare(picture(), picture([[3, 2, 1], [7, 5, 1]]))).toMatchObject({ different: 2, outside: 2, box: [3, 2, 7, 5] });
  });
  it('a rectangle explains what is inside it, and nothing beside it', () => {
    expect(compare(picture(), picture([[3, 2, 9], [4, 2, 9]]), [[3, 2, 1, 1]])).toMatchObject({ different: 2, outside: 1, covered: 1 / 80, idle: [] });
  });
  it('a rectangle that explains nothing is told', () => { expect(compare(picture(), picture(), [[0, 0, 2, 2]]).idle).toEqual([[0, 0, 2, 2]]); });
  it('two sizes are never compared', () => { expect(() => compare(picture(), { width: 5, height: 16, data: new Uint8Array(320) })).toThrow('10 × 8'); });
});

describe('the list of the explained differences', () => {
  const line = { scene: 'mail', look: 'early', rect: [0, 0, 5, 5] as const, kind: 'field', reason: 'the clock of the reader' };
  it('a line speaks of its own scene and its own look', () => {
    expect(reasonsFor([line], 'mail', 'early')).toHaveLength(1);
    expect([...reasonsFor([line], 'mail', 'office'), ...reasonsFor([line], 'board', 'early')]).toEqual([]);
    expect(reasonsFor([{ ...line, scene: '*', look: '*' }], 'board', 'office')).toHaveLength(1);
  });
  it('a line with no reason, no such scene or a rectangle out of the picture is refused', () => {
    const wrong = [{ ...line, reason: '' }, { ...line, scene: 'attic' }, { ...line, look: 'other' }, { ...line, rect: [0, 0, 961, 5] }, { ...line, rect: [0, 0, 0, 5] }];
    expect(faultsOf([line], ['mail'], ['early'], [960, 680])).toEqual([]);
    for (const one of wrong) expect(faultsOf([one], ['mail'], ['early'], [960, 680]), JSON.stringify(one)).toHaveLength(1);
  });
  it('a difference is an act, a field or a name, or a picture that is not ours, and nothing else', () => {
    const judged = (kind?: string): string[] => faultsOf([{ ...line, kind }], ['mail'], ['early'], [960, 680]);
    for (const kind of ['act', 'field', 'name', 'not ours', 'first frame']) expect(judged(kind), kind).toEqual([]);
    for (const kind of [undefined, '', 'smoothing']) expect(judged(kind), kind).toHaveLength(1);
  });
  it('a scene has its own figure only on a line that names it, says why and stays at 50 %', () => {
    const own = { scene: 'mail', most: 0.5, why: 'our own drawing fills the window' };
    expect(faultsOf([own], ['mail'], ['early'], [960, 680])).toEqual([]);
    expect([mostOf([line, own], 'mail'), mostOf([line, own], 'board')]).toEqual([0.5, MOST]);
    expect(reasonsFor([line, own], 'mail', 'early')).toEqual([line]);
    const wrong = [{ ...own, scene: '*' }, { ...own, most: 0.51 }, { ...own, most: 0.2 }, { ...own, why: '' }, { ...own, rect: [0, 0, 5, 5] }];
    for (const one of wrong) expect(faultsOf([one], ['mail'], ['early'], [960, 680]), JSON.stringify(one)).toHaveLength(1);
  });
  it('a window that was drawn again has its day, its reason and nothing else that explains it', () => {
    const again = { scene: 'mail', redrawn: '2026-12-26', why: 'the message opens beside the list' };
    expect(faultsOf([again, { ...line, scene: '*' }], ['mail'], ['early'], [960, 680])).toEqual([]);
    expect([redrawnOf([line, again], 'mail'), redrawnOf([line, again], 'board')]).toEqual([again, null]);
    expect(reasonsFor([line, again], 'mail', 'early')).toEqual([line]);
    const wrong = [{ ...again, scene: '*' }, { ...again, redrawn: 'yesterday' }, { ...again, why: '' }, { ...again, rect: [0, 0, 5, 5] }];
    for (const one of wrong) expect(faultsOf([one], ['mail'], ['early'], [960, 680]), JSON.stringify(one)).toHaveLength(1);
    expect(faultsOf([again, line], ['mail'], ['early'], [960, 680])).toHaveLength(1);
  });
  it('the list of the repository holds no wrong line', () => {
    expect(faultsOf(reasons, SCENES, ['stripes', 'office', 'early'], [960, 680])).toEqual([]);
  });
});
