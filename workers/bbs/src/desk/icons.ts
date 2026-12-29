// follows: rule, ceiling
// The places of the icons on one size of grid, as the page wrote them, with only what the shape names. What is over the ceiling is left out. No store and no clock here.
import { Refused } from '#hub-core/door/refusal';
import type { IconLayout, Square } from '../shapes/desk';

/** The twelve objects and two hundred shortcuts, with room to spare. */
export const ICONS = 300;
const SIZE = /^(?:[1-9]|[1-3]\d|40)x(?:[1-9]|[1-3]\d|40)$/, ITEM = /^(?:desk|shortcut|home):[\w-]{1,64}$/;
const isSquare = (value: unknown): value is Square => Array.isArray(value) && value.length === 2
  && value.every((n: unknown, i) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < (i ? 12_000 : 40));

export function placesOf(raw: unknown): IconLayout['places'] {
  const all = Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).filter((one): one is [string, Square] => ITEM.test(one[0]) && isSquare(one[1]));
  return Object.fromEntries(all.slice(0, ICONS));
}
export function iconsOf(raw: unknown): IconLayout {
  const { size, places } = (raw ?? {}) as Record<string, unknown>;
  if (typeof size !== 'string' || !SIZE.test(size)) throw new Refused('BAD_REQUEST', 'size');
  return { size, places: placesOf(places) };
}
