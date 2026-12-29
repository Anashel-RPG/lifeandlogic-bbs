// follows: simple, quiet
// A grid of icons that stand where a hand put them: by the mouse, by the arrow keys, or by a press on a square. It fills the background, and nothing in it scrolls.
import type { IconLayout, Square } from '../../src/shapes/desk';
import { button } from './controls';
import { h, on, say } from './dom';
import { glyph } from './icons';
import { iconGrid, type List, type Lists, type Row } from './lists';
import { arranged, moved, nameOf, read, toward, wayOf, type Fitted, type Room } from './squares';

export interface PlacedWords {
  readonly page: (page: number, last: number) => string; readonly previousIcons: string; readonly nextIcons: string;
  readonly moving: (name: string) => string; readonly square: (col: number, row: number) => string; readonly placed: (name: string) => string; readonly unmoved: (name: string) => string;
}
export interface PlacedLists extends Lists {
  readonly words: PlacedWords;
  readonly saved: () => readonly IconLayout[];
  /** The icons that begin at the left. The others begin at the right. */
  readonly left?: () => ReadonlySet<string>;
  /** Absent, or it says no: the icons stay where they are, and they still open. */
  readonly mayMove?: () => boolean;
  readonly keep: (layout: IconLayout) => void;
}
export interface Placed extends List {
  /** The square under this point of the screen, or null when it is outside. */
  readonly squareAt: (x: number, y: number) => Square | null;
  /** Shows where something would land. Null takes the mark away. */
  readonly aim: (to: Square | null) => void;
  readonly place: (item: string, to: Square) => void;
  /** « Move Icon »: the arrows or a press on a square, then Enter. */
  readonly move: (item: string) => void;
  readonly size: () => string;
}
/** Less than this, and the press is still a press. */
const FAR = 6;

