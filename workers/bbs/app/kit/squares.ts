// follows: simple, rule
// Where each icon stands on a grid of squares, on the size of grid that was arranged and on every other one. No page and no clock here.
import type { IconLayout, Square } from '../../src/shapes/desk';

export interface Size { readonly cols: number; readonly rows: number }
export type Places = Readonly<Record<string, Square>>;
/** A grid that is drawn. More icons than squares make more pages, of `rows` lines each. */
export interface Fitted extends Size { readonly places: Places; readonly pages: number }

/** The width and the height of one square: first with air, then tight. */
const AIR = [92, 88] as const, TIGHT = [72, 74] as const;
const between = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));
export const nameOf = ({ cols, rows }: Size): string => `${cols}x${rows}`;
export function sizeFrom(name: string): Size | null {
  const [, cols, rows] = /^(\d{1,2})x(\d{1,2})$/.exec(name) ?? [];
  return Number(cols) > 0 && Number(rows) > 0 ? { cols: Number(cols), rows: Number(rows) } : null;
}
const NONE: ReadonlySet<string> = new Set();
const keyOf = ([col, row]: Square): string => `${col}.${row}`;
const inOrder = ([a, b]: Square, [c, d]: Square): number => b - d || a - c;

/** The free square that is nearest. Two at the same distance: the higher one, then the one at the left. */
function nearestFree(taken: ReadonlySet<string>, [col, row]: Square, { cols, rows }: Size): Square {
  let best: Square | null = null, least = Infinity;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const far = (c - col) ** 2 + (r - row) ** 2;
    if (far < least && !taken.has(keyOf([c, r]))) { best = [c, r]; least = far; }
  }
  return best ?? [col, row];
}

/** The free square that comes first: down the right side, or down the left one, then the next column. It moves nothing. */
function nextFree(taken: ReadonlySet<string>, { cols, rows }: Size, pages: number, left: boolean): Square {
  for (let page = 0; page < pages; page++) for (let n = 0; n < cols; n++) {
    const c = left ? n : cols - 1 - n;
    for (let r = page * rows; r < (page + 1) * rows; r++) if (!taken.has(keyOf([c, r]))) return [c, r];
  }
  return [0, rows * pages];
}

/** From one side of a grid to the same side of another: what stands at the right stays at the right, and the middle stays in the middle. */
const sideways = (at: number, from: number, to: number): number => {
  const middle = (from - 1) / 2;
  return between(from === to ? at : at === middle ? Math.round((to - 1) / 2) : at < middle ? at : to - (from - at), 0, to - 1);
};

/**
 * The places of `from` on the grid `to`, as near as possible to where the hand put them. Every item has one square, no square has two, and the same question gives the same answer.
 * A thing with no place takes a free square, and moves nothing. Those of `left` look for theirs from the left side.
 */
export function fit(items: readonly string[], from: Size, places: Places, to: Size, left: ReadonlySet<string> = NONE): Fitted {
  const pages = Math.max(1, Math.ceil(items.length / (to.cols * to.rows))), whole: Size = { cols: to.cols, rows: to.rows * pages }, taken = new Set<string>(), out: Record<string, Square> = {};
  const put = (item: string, square: Square): void => { taken.add(keyOf(square)); out[item] = square; };
  const known = items.flatMap((item) => (Object.hasOwn(places, item) ? [{ item, was: places[item]! }] : []));
  // What is nearest to a corner sits first: it is what the eye remembers.
  const corner = ([c, r]: Square): number => Math.min(c, Math.abs(from.cols - 1 - c)) + Math.min(r, Math.abs(from.rows - 1 - r));
  for (const { item, was } of known.sort((a, b) => corner(a.was) - corner(b.was) || inOrder(a.was, b.was) || (a.item < b.item ? -1 : 1))) {
    const [c, r] = was, there: Square = [sideways(c, from.cols, to.cols), r < from.rows ? sideways(r, from.rows, to.rows) : between(r, 0, whole.rows - 1)];
    put(item, taken.has(keyOf(there)) ? nearestFree(taken, there, whole) : there);
  }
  for (const item of items) if (!Object.hasOwn(out, item)) put(item, nextFree(taken, to, pages, left.has(item)));
  return { ...to, places: out, pages };
}

/** The saved grid that looks most like this one. Two at the same distance: the one arranged last, which stands first in the list. */
export function likest(saved: readonly IconLayout[], to: Size): { readonly size: Size; readonly places: Places } | null {
  let best: { size: Size; places: Places } | null = null, least = Infinity;
  for (const { size: name, places } of saved) {
    const size = sizeFrom(name); if (!size) continue;
    const far = Math.abs(Math.log(size.cols / to.cols)) + Math.abs(Math.log(size.rows / to.rows));
    if (far < least) { best = { size, places }; least = far; }
  }
  return best;
}

/** What the background gives, in pixels. */
export interface Room { readonly width: number; readonly height: number }
/** The grid for this room: squares with air, then tight ones when they are too few. */
export function sizeFor({ width, height }: Room, n: number): Size {
  const cut = ([w, t]: readonly [number, number]): Size => ({ cols: between(Math.floor(width / w), 2, 40), rows: between(Math.floor(height / t), 1, 40) }), airy = cut(AIR);
  return airy.cols * airy.rows >= n ? airy : cut(TIGHT);
}

/** Everything together: the places to draw now, for this room. `kept`: this very size was arranged by hand. Nobody arranged anything: every icon takes the next free square. */
export function arranged(items: readonly string[], room: Room, saved: readonly IconLayout[], left: ReadonlySet<string> = NONE): Fitted & { readonly kept: boolean } {
  const to = sizeFor(room, items.length), own = saved.find(({ size }) => size === nameOf(to)), like = own ? { size: to, places: own.places } : likest(saved, to);
  return { ...fit(items, like?.size ?? to, like?.places ?? {}, to, left), kept: Boolean(own) };
}

/** One icon goes to a square. The one that was there takes the nearest free one. */
export function moved({ places, cols, rows, pages }: Fitted, item: string, to: Square): Places {
  const goes: Square = [between(to[0], 0, cols - 1), between(to[1], 0, rows * pages - 1)], had = Object.entries(places).find(([one, at]) => one !== item && keyOf(at) === keyOf(goes))?.[0];
  if (!had) return { ...places, [item]: goes };
  const taken = new Set(Object.entries(places).filter(([one]) => one !== item && one !== had).map(([, at]) => keyOf(at)));
  taken.add(keyOf(goes));
  return { ...places, [item]: goes, [had]: nearestFree(taken, goes, { cols, rows: rows * pages }) };
}

const WAYS: Readonly<Record<string, Square>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
export const wayOf = (key: string): Square | null => WAYS[key] ?? null;
/** The icon that an arrow finds from this one: the nearest in that direction, and one on the same line before the others. */
export function toward(places: Places, item: string, key: string): string | null {
  const way = wayOf(key), from = places[item]; if (!way || !from) return null;
  let best: string | null = null, least = Infinity;
  for (const [one, at] of Object.entries(places)) {
    const [dx, dy] = [at[0] - from[0], at[1] - from[1]], ahead = dx * way[0] + dy * way[1], aside = Math.abs(dx * way[1]) + Math.abs(dy * way[0]), far = ahead + aside * 3;
    if (ahead > 0 && far < least) { best = one; least = far; }
  }
  return best;
}
/** The order of the screen, for the keys and for a screen reader. */
export const read = (places: Places): readonly string[] => Object.keys(places).sort((a, b) => inOrder(places[a]!, places[b]!));
