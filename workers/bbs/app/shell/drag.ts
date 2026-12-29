// follows: simple
// Moving, resizing and the divider: by the mouse, by a finger, and by the arrow keys. A place is told once, when the hand lets go.
import { say } from '../kit/dom';
import { put, putSplit, toFront, valueOf } from './windows';
import { inside, movedBy, sizedBy, splitAt } from './rules';
import { S, area, isFixed, isZoomed, ofNode, tellShell, type Open } from './state';
import { keepPalette } from './layout';
import type { Rect } from '../kit/types';
import { SAY } from './words';

type Hold = { readonly id: number; readonly x: number; readonly y: number; readonly node: Element; moved: boolean; go(dx: number, dy: number): void; end(): void };
let hold: Hold | null = null;

export const paletteRect = (node: HTMLElement): Rect => [node.offsetLeft, node.offsetTop, node.offsetWidth, node.offsetHeight];
/** Written as a place from the left and the top, and never out of the board. */
export function putPalette(node: HTMLElement, rect: Rect): void {
  const [left, top] = inside(rect, area(), { width: rect[2], height: rect[3] });
  Object.assign(node.style, { left: `${left}px`, top: `${top}px`, right: 'auto' });
}

function holdOf(target: Element): Pick<Hold, 'go' | 'end'> | null {
  if (target.closest('.grip')) {
    const node = document.getElementById('palette')!, from = paletteRect(node);
    return { go: (dx, dy) => putPalette(node, [from[0] + dx, from[1] + dy, from[2], from[3]]), end: () => keepPalette(paletteRect(node)) };
  }
  const o = ofNode(target);
  if (!o || o.small || target.closest('button,a,input')) return null;
  if (target.closest('.title') && !isZoomed(o)) {
    const from = o.rect;
    return { go: (dx, dy) => { o.rect = movedBy(from, dx, dy, o.shaded ? { ...area(), height: area().height + from[3] - 26 } : area()); placeMoved(o); }, end: () => done(o) };
  }
  if (target.closest('.bottom>i') && !isFixed(o)) {
    const from: Rect = [o.frame.offsetLeft, o.frame.offsetTop, o.frame.offsetWidth, o.frame.offsetHeight];
    return { go: (dx, dy) => { o.zoomed = false; o.rect = sizedBy(from, dx, dy, area()); put(o); }, end: () => done(o) };
  }
  const line = target.closest('.divider');
  if (line) {
    const from = (line.previousElementSibling as HTMLElement).offsetHeight;
    return { go: (_, dy) => { o.split = splitAt(from + dy, o.frame.offsetHeight); putSplit(o); }, end: () => { valueOf(o); tellShell('place'); } };
  }
  return null;
}
/** A rolled up window may go down to the bottom of the board. It comes back whole when it unrolls. */
function placeMoved(o: Open): void {
  if (!o.shaded) { put(o); return; }
  Object.assign(o.frame.style, { left: `${o.rect[0]}px`, top: `${o.rect[1]}px` });
}
function done(o: Open): void { o.fresh = false; putSplit(o); tellShell('place'); }

/** The window that is pressed, or that the Tab key enters, comes to the front: the ring of the focus is never under another window. */
function raise(target: Element): void {
  const o = ofNode(target);
  if (!o || o.frame.inert || o.frame.classList.contains('active')) return;
  if (keys && keys.o !== o) keys.stop(true);
  toFront(o);
}
export function startDrag(): void {
  S.stage.addEventListener('focusin', (e) => raise(e.target as Element));
  S.stage.addEventListener('pointerdown', (e) => {
    const target = e.target as Element;
    raise(target);
    if (e.button !== 0 || !e.isPrimary || S.size === 'phone') return;
    const found = holdOf(target);
    if (!found) return;
    keys?.stop(true);
    const node = target.closest('.title,.bottom>i,.divider,.grip')!;
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, node, moved: false, ...found };
    node.setPointerCapture(e.pointerId);
  });
  S.stage.addEventListener('pointermove', (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
    // A press that trembles is still a press.
    if (!hold.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    hold.moved = true;
    hold.go(dx, dy);
  });
  const end = (e: PointerEvent): void => {
    if (!hold || hold.id !== e.pointerId) return;
    const was = hold;
    hold = null;
    if (was.moved) was.end();
  };
  S.stage.addEventListener('pointerup', end);
  S.stage.addEventListener('pointercancel', end);
  S.stage.addEventListener('keydown', (e) => {
    const target = e.target as Element, way = ARROWS[e.key];
    if (!way || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 40 : 10, dx = way[0] * step, dy = way[1] * step;
    if (target.matches('.grip')) {
      const node = document.getElementById('palette')!, [left, top, width, height] = paletteRect(node);
      putPalette(node, [left + dx, top + dy, width, height]);
      keepPalette(paletteRect(node));
      e.preventDefault();
    } else if (target.matches('.grid + .divider') && dy) {
      const o = ofNode(target)!;
      o.split = splitAt((target.previousElementSibling as HTMLElement).offsetHeight + dy, o.frame.offsetHeight);
      putSplit(o); valueOf(o); tellShell('place');
      e.preventDefault();
    }
  });
}

// ── By the keyboard ──
const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
let keys: { readonly o: Open; stop(keep: boolean): void } | null = null;
/** The arrows move or resize the window. Enter keeps, Escape gives back, and a press elsewhere keeps. */
export function byKeys(o: Open, how: 'moving' | 'sizing'): void {
  keys?.stop(true);
  const was = { rect: o.rect, zoomed: o.zoomed }, back = document.activeElement instanceof HTMLElement && o.frame.contains(document.activeElement) ? document.activeElement : o.frame;
  const stop = (keep: boolean): void => {
    keys = null;
    document.removeEventListener('keydown', heard, true);
    o.frame.classList.remove(how);
    if (!S.windows.includes(o)) return;
    if (keep) done(o); else { o.rect = was.rect; o.zoomed = was.zoomed; put(o); putSplit(o); }
    say(keep ? SAY.kept : SAY.given);
    if (back.isConnected) back.focus({ preventScroll: true });
  };
  const heard = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab') { stop(true); return; }
    const way = ARROWS[e.key];
    if (e.key !== 'Enter' && e.key !== 'Escape' && !way) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!way) { stop(e.key === 'Enter'); return; }
    const step = e.shiftKey ? 40 : 10, dx = way[0] * step, dy = way[1] * step;
    if (how === 'sizing' && o.zoomed) { o.zoomed = false; o.rect = [o.frame.offsetLeft, o.frame.offsetTop, o.frame.offsetWidth, o.frame.offsetHeight]; }
    o.rect = how === 'moving' ? movedBy(o.rect, dx, dy, area()) : sizedBy(o.rect, dx, dy, area());
    put(o);
  };
  keys = { o, stop };
  document.addEventListener('keydown', heard, true);
  o.frame.classList.add(how);
  o.frame.focus({ preventScroll: true });
  say(how === 'moving' ? SAY.moving : SAY.sizing);
}
export const movingByKeys = (): boolean => keys !== null;
