// follows: rule, simple
// What decides, with no page and no clock: places, sizes, ranks, and which command acts.
import type { Look } from '../../src/shapes/base';
import { boardAt, PLACES } from '../../src/words/links';
import type { Command, Given, Last, Place, Rect } from '../kit/types';

/** The board without its edges. `top` is where the menu bar ends, when a finger needs a taller one. */
export interface Area { readonly width: number; readonly height: number; readonly top?: number }
export type Size = 'wide' | 'tablet' | 'phone';

/** No window goes above this line: the menu bar is there. */
export const TOP = 25;
export const LEAST = { width: 240, height: 135 } as const;
/** What a hand on the corner cannot go under. */
export const LEAST_BY_HAND = { width: 320, height: 192 } as const;

export const clamp = (value: number, least: number, most: number): number => Math.max(least, Math.min(value, Math.max(least, most)));
/** The style sheets draw a phone under the same width. */
export const sizeOf = ({ width }: Area): Size => (width < 700 ? 'phone' : width < 960 ? 'tablet' : 'wide');
const topOf = (area: Area): number => area.top ?? TOP;
export const layoutKey = (look: Look, size: Size): string => `${look}-${size}`;

/** These windows can open once per item. Compose windows share a saved position. Kinds outside this set reuse one window each. */
const SEVERAL = new Set(['conf', 'home', 'folder', 'room', 'compose']);
export const ownPlace = (kind: string): boolean => SEVERAL.has(kind) && kind !== 'compose';
export const keyOf = (kind: string, given: Given): string => (SEVERAL.has(kind) && given['id'] ? [kind, given['id'], ...(kind === 'home' && given['folder'] ? [given['folder']] : [])].join('-') : kind).replace(/[^\w-]/g, '_');
export const sameGiven = (a: Given, b: Given): boolean => {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name]);
};

/** The place inside the board: whole, under the menu bar, never out of the screen. */
export function inside([left, top, width, height]: Rect, area: Area, least: { width: number; height: number } = LEAST): Rect {
  const w = clamp(Math.round(width), Math.min(least.width, area.width), area.width);
  const h = clamp(Math.round(height), Math.min(least.height, area.height - topOf(area)), area.height - topOf(area));
  return [clamp(Math.round(left), 0, area.width - w), clamp(Math.round(top), topOf(area), area.height - h), w, h];
}
export const isRect = (value: unknown): value is Rect => Array.isArray(value) && value.length === 4 && value.every(Number.isFinite);
/** A zoomed window leaves two pixels around it. */
export const whole = (area: Area): Rect => [2, topOf(area) + 1, area.width - 4, area.height - topOf(area) - 3];
export const movedBy = ([left, top, width, height]: Rect, dx: number, dy: number, area: Area): Rect => inside([left + dx, top + dy, width, height], area);
/** The corner moves and the window stays where it is. */
export function sizedBy([left, top, width, height]: Rect, dx: number, dy: number, area: Area): Rect {
  const w = clamp(Math.round(width + dx), Math.min(LEAST_BY_HAND.width, area.width - left), area.width - left);
  return [left, top, w, clamp(Math.round(height + dy), Math.min(LEAST_BY_HAND.height, area.height - top), area.height - top)];
}
/** A window that opens exactly over another one hides it, so it goes a little lower. */
export function apart(rect: Rect, others: readonly Rect[], area: Area): Rect {
  let at = rect;
  for (let i = 0; i < 12 && others.some(([left, top]) => left === at[0] && top === at[1]); i++) at = inside([at[0] + 22, at[1] + 22, at[2], at[3]], area);
  return at;
}
/** What a person needs to find a window and press it: a square of this side that no other window covers. */
const PART = 24;
export function inSight([left, top, width, height]: Rect, over: readonly Rect[]): boolean {
  const xs = [left, ...over.map((r) => r[0] + r[2])], ys = [top, ...over.map((r) => r[1] + r[3])];
  return xs.some((x) => ys.some((y) => x >= left && y >= top && x + PART <= left + width && y + PART <= top + height
    && !over.some((r) => r[0] < x + PART && x < r[0] + r[2] && r[1] < y + PART && y < r[1] + r[3])));
}
/** The place of a window behind the Desktop. `over`: the Desktop, then the windows between them. One that the Desktop alone hides whole goes out at its right side, or under it, until
 *  a part of it is in sight. With no room it stays. */
