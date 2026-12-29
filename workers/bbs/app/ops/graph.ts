// follows: simple, need
// Columns over time, one strip above the other. Each strip has its name and its scale, so no colour is needed to tell them apart.
// It is drawn at the width of its window, in our own SVG: numbers are attributes of the drawing, and the sheets give the colours.
import type { At } from '../../src/shapes/base';
import { h, on } from '../kit/dom';
import { gapsOf, rowsOf } from './figures';

export interface Strip { readonly name: string; readonly values: readonly (number | null)[]; readonly top: number; readonly most: string; readonly tall: number; readonly look: 'main' | 'bad' | 'other' }
export interface Picture {
  readonly columns: readonly At[];
  readonly strips: readonly Strip[];
  /** `place` is counted in columns. */
  readonly marks: readonly { readonly place: number; readonly tag: string }[];
  /** The columns whose time is written, for a graph that has room for so many. */
  readonly ticks: (most: number) => readonly { readonly i: number; readonly words: string }[];
  readonly last: string;
  /** Whether the last column is still being counted. */
  readonly running: boolean;
  /** The whole graph for somebody who does not see it, the name of what moves in it, the line under it, and one column in words. */
  readonly says: string;
  readonly hand: string;
  readonly line: string;
  readonly read: (i: number) => string;
}

const SVG = 'http://www.w3.org/2000/svg';
type Marks = Readonly<Record<string, string | number>>;
function s(tag: string, marks: Marks, ...kids: readonly (Node | string)[]): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(marks)) node.setAttribute(name, String(value));
  node.append(...kids);
  return node;
}

const GUTTER = 72, EDGE = 10, ROW = 17, ROWS = 4, LETTER = 7.4, TICK = 74;
let drawn = 0;