export function placedGrid(p: PlacedLists): Placed {
  let rows: readonly Row[] = [], now: Fitted = { cols: 1, rows: 1, places: {}, pages: 1 }, page = 0, was = '';
  const list = iconGrid({ ...p, class: ['placed', p.class].filter(Boolean).join(' '), toward: (id, key) => toward(now.places, id, key) }), { node } = list;
  const mark = h('div', { class: 'landing', 'aria-hidden': 'true', hidden: true });
  const back = button('previous-icons', p.words.previousIcons, { press: () => turn(-1) }), next = button('next-icons', p.words.nextIcons, { press: () => turn(1) });
  const where = h('b', { 'aria-live': 'polite' }), pager = h('div', { class: 'bar icon-pages', hidden: true }, where, back, next);
  const nameAt = (item: string): string => { const cell = rows.find((r) => r.id === item)?.cells[0]; return typeof cell === 'string' ? cell : ''; };
  const free = (): boolean => p.mayMove?.() ?? true;

  function room(): Room {
    const style = getComputedStyle(node), across = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight), down = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    return { width: node.clientWidth - across, height: node.clientHeight - down };
  }
  function draw(): void {
    // A phone does not show it.
    if (!node.clientWidth) { list.draw(rows); return; }
    now = arranged(rows.map((r) => r.id), room(), p.saved(), p.left?.());
    page = Math.min(page, now.pages - 1);
    const byId = new Map(rows.map((r) => [r.id, r])), here = read(now.places).filter((id) => Math.floor(now.places[id]![1] / now.rows) === page);
    node.style.gridTemplateColumns = `repeat(${now.cols},minmax(0,1fr))`;
    list.draw(here.map((id) => ({ ...byId.get(id)!, at: [now.places[id]![0] + 1, now.places[id]![1] % now.rows + 1] as const })));
    node.style.gridTemplateRows = `repeat(${now.rows},minmax(0,1fr))`;
    where.textContent = p.words.page(page + 1, now.pages);
    pager.hidden = now.pages < 2;
    back.disabled = page === 0; next.disabled = page === now.pages - 1;
    if (!pager.isConnected && node.parentElement) node.before(pager);
    if (!mark.isConnected) node.parentElement?.append(mark);
    was = shape();
  }
  const shape = (): string => { const { width, height } = room(); return `${width} ${height}`; };
  const turn = (by: number): void => { page = Math.max(0, Math.min(now.pages - 1, page + by)); draw(); };

  // ── Where a square is on the screen ──
  function lines(): { readonly left: number; readonly top: number; readonly wide: number; readonly high: readonly number[]; readonly gapX: number; readonly gapY: number } {
    const box = node.getBoundingClientRect(), style = getComputedStyle(node), px = (value: string): number => parseFloat(value) || 0;
    return { left: box.left + px(style.paddingLeft) - node.scrollLeft, top: box.top + px(style.paddingTop) - node.scrollTop, wide: px(style.gridTemplateColumns.split(' ')[0] ?? ''),
      high: style.gridTemplateRows.split(' ').map(px), gapX: px(style.columnGap), gapY: px(style.rowGap) };
  }
  function squareAt(x: number, y: number): Square | null {
    const box = node.getBoundingClientRect(); if (x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
    const { left, top, wide, high, gapX, gapY } = lines(), col = Math.max(0, Math.min(now.cols - 1, Math.floor((x - left) / (wide + gapX))));
    let row = 0;
    for (let down = top; row < now.rows - 1 && y > down + (high[row] ?? 0) + gapY / 2; row++) down += (high[row] ?? 0) + gapY;
    return [col, row + page * now.rows];
  }
  function aim(to: Square | null): void {
    mark.hidden = to === null;
    if (!to || !node.offsetParent) return;
    const { left, top, wide, high, gapX, gapY } = lines(), box = (mark.offsetParent ?? node).getBoundingClientRect(), row = to[1] % now.rows, around = mark.offsetParent as HTMLElement | null;
    const above = high.slice(0, row).reduce((sum, one) => sum + one + gapY, 0);
    Object.assign(mark.style, { left: `${left - box.left + (around?.scrollLeft ?? 0) + to[0] * (wide + gapX)}px`, top: `${top - box.top + (around?.scrollTop ?? 0) + above}px`,
      width: `${wide}px`, height: `${high[row] ?? 0}px` });
  }
  function place(item: string, to: Square): void {
    const places = moved(now, item, to);
    p.keep({ size: nameOf(now), places });
    draw();
    say(p.words.placed(nameAt(item)));
  }

  // ── By the hand ──
  let hold: { readonly id: number; readonly x: number; readonly y: number; readonly item: string; readonly kind: string; ghost: HTMLElement | null } | null = null, quiet = false;
  const letGo = (): void => { hold?.ghost?.remove(); if (hold?.ghost) aim(null); hold = null; };
  on(node, 'pointerdown', (e) => {
    letGo();
    quiet = false;
    const cell = (e.target as Element).closest<HTMLElement>('[data-item]');
    // A finger scrolls and opens the menu, which has « Move Icon ».
    if (!cell || e.button !== 0 || e.pointerType === 'touch' || moving || !free()) return;
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, item: cell.dataset['item']!, kind: cell.querySelector<HTMLElement>('.glyph')?.dataset['kind'] ?? 'document', ghost: null };
  }, p.signal);
  on(document, 'pointermove', (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    const stage = document.getElementById('stage')!, box = stage.getBoundingClientRect();
    if (!hold.ghost) {
      if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < FAR) return;
      hold.ghost = glyph(hold.kind);
      Object.assign(hold.ghost.style, { position: 'absolute', zIndex: '9400' });
      stage.append(hold.ghost);
    }
    Object.assign(hold.ghost.style, { left: `${Math.round(e.clientX - box.left - 24)}px`, top: `${Math.round(e.clientY - box.top - 24)}px` });
    aim(squareAt(e.clientX, e.clientY));
  }, p.signal);
  on(document, 'pointerup', (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    const { item, ghost } = hold, to = ghost ? squareAt(e.clientX, e.clientY) : null;
    quiet = ghost !== null;
    letGo();
    if (to) place(item, to);
  }, p.signal);
  on(document, 'pointercancel', letGo, p.signal);
  // The end of a move is no press: nothing opens.
  for (const what of ['click', 'dblclick'] as const) node.addEventListener(what, (e) => { if (quiet) { quiet = false; e.stopImmediatePropagation(); e.preventDefault(); } }, { signal: p.signal, capture: true });

  // ── By the keys, or by a finger: « Move Icon », then a square ──
  let moving: { readonly item: string; to: Square } | null = null;
  function ends(keeps: boolean): void {
    const one = moving; if (!one) return;
    moving = null;
    delete node.dataset['moving'];
    aim(null);
    if (keeps) place(one.item, one.to); else say(p.words.unmoved(nameAt(one.item)));
    list.choose([one.item]);
    list.focus();
  }
  on(document, 'keydown', (e) => {
    if (hold?.ghost && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); letGo(); return; }
    if (!moving) return;
    const way = wayOf(e.key), taken = way !== null || e.key === 'Enter' || e.key === ' ' || e.key === 'Escape';
    if (!taken) { if (e.key === 'Tab') ends(false); return; }
    e.preventDefault();
    e.stopPropagation();
    if (!way) { ends(e.key !== 'Escape'); return; }
    const [col, row] = moving.to, to: Square = [Math.max(0, Math.min(now.cols - 1, col + way[0])), Math.max(0, Math.min(now.rows * now.pages - 1, row + way[1]))];
    moving.to = to;
    const at = Math.floor(to[1] / now.rows); if (at !== page) { page = at; draw(); }
    aim(to);
    say(p.words.square(to[0] + 1, to[1] % now.rows + 1));
  }, p.signal, { capture: true });
  on(document, 'pointerdown', (e) => {
    if (!moving || (e.target as Element).closest('.icon-pages')) return;
    const to = squareAt(e.clientX, e.clientY);
    e.stopPropagation();
    quiet = true;
    if (to) moving.to = to;
    ends(to !== null);
  }, p.signal, { capture: true });

  // The window, the divider or the screen changed its size.
  const eye = new ResizeObserver(() => { if (node.clientWidth && rows.length && shape() !== was) { if (moving) ends(false); letGo(); draw(); } });
  eye.observe(node);
  p.signal.addEventListener('abort', () => { eye.disconnect(); letGo(); mark.remove(); }, { once: true });

  return {
    ...list, squareAt, aim, place, size: () => nameOf(now),
    draw(all) { rows = all; draw(); },
    choose(ids) {
      const one = ids[0] === undefined ? undefined : now.places[ids[0]];
      if (one && Math.floor(one[1] / now.rows) !== page) { page = Math.floor(one[1] / now.rows); draw(); }
      list.choose(ids);
    },
    move(item) {
      const at = now.places[item]; if (!at || !free()) return;
      if (Math.floor(at[1] / now.rows) !== page) { page = Math.floor(at[1] / now.rows); draw(); }
      moving = { item, to: at };
      node.dataset['moving'] = '';
      aim(at);
      say(p.words.moving(nameAt(item)));
    },
  };
}
