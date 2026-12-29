// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { arranged, fit, likest, moved, read, sizeFor, toward, type Places, type Size } from '../../workers/bbs/app/kit/squares';
import type { IconLayout } from '../../workers/bbs/src/shapes/desk';

const names = (n: number): string[] => Array.from({ length: n }, (_, i) => `desk:${String(i).padStart(3, '0')}`), size = (cols: number, rows: number): Size => ({ cols, rows });
const squares = (places: Places): string[] => Object.values(places).map(([c, r]) => `${c}.${r}`);
const room = { width: 680, height: 300 } as const;

describe('icons on a grid', () => {
  it('nobody arranged anything: down the right side, then the next column, and a new icon moves none of the others', () => {
    expect(squares(arranged(names(5), room, []).places)).toEqual(['6.0', '6.1', '6.2', '5.0', '5.1']);
    expect(squares(arranged(names(6), room, []).places)).toEqual([...squares(arranged(names(5), room, []).places), '5.2']);
    expect(new Set(squares(arranged(names(21), room, []).places)).size).toBe(21);
  });
  it('those of the left begin down the left side, and move nothing that a hand placed', () => {
    const left = new Set(['desk:000', 'desk:001', 'desk:002']);
    expect(squares(arranged(names(5), room, [], left).places)).toEqual(['0.0', '0.1', '0.2', '6.0', '6.1']);
    const placed = arranged(['desk:000', 'desk:001', 'x'], room, [{ size: '7x3', places: { x: [0, 1] } }], left).places;
    expect(placed).toEqual({ x: [0, 1], 'desk:000': [0, 0], 'desk:001': [0, 2] });
  });
  it('what stands at the right stays at the right, at the bottom at the bottom, and in the middle in the middle', () => {
    const places: Places = { a: [0, 0], b: [8, 0], c: [0, 4], d: [8, 4], e: [4, 2] };
    expect(fit(['a', 'b', 'c', 'd', 'e'], size(9, 5), places, size(5, 3)).places).toEqual({ a: [0, 0], b: [4, 0], c: [0, 2], d: [4, 2], e: [2, 1] });
    expect(fit(['a', 'b', 'c', 'd', 'e'], size(9, 5), places, size(15, 9)).places).toEqual({ a: [0, 0], b: [14, 0], c: [0, 8], d: [14, 8], e: [7, 4] });
  });
  it('on every size, each icon has one square inside the grid, no square has two, and the same question gives the same answer', () => {
    let seed = 7;
    const dice = (n: number): number => (seed = (seed * 48271) % 2147483647) % n;
    for (let turn = 0; turn < 300; turn++) {
      const n = 1 + dice(40), items = names(n), from = size(2 + dice(12), 1 + dice(8)), to = size(2 + dice(12), 1 + dice(8)), places: Record<string, [number, number]> = {};
      for (const item of items) if (dice(4)) places[item] = [dice(from.cols), dice(from.rows)];
      const got = fit(items, from, places, to), all = squares(got.places);
      expect(new Set(all).size).toBe(n);
      expect(Object.keys(got.places).sort()).toEqual([...items].sort());
      for (const [c, r] of Object.values(got.places)) expect(c >= 0 && c < to.cols && r >= 0 && r < to.rows * got.pages).toBe(true);
      expect(fit([...items].reverse(), from, places, to).places).toEqual(Object.keys(places).length === n ? got.places : expect.anything());
    }
  });
  it('the size that was arranged comes back exactly, and a new icon moves none of the others', () => {
    const places: Places = { a: [6, 2], b: [3, 1], c: [0, 0] }, saved: IconLayout[] = [{ size: '7x3', places }];
    expect(arranged(['a', 'b', 'c'], room, saved)).toMatchObject({ cols: 7, rows: 3, places, kept: true });
    // Another screen was arranged since, and stands first.
    expect(arranged(['a', 'b', 'c'], room, [{ size: '4x9', places: { a: [0, 0], b: [1, 1], c: [2, 2] } }, ...saved]).places).toEqual(places);
    const more = arranged(['a', 'b', 'c', 'd'], room, saved);
    expect(more.places).toEqual({ ...places, d: [6, 0] });
  });
  it('another screen starts from the size that looks most like it, and is not said to be arranged by hand', () => {
    const saved: IconLayout[] = [{ size: '20x8', places: { a: [19, 7] } }, { size: '7x3', places: { a: [6, 0] } }];
    expect(likest(saved, size(6, 3))?.size).toEqual(size(7, 3));
    expect(likest([{ size: 'odd', places: {} }], size(6, 3))).toBe(null);
    expect(arranged(['a'], { ...room, width: 560 }, saved)).toMatchObject({ cols: 6, kept: false, places: { a: [5, 0] } });
  });
  it('too many icons: the squares tighten first, then pages come, and nothing is lost', () => {
    expect(sizeFor(room, 21)).toEqual(size(7, 3));
    expect(sizeFor(room, 25)).toEqual(size(9, 4));
    expect(arranged(names(100), room, [])).toMatchObject({ cols: 9, rows: 4, pages: 3 });
    expect(sizeFor({ width: 40, height: 20 }, 3)).toEqual(size(2, 1));
  });
  it('one that lands on another takes its square, and the other goes to the nearest free one', () => {
    const now = { ...size(3, 2), pages: 1, places: { a: [0, 0], b: [1, 0], c: [2, 0] } as Places };
    expect(moved(now, 'a', [1, 0])).toEqual({ a: [1, 0], b: [0, 0], c: [2, 0] });
    expect(moved(now, 'a', [2, 1])).toEqual({ a: [2, 1], b: [1, 0], c: [2, 0] });
    expect(moved(now, 'a', [9, 9])).toMatchObject({ a: [2, 1] });
  });
  it('an arrow finds the nearest icon in its direction, and none past the last one', () => {
    const places: Places = { a: [0, 0], b: [4, 0], c: [1, 2], d: [6, 2] };
    expect([toward(places, 'a', 'ArrowRight'), toward(places, 'a', 'ArrowDown'), toward(places, 'b', 'ArrowRight'), toward(places, 'a', 'ArrowUp'), toward(places, 'd', 'ArrowLeft')]).toEqual(['b', 'c', 'd', null, 'c']);
    expect(read(places)).toEqual(['a', 'b', 'c', 'd']);
  });
});
