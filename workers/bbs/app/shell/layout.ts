// follows: home, simple
// Where the windows were. The account keeps one layout for each look and each size of screen. The page writes it in groups, and keeps on the device only what has not arrived yet.
import type { Box, Layout } from '../../src/shapes/desk';
import { call } from '../kit/api';
import { noted } from '../kit/shelf';
import { settings } from '../kit/store';
import type { Rect } from '../kit/types';
import { isRect, layoutKey, ownPlace } from './rules';
import { S, onShell } from './state';
import { openWindow, useKept } from './windows';

type Layouts = Record<string, Layout>;
const PALETTE = 'palette', WAIT = 1_200, MOST = 80, WEIGHT = 15_000;

let layouts: Layouts = {}, places = new Map<string, Box>(), who = '', timer = 0, still = true;
const dirty = new Set<string>();
const keyNow = (): string => layoutKey(S.look, S.size);

// ── What has not arrived yet stays on this device, for this tab ──
const shelfName = (): string => `bbs.layout.${who || 'visitor'}`;
function keepHere(): void {
  try {
    const waiting = Object.fromEntries([...dirty].map((key) => [key, layouts[key] ?? {}]));
    // Once the device has forgotten this member, nothing is written for them.
    if (dirty.size && (!who || noted('me') === who)) sessionStorage.setItem(shelfName(), JSON.stringify(waiting)); else sessionStorage.removeItem(shelfName());
  } catch { /* a browser that keeps nothing: the account has the last group */ }
}
function readHere(): Layouts {
  try {
    const got: unknown = JSON.parse(sessionStorage.getItem(shelfName()) ?? '{}');
    return got && typeof got === 'object' ? (got as Layouts) : {};
  } catch { return {}; }
}

/** `id` is empty for a visitor: nothing leaves the device then. */
export function startLayout(id: string, from: Layouts): void {
  who = id;
  const here = readHere();
  layouts = { ...from, ...here };
  for (const key of Object.keys(here)) dirty.add(key);
  read();
  if (dirty.size) soon();
}
function read(): void {
  places = new Map(Object.entries(layouts[keyNow()] ?? {}).filter(([, box]) => isRect(box?.rect)));
}
useKept((key, kind) => (settings().remember ? places.get(key) ?? places.get(kind) ?? null : null));

/** The windows that were open, from the back to the front. */
export function openAgain(): number {
  const were = [...places.values()].filter((box) => box.open !== undefined && box.kind).sort((a, b) => a.open! - b.open!);
  for (const { kind, given } of were) if (S.screens.has(kind!) && !S.screens.get(kind!)!.passing) openWindow(kind!, given ?? {}, { quiet: true, from: null });
  return S.windows.length;
}

/** Writes in `places` what the screen shows now. */
function note(): void {
  for (const [key, box] of places) if (box.open !== undefined) {
    const { rect, zoomed, split } = box, closed: Box = split === undefined ? { rect, zoomed } : { rect, zoomed, split };
    places.delete(key);
    const kind = box.kind ?? key;
    places.set(ownPlace(kind) ? key : kind, closed);
  }
  S.windows.forEach((o, open) => {
    if (o.screen.passing) return;
    places.set(o.key, { rect: o.rect, zoomed: o.zoomed, open, kind: o.kind, given: o.given, ...(o.split === null ? {} : { split: o.split }), ...(o.small ? { small: true } : {}) });
  });
  const lean = [...places].filter(([key, box]) => box.open === undefined && key !== PALETTE).map(([key]) => key);
  while (places.size > MOST && lean.length) places.delete(lean.shift()!);
  let made = Object.fromEntries(places);
  while (JSON.stringify(made).length > WEIGHT && lean.length) { places.delete(lean.shift()!); made = Object.fromEntries(places); }
  layouts[keyNow()] = made;
}
function changed(): void {
  if (still) return;
  note();
  dirty.add(keyNow());
  keepHere();
  soon();
}
onShell((what) => { if (what !== 'look') changed(); });
/** Nothing is written while the windows of the last visit come back. */
export const layoutLives = (yes: boolean): void => { still = !yes; };

function soon(): void { if (!timer && who) timer = window.setTimeout(() => void leaveNow(), WAIT); }
export async function leaveNow(): Promise<void> {
  clearTimeout(timer);
  timer = 0;
  if (!who) return;
  for (const key of [...dirty]) {
    const sent = layouts[key] ?? {}, text = JSON.stringify(sent);
    // A network that fails keeps the group here, and the next change sends it again.
    try { await call('PUT /api/desk/layout', {}, { key, layout: sent }); } catch { continue; }
    if (JSON.stringify(layouts[key] ?? {}) === text) dirty.delete(key);
  }
  keepHere();
}

/** Another look, or another size of screen: the same windows, at the place they have there, or where they are when they have none. */
export function turnTo(change: () => void): void {
  if (!still) { note(); dirty.add(keyNow()); }
  change();
  read();
  const remember = settings().remember;
  for (const o of S.windows) {
    const box = remember ? places.get(o.key) ?? places.get(o.kind) : undefined;
    if (box) { o.rect = box.rect; o.zoomed = box.zoomed && !o.screen.fixed; o.split = box.split ?? o.split; o.fresh = false; }
    if (S.look === 'stripes') o.small = false; else o.shaded = false;
  }
  // The windows of now are kept for the new look or size at once: a phone that turns, then loads again, stays where the person was.
  changed();
}
/** « Restore window positions »: every place is forgotten. */
export function forgetPlaces(): void { places.clear(); for (const key of Object.keys(layouts)) if (key !== keyNow()) { layouts[key] = {}; dirty.add(key); } }

export const palettePlace = (): Rect | null => (settings().remember ? places.get(PALETTE)?.rect ?? null : null);
export function keepPalette(rect: Rect | null): void { if (rect) places.set(PALETTE, { rect, zoomed: false }); else places.delete(PALETTE); changed(); }
/** The account is closed on this device: nothing of it stays in the tab. */
export function forgetHere(): void { clearTimeout(timer); timer = 0; dirty.clear(); still = true; keepHere(); }