export function beside(rect: Rect, over: readonly Rect[], area: Area): Rect {
  if (!over.length || inSight(rect, over.slice(0, 1))) return rect;
  const [left, top, width, height] = rect, [x, y, w, h] = over[0]!, out = Array.from({ length: 12 }, (_, i) => 60 + i * PART);
  const places = [...out.map((more): Rect => [x + w + more - width, top, width, height]), ...out.map((more): Rect => [left, y + h + more - height, width, height])];
  return places.map((place) => inside(place, area, { width, height })).find((place) => inSight(place, over)) ?? rect;
}
/** The height of the icons above the divider. The list keeps a part of the window. */
export const splitAt = (height: number, windowHeight: number): number => clamp(Math.round(height), 52, Math.max(52, windowHeight - 168));

// ── All the windows at once ──
/** Side by side, with no window over another one while each has its least size. */
export function tiled(count: number, area: Area): Rect[] {
  if (count < 1) return [];
  const { width, height } = area, top = topOf(area), gap = 2, high = height - top - 2 * gap, wide = width - gap;
  const columns = Math.min(Math.ceil(Math.sqrt(count)), Math.max(1, Math.floor(wide / (LEAST.width + gap)))), rows = Math.ceil(count / columns);
  return Array.from({ length: count }, (_, i): Rect => {
    const row = Math.floor(i / columns), inRow = row === rows - 1 ? count - row * columns : columns, column = i % columns;
    const x = Math.floor((column * wide) / inRow), y = Math.floor((row * high) / rows);
    return inside([gap + x, top + gap + y, Math.floor(((column + 1) * wide) / inRow) - x - gap, Math.floor(((row + 1) * high) / rows) - y - gap], area);
  });
}
/** One over the other, each title in view, all of one size. */
export function stacked(count: number, area: Area): Rect[] {
  const size = [Math.round(area.width * 0.7), Math.round((area.height - topOf(area)) * 0.7)] as const;
  const first = topOf(area) + 13, turns = Math.max(1, Math.floor((area.height - first - size[1]) / 24) + 1);
  return Array.from({ length: count }, (_, i) => inside([10 + 20 * i, first + 24 * (i % turns), ...size], area));
}
/** The model's own: each window keeps its size, and the titles go down like steps. */
export const arranged = (rects: readonly Rect[], area: Area): Rect[] => rects.map(([, , width, height], i) => inside([10 + 20 * i, topOf(area) + 13 + 24 * i, width, height], area));
/** Ranks go from the back to the front. The last one comes to the front, or the front one goes to the back. */
export const cycled = <T>(ranks: readonly T[], back = false): T[] => (ranks.length < 2 ? [...ranks] : back ? [ranks.at(-1)!, ...ranks.slice(0, -1)] : [...ranks.slice(1), ranks[0]!]);
/** The first free place of a minimized window, along the bottom of the board. */
export function shelf(taken: readonly Rect[], area: Area, [width, height]: readonly [number, number]): Rect {
  const across = Math.max(1, Math.floor((area.width - 4) / (width + 4)));
  for (let i = 0; ; i++) {
    const left = 4 + (i % across) * (width + 4), top = area.height - (height + 4) * (Math.floor(i / across) + 1);
    if (top < topOf(area) + height || !taken.some((r) => r[0] === left && r[1] === top)) return [left, Math.max(topOf(area), top), width, height];
  }
}

// ── Somebody leaves, or comes ──
type Here = { readonly id: string; readonly standing: string } | null;
/** Whether the page starts again: the session of the member who was here is over, or somebody else has one. The memory of the page goes with it. */
export const startsAgain = (was: Here, now: Here): boolean => was !== null && (now?.id !== was.id || (now.standing === 'suspended' && was.standing !== 'suspended'));
/** Whether a window stays when somebody leaves or comes. What a visitor typed waits for them while they sign in. At the end of a session nothing stays, and the draft of a letter is in MailBox.
 *  `link`: the link of a letter is opening in this page, and its card goes on. */
export const staysFor = (kind: string, { ended, link, typed }: { readonly ended: boolean; readonly link: boolean; readonly typed: boolean }): boolean =>
  (link ? kind === 'login' : !ended && typed && kind !== 'login' && kind !== 'join');
/** One sentence for all the windows: one text that is lost counts more than the ones that are saved. */
export const lastWords = (all: readonly Last[]): Last => (all.includes('lost') ? 'lost' : all.includes('saved') ? 'saved' : '');

