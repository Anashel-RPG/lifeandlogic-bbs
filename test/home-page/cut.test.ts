// follows: proof
import { expect, it } from 'vitest';
import { cutOf, WIDE } from '../../workers/bbs/app/home/cut';

it('keeps the middle of a picture, three wide for two high, and makes no small one larger', () => {
  expect(cutOf(3000, 2000)).toEqual({ x: 0, y: 0, wide: 3000, high: 2000, to: [WIDE, 1024] });
  expect(cutOf(2400, 2000)).toEqual({ x: 0, y: 200, wide: 2400, high: 1600, to: [WIDE, 1024] });
  expect(cutOf(4000, 1000)).toEqual({ x: 1250, y: 0, wide: 1500, high: 1000, to: [1500, 1000] });
  expect(cutOf(300, 100).to).toEqual([150, 100]);
  for (const [w, h] of [[1, 1], [1, 5000], [5000, 1]] as const) { const { x, y, wide, high, to } = cutOf(w, h); expect(Math.min(x, y, wide, high) >= 0 && x + wide <= w && y + high <= h && Math.min(...to) >= 1).toBe(true); }
});
