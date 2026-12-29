// follows: rule, ceiling
// The windows of one look on one size of screen. What is over the ceiling is left out, and the page is never refused. No store and no clock here.
import { LOOKS } from '../shapes/base';
import type { Box, Layout } from '../shapes/desk';

export const WINDOWS = 80, WEIGHT = 16_384;
const SIZES = ['wide', 'tablet', 'phone'];
/** The nine keys: three looks, three sizes of screen. */
export const KEYS: readonly string[] = LOOKS.flatMap((look) => SIZES.map((size) => `${look}-${size}`));

/** The numbers of the members that a stored text holds, each one once. */
export const numbersIn = (text: string): readonly string[] => [...new Set(text.match(/p_[0-9a-f]{32}/g))];

const KEY = /^[\w-]{1,160}$/, FAR = 20_000;
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const near = (value: number, least = -FAR): number => Math.max(least, Math.min(FAR, Math.round(value)));

/** One window as the page wrote it, with only what the shape names. Null when it has no place. */
function boxOf(raw: unknown): Box | null {
  const { rect, zoomed, split, open, kind, given, small } = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(isNumber)) return null;
  const [left, top, width, height] = rect as [number, number, number, number];
  const pairs = given && typeof given === 'object' ? Object.entries(given) : [];
  // The report of a line gives the name of its author without their number, so nobody could take it out once they left.
  const ofLine = kind === 'report' && (given as { kind?: unknown } | undefined)?.kind === 'line';
  const words = pairs.filter(([name, text]) => !(ofLine && name === 'name') && KEY.test(name) && typeof text === 'string' && text.length <= 400).slice(0, 12);
  return {
    rect: [near(left), near(top), near(width, 1), near(height, 1)], zoomed: zoomed === true,
    ...(isNumber(split) ? { split: near(split, 0) } : {}), ...(isNumber(open) ? { open: near(open, 0) } : {}),
    ...(typeof kind === 'string' && KEY.test(kind) ? { kind } : {}), ...(small === true ? { small: true } : {}),
    ...(words.length ? { given: Object.fromEntries(words) as Record<string, string> } : {}),
  };
}

const weigh = new TextEncoder();
/** What it weighs once it is stored. */
export const weightOf = (value: unknown): number => weigh.encode(JSON.stringify(value)).length;

/** Closed windows leave first, the oldest place before the others, then the open ones from the back. */
export function layoutOf(raw: unknown): Layout {
  const all = Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).flatMap(([key, value]) => {
    const box = KEY.test(key) ? boxOf(value) : null;
    return box ? [[key, box] as const] : [];
  });
  const rank = (box: Box): number => box.open ?? -1, leaves = all.map(([key, box], at) => ({ key, box, at })).sort((a, b) => rank(a.box) - rank(b.box) || a.at - b.at);
  const gone = new Set<string>();
  // Two braces, then each window with its comma.
  let left = all.length, weight = 2 + all.reduce((sum, [key, box]) => sum + weightOf({ [key]: box }) - 1, 0);
  for (const { key, box } of leaves) {
    if (left <= WINDOWS && weight <= WEIGHT) break;
    gone.add(key); left--; weight -= weightOf({ [key]: box }) - 1;
  }
  return Object.fromEntries(all.filter(([key]) => !gone.has(key)));
}