export interface Graph { readonly node: HTMLElement; draw(next: Picture): void }
export function graph(signal: AbortSignal): Graph {
  const hatch = `not-counted-${++drawn}`, image = s('svg', { role: 'img' }), line = h('p', { class: 'caption' });
  const hand = h('div', { class: 'hand', role: 'slider', tabindex: 0, 'aria-valuemin': 0 }), node = h('div', { class: 'graph' }, h('div', { class: 'plot' }, image, hand), line);
  let now: Picture | null = null, at: number | null = null, wide = 0, spot: SVGElement | null = null, step = 1;

  function point(to: number | null): void {
    if (!now) return;
    const end = now.columns.length - 1;
    at = to === null ? null : Math.max(0, Math.min(end, to));
    line.textContent = at === null ? now.line : now.read(at);
    hand.setAttribute('aria-valuemax', String(end));
    hand.setAttribute('aria-valuenow', String(at ?? end));
    hand.setAttribute('aria-valuetext', now.read(at ?? end));
    spot?.setAttribute('x', String(GUTTER + (at ?? 0) * step));
    spot?.setAttribute('visibility', at === null ? 'hidden' : 'visible');
  }
  function paint(): void {
    const width = Math.floor(node.clientWidth);
    if (!now || width < 1) return;
    wide = width;
    const { columns, strips, marks, last, running } = now, room = width - GUTTER - EDGE, right = GUTTER + room, out: SVGElement[] = [];
    step = room / columns.length;
    // The tags of the releases stand above everything, and their lines go down through the strips.
    const tags = marks.map(({ place, tag }) => { const x = GUTTER + place * step, long = tag.length * LETTER + 12; return { tag, x, wide: long, from: Math.min(x, right - long) }; });
    const rows = rowsOf(tags.map((one) => ({ x: one.from, wide: one.wide })), ROWS), head = marks.length ? (Math.max(0, ...rows.map((r) => r ?? 0)) + 1) * ROW + 4 : 0;
    let y = head;
    const first = y + 20;
    for (const strip of strips) {
      const top = y + 20, foot = top + strip.tall, gap = step >= 4 ? 1 : 0;
      out.push(s('text', { class: 'name', x: GUTTER, y: y + 14 }, strip.name), s('text', { x: GUTTER - 7, y: top + 10, 'text-anchor': 'end' }, strip.most),
        s('rect', { class: 'ground', x: GUTTER, y: top, width: room, height: strip.tall }), s('line', { class: 'half', x1: GUTTER, x2: right, y1: top + strip.tall / 2, y2: top + strip.tall / 2 }));
      for (const [from, to] of gapsOf(strip.values)) out.push(s('rect', { class: 'gap', fill: `url(#${hatch})`, x: GUTTER + from * step, y: top, width: (to - from) * step, height: strip.tall }));
      strip.values.forEach((n, i) => {
        if (!n) return;
        // The smallest number still shows.
        const tall = Math.max(2, (n / strip.top) * strip.tall), open = running && i === columns.length - 1 && step >= 4, in_ = open ? 0.5 : 0;
        out.push(s('rect', { class: `column ${strip.look}${open ? ' running' : ''}`, x: GUTTER + i * step + in_, y: foot - tall + in_, width: Math.max(1, step - gap) - 2 * in_, height: tall - in_ }));
      });
      out.push(s('line', { class: 'foot', x1: GUTTER, x2: right, y1: foot, y2: foot }));
      y = foot + 6;
    }
    const foot = y - 6;
    const written: SVGElement[] = [];
    tags.forEach(({ tag, x, from }, i) => {
      const row = rows[i] ?? null, top = row === null ? head : row * ROW + 3;
      // A tag that had to move to the left stands over its line, and no line crosses it.
      out.push(s('line', { class: 'release', x1: x, x2: x, y1: row !== null && x - from > 2 ? top + 14 : top, y2: foot }));
      if (row !== null) written.push(s('text', { class: 'tag', x: from + 5, y: top + 11 }, tag));
    });
    out.push(...written);
    for (const { i, words } of now.ticks(Math.max(1, Math.floor(room / TICK)))) {
      const x = GUTTER + i * step;
      if (x > right - last.length * LETTER - TICK / 2) continue;
      out.push(s('line', { class: 'foot', x1: x, x2: x, y1: foot, y2: foot + 5 }), s('text', { x, y: foot + 18, 'text-anchor': 'middle' }, words));
    }
    out.push(s('text', { x: right, y: foot + 18, 'text-anchor': 'end' }, last));
    spot = s('rect', { class: 'spot', x: 0, y: first, width: Math.max(2, step), height: foot - first, visibility: 'hidden' });
    const tall = foot + 24, lines = s('pattern', { id: hatch, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('rect', { class: 'stripe', width: 2, height: 7 }));
    image.setAttribute('viewBox', `0 0 ${width} ${tall}`);
    image.setAttribute('width', String(width));
    image.setAttribute('height', String(tall));
    image.setAttribute('aria-label', now.says);
    image.replaceChildren(s('defs', {}, lines), ...out, spot);
    hand.setAttribute('aria-label', now.hand);
    for (const [name, value] of Object.entries({ left: GUTTER, top: first, width: room, height: foot - first })) hand.style.setProperty(name, `${value}px`);
    point(at);
  }

  const under = (e: PointerEvent): void => point(Math.floor((e.clientX - hand.getBoundingClientRect().left) / step));
  on(hand, 'pointermove', under, signal);
  on(hand, 'pointerdown', under, signal);
  on(hand, 'pointerleave', () => { if (document.activeElement !== hand) point(null); }, signal);
  on(hand, 'focus', () => point(at ?? Infinity), signal);
  on(hand, 'blur', () => point(null), signal);
  on(hand, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !now) return;
    const end = now.columns.length - 1, from = at ?? end, far = Math.ceil(now.columns.length / 10);
    const to = ({ ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, PageDown: from - far, PageUp: from + far, Home: 0, End: end } as Readonly<Record<string, number>>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    point(to);
  }, signal);
  const size = new ResizeObserver(() => { if (Math.floor(node.clientWidth) !== wide) paint(); });
  size.observe(node);
  signal.addEventListener('abort', () => size.disconnect(), { once: true });
  return { node, draw(next) { now = next; paint(); } };
}