// ── Commands ──
/** The first one of this name that can act here. One that fails to answer cannot. */
export function whoActs(commands: readonly Command[], name: string, at: Place): Command | null {
  return commands.find((one) => { try { return one.name === name && one.can(at); } catch { return false; } }) ?? null;
}
const going = new WeakMap<Command, Set<string>>();
/** Runs an act once for the same thing: a second press on « Reply » opens no second draft while the first one is on its way. The act itself is the key, since one can run another of its name. */
export async function runOnce(command: Command, at: Place): Promise<void> {
  const about = JSON.stringify([at.win?.key, at.kind, at.given, at.chosen]), now = going.get(command) ?? new Set<string>();
  if (now.has(about)) return;
  going.set(command, now.add(about));
  try { await command.run(at); } finally { now.delete(about); }
}
/** A key that only changes the others. Pressed alone it asks for nothing, and Ctrl alone silences the voice of a screen reader. */
export const isAlone = (key: string): boolean => /^(?:Control|Alt|AltGraph|Meta|Shift)$/.test(key);
/** The one line of a menu that is lit: the one under a mouse that moved, else the one that the keys reached. Enter runs it, and an arrow starts from it. -1: none. */
export const litOf = (over: number, focused: number): number => (over >= 0 ? over : focused);
/** Where a menu goes when an arrow, Home, End or a letter is pressed. Null: the key is for somebody else. */
export function stepIn(names: readonly string[], now: number, key: string): number | null {
  const count = names.length;
  if (!count) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') return (now + 1) % count;
  if (key === 'ArrowUp') return now <= 0 ? count - 1 : now - 1;
  if (key.length !== 1 || key === ' ') return null;
  for (let i = 1; i <= count; i++) { const at = (now + i + count) % count; if (names[at]!.toLowerCase().startsWith(key.toLowerCase())) return at; }
  return null;
}

// ── Addresses ──
/** The addresses that people share: /news, /board/new-users/12, /user-guide/7, /bbs/the-night-pier. */
function byName(path: string): { kind: string; given: Given } | null {
  const [, name = '', n] = /^\/(?:board\/)?([\w-]{1,64})(?:\/([1-9]\d{0,8}))?\/?$/.exec(path) ?? [], id = path.startsWith('/board/') || name === 'news' ? boardAt(name) : undefined;
  if (id) return n ? { kind: 'post', given: { id, n } } : { kind: 'conf', given: { id } };
  if (/^\/board\/?$/.test(path)) return { kind: 'board', given: {} };
  const [, bbs] = /^\/bbs\/([^/]{1,200})\/?$/.exec(path) ?? [];
  if (bbs) try { return { kind: 'home', given: { name: decodeURIComponent(bbs) } }; } catch { return null; }
  const place = PLACES[`/${name}`];
  if (!place || path.startsWith('/board/') || (n && place.kind !== 'guide')) return null;
  return { kind: place.kind, given: n ? { n } : {} };
}
/** What an address of ours opens. A public page gives the same link to a visitor and to a member. */
export function opensAt(path: string, hash: string): { kind: string; given: Given } | null {
  const [, id, n] = /^\/c\/([\w-]{1,64})(?:\/(\d{1,9}))?\/?$/.exec(path) ?? [];
  if (id) return n ? { kind: 'post', given: { id, n } } : { kind: 'conf', given: { id } };
  const plain = path === '/' ? null : byName(path);
  if (plain) return plain;
  const said = new URLSearchParams(hash.replace(/^#/, '')), kind = said.get('open');
  if (kind && /^[a-z-]{1,32}$/.test(kind)) { said.delete('open'); return { kind, given: Object.fromEntries(said) }; }
  return path === '/conferences' ? { kind: 'board', given: {} } : path === '/help' ? { kind: 'help', given: {} } : path === '/sign-in' ? { kind: 'login', given: {} } : null;
}
/** The way back to a window after the sign-in. */
export function addressOf(kind: string, given: Given): string {
  const id = given['id'], n = given['n'];
  if (id && (kind === 'conf' || (kind === 'home' && !given['folder']))) return `/c/${id}`;
  if (id && n && kind === 'post') return `/c/${id}/${n}`;
  return `/#${new URLSearchParams({ open: kind, ...given }).toString()}`;
}
