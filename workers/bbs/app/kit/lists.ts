// follows: simple
// Lists of rows, grids of icons and trees. One stop for Tab, then the keys: arrows, Home, End, letters, Space and Enter. The choice, the focus and the scroll stay when the list is drawn again.
import { byFinger, h, on, replace, type Kid, type Props } from './dom';
import { endOf } from './drawn';
import { glyph } from './icons';
import { run } from './port';
import { LISTS } from './sayings';
import { settings } from './store';

export interface Row {
  /** `letter:<id>`, `post:<conference>:<n>`…: the `data-item` of the row. */
  readonly id: string;
  /** One for each column, without the icon. A grid and a tree take the first one as the name. */
  readonly cells: readonly Kid[];
  readonly icon?: string;
  /** The pennant, and the word « unread ». In a tree a number shows as « 3 unread ». */
  readonly unread?: boolean | number;
  /** `data-state`. Write the word in a cell too: a badge, or a text. */
  readonly state?: string;
  /** Read aloud after the cells. */
  readonly say?: string;
  readonly class?: string;
  /** Tree only: the row it is under. */
  readonly parent?: string | null;
  /** Tree: whether it is open at first. List: it has rows of its own, and whether they show. */
  readonly spread?: boolean;
  /** Placed icons only: its column and its line, from 1. */
  readonly at?: readonly [col: number, line: number];
}
export interface Column { readonly key: string; readonly label: string; /** No heading button: this column does not sort. */ readonly plain?: boolean; /** The first press begins with the largest. */ readonly down?: boolean }
export interface Sort { readonly by: string; readonly down: boolean }
export interface Lists {
  readonly label: string;
  readonly signal: AbortSignal;
  /** By default the shell runs the command `open` on the chosen rows. */
  readonly open?: (id: string) => void;
  readonly columns?: readonly Column[];
  /** The order in use. Null or absent: the list's own order, and no arrow. */
  readonly sort?: Sort | null;
  /** A heading was pressed, and its arrow has turned. Give back the order that the rows have in the end: the arrow says that one. */
  readonly sorted?: (sort: Sort) => Promise<Sort | null> | undefined;
  readonly many?: boolean;
  readonly chose?: (ids: readonly string[]) => void;
  /** The end of the list comes near: ask for the next page, then draw all the rows. Give the promise back, so that a page that did not come is asked for again. */
  readonly more?: () => void;
  readonly empty?: Kid;
  /** A click only chooses, whatever the settings say. */
  readonly picks?: boolean;
  readonly class?: string;
  /** Stays at the bottom when it is there. */
  readonly stick?: boolean;
  readonly spreads?: (id: string, open: boolean) => void;
  /** Icons that stand where the hand put them: the one that an arrow finds from this one. Null: none in that direction. */
  readonly toward?: (id: string, key: string) => string | null;
}
export interface List {
  readonly node: HTMLElement;
  readonly draw: (rows: readonly Row[]) => void;
  /** In the order of the screen. */
  readonly chosen: () => readonly string[];
  readonly choose: (ids: readonly string[]) => void;
  readonly focus: () => void;
  readonly sort: () => Sort | null;
}

const folded = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const wordsIn = (kid: Kid): string => (Array.isArray(kid) ? (kid as readonly Kid[]).map(wordsIn).join(' ') : kid instanceof Node ? kid.textContent ?? '' : kid === null || kid === undefined
  || kid === false ? '' : String(kid));
/** What a screen reader says for a row. The drawing of the pennant says nothing, so the word comes first. */
const spoken = ({ cells, unread, say }: Row): string => [typeof unread === 'number' ? (unread ? LISTS.unread(unread) : '') : unread ? LISTS.isUnread : '', ...cells.map(wordsIn),
  say].filter(Boolean).join(', ');

interface Keys { readonly root: HTMLElement; readonly items: () => HTMLElement[]; readonly mark: (node: HTMLElement, chosen: boolean) => void; readonly columns: () => number }
interface Go { readonly add?: boolean; readonly range?: boolean; readonly still?: boolean }
interface Behaved extends Omit<List, 'node' | 'draw' | 'sort'> { readonly settle: () => void; readonly go: (node: HTMLElement | undefined, how?: Go) => void }
/** The behaviour that the three share. */
function behave(p: Lists, { root, items, mark, columns }: Keys): Behaved {
  let picked = new Set<string>(), start = '', typed = '', typedAt = 0;
  const idOf = (node: HTMLElement): string => node.dataset.item ?? '', at = (id: string): HTMLElement | undefined => items().find((n) => idOf(n) === id);
  const itemAt = (target: EventTarget | null): HTMLElement | null => {
    const node = target instanceof Element ? target.closest<HTMLElement>('[data-item]') : null;
    return node && root.contains(node) && items().includes(node) ? node : null;
  };
  const chosen = (): readonly string[] => items().map(idOf).filter((id) => picked.has(id));
  const stop = (node: HTMLElement | undefined): void => { for (const n of items()) { const t = n === node ? 0 : -1; if (n.tabIndex !== t) n.tabIndex = t; } };
  function show(): void { for (const n of items()) mark(n, picked.has(idOf(n))); }
  function set(ids: Iterable<string>): void {
    const next = new Set(ids), same = next.size === picked.size && [...next].every((id) => picked.has(id));
    picked = next;
    show();
    if (!same) p.chose?.(chosen());
  }
  function go(node: HTMLElement | undefined, { add = false, range = false, still = false }: Go = {}): void {
    if (!node) return;
    const id = idOf(node), all = items();
    if (p.many && range && at(start)) {
      const [a, b] = [all.indexOf(at(start)!), all.indexOf(node)].sort((x, y) => x - y) as [number, number];
      set([...(add ? picked : []), ...all.slice(a, b + 1).map(idOf)]);
    } else if (p.many && add) { start = id; const next = new Set(picked); if (!next.delete(id)) next.add(id); set(next); }
    else if (!still) { start = id; set([id]); }
    // The choice can draw the row again: a message that shows is read. The keyboard goes on from the row that stands there now.
    const here = at(id) ?? node;
    stop(here);
    here.focus({ preventScroll: true });
    here.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const opens = (node: HTMLElement): void => {
    if (!picked.has(idOf(node))) go(node);
    if (p.open) p.open(idOf(node)); else void run('open');
  };

  on(root, 'click', (e) => {
    const node = itemAt(e.target);
    if (!node || (e.target as Element).closest('a,[data-go],.byline,.twist')) return;
    const add = e.ctrlKey || e.metaKey, range = e.shiftKey;
    go(node, { add, range });
    // A click that no pointer made comes from a screen reader: it opens. A finger opens too.
    if (!p.picks && !add && !range && (e.detail === 0 || byFinger(e) || (settings().single && e.detail === 1))) opens(node);
  }, p.signal);
  on(root, 'dblclick', (e) => { const node = itemAt(e.target); if (node && !(settings().single && !p.picks) && !(e.target as Element).closest('a,[data-go],.byline,.twist')) opens(node); }, p.signal);
  // The right button and the long press of the shell choose first, unless the row is one of several that are chosen.
  root.addEventListener('choose', (e) => { const node = itemAt(e.target); if (node && !picked.has(idOf(node))) go(node); }, { signal: p.signal });
  on(root, 'keydown', (e) => {
    const all = items(), node = itemAt(e.target), i = node ? all.indexOf(node) : -1;
    if (!node || e.target !== node || e.altKey) return;
    // The browser changes its tab with Ctrl and a page key, and goes back or forward with ⌘ and a side arrow. It keeps them.
    if (((e.ctrlKey || e.metaKey) && e.key.startsWith('Page')) || (e.metaKey && ['ArrowLeft', 'ArrowRight'].includes(e.key))) return;
    const wide = columns(), last = all.length - 1, page = Math.max(1, Math.floor((root.closest('.content,.scroll,.below')?.clientHeight ?? 300) / Math.max(1, node.offsetHeight)) - 1) * wide;
    const side = wide > 1 ? 1 : 0, step = { ArrowDown: wide, ArrowUp: -wide, ArrowRight: side, ArrowLeft: -side, PageDown: page, PageUp: -page }[e.key];
    // In a grid, an arrow that leaves the last line stays where it is.
    const found0 = p.toward && e.key.startsWith('Arrow') ? all.findIndex((n) => idOf(n) === p.toward!(idOf(node), e.key)) : null;
    const to = found0 !== null ? (found0 < 0 ? i : found0) : e.key === 'Home' ? 0 : e.key === 'End' ? last : !step ? undefined : side && Math.abs(step) <= wide && !all[i + step] ? i : i + step;
    if (to !== undefined) {
      e.preventDefault();
      go(all[Math.max(0, Math.min(last, to))], { range: e.shiftKey, still: Boolean(p.many) && (e.ctrlKey || e.metaKey) && !e.shiftKey });
      return;
    }
    if (e.ctrlKey || e.metaKey) { if (e.key === ' ' && p.many) { e.preventDefault(); go(node, { add: true }); } return; }
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); opens(node); return; }
    const soon = typed && e.timeStamp - typedAt < 700;
    if (e.key === ' ' && !soon) { e.preventDefault(); go(node, { range: e.shiftKey }); return; }
    if (e.key.length !== 1) return;
    // A letter finds a row. When none begins with it, the letter goes on to the shell, whose commands have letters too.
    const next = soon ? typed + e.key : e.key;
    const from = next.length > 1 ? i : i + 1, found = [...all.slice(from), ...all.slice(0, from)].find((n) => folded(n.dataset.find ?? '').startsWith(folded(next)));
    if (!found || !folded(next)) return;
    typed = next; typedAt = e.timeStamp;
    e.preventDefault();
    e.stopPropagation();
    go(found);
  }, p.signal);

  return {
    chosen, go,
    choose(ids) { set(ids.filter((id) => at(id))); start = ids[0] ?? ''; stop(at(start) ?? items()[0]); },
    focus() { const node = items().find((n) => n.tabIndex === 0) ?? items()[0]; if (node) node.focus({ preventScroll: true }); else root.focus({ preventScroll: true }); },
    /** After a drawing: a row that left is chosen no more, and one row takes the stop of Tab. */
    settle() {
      const all = items(), here = new Set(all.map(idOf)), gone = [...picked].some((id) => !here.has(id));
      if (gone) set([...picked].filter((id) => here.has(id))); else show();
      const active = all.find((n) => n === document.activeElement);
      stop(active ?? all.find((n) => n.tabIndex === 0) ?? all.find((n) => picked.has(idOf(n))) ?? all[0]);
      root.tabIndex = all.length ? -1 : 0;
    },
  };
}

/** Calls `more` when the end comes near, once for what is drawn, and again after a page that did not come. */
function nearEnd(p: Lists, end: HTMLElement): (rows: readonly Row[]) => void {
  if (!p.more) return () => undefined;
  const { drawn, near } = endOf(p.more);
  let inSight = false;
  const watch = new IntersectionObserver((seen) => { inSight = seen.at(-1)?.isIntersecting ?? false; if (inSight) near(); }, { rootMargin: '300px' });
  p.signal.addEventListener('abort', () => watch.disconnect(), { once: true });
  document.addEventListener('scroll', (e) => { if (inSight && (e.target as Node).contains(end)) near(); }, { capture: true, passive: true, signal: p.signal });
  // Watched again after each drawing: an end that stays in view must be heard again.
  return (rows) => { drawn(rows.length, rows.at(-1)?.id ?? ''); watch.unobserve(end); if (rows.length) watch.observe(end); };
}
/** One thing of a list, not chosen yet. `behave` chooses, and gives the stop of Tab. */
const itemOf = (tag: 'button' | 'li', r: Row, name: string, role: string, more: Props, ...inside: readonly Kid[]): HTMLElement => h(tag, {
  type: tag === 'button' ? tag : null, class: joined(name, r.class), role, 'aria-label': spoken(r), 'aria-selected': 'false', tabindex: -1, data: { item: r.id, state: r.state ?? (r.unread
    ? 'unread' : null), find: wordsIn(r.cells[0]) }, ...more }, inside);
const joined = (...names: readonly (string | undefined)[]): string => names.filter(Boolean).join(' ');
const listOf = (p: Lists, role: string): Props => ({ role, 'aria-label': p.label, 'aria-multiselectable': p.many ? 'true' : null });
const mark = (n: HTMLElement, chosen: boolean): void => { n.classList.toggle('selected', chosen); n.setAttribute('aria-selected', String(chosen)); };
const kids = (inside: HTMLElement) => (): HTMLElement[] => [...inside.children] as HTMLElement[];

export function rowList(p: Lists): List {
  const grid = Boolean(p.columns), inside = h('div', { class: 'rows', role: grid ? 'rowgroup' : null }), end = h('div', { 'aria-hidden': 'true' }), nothing = h('div', { class: 'text' },
    p.empty ?? LISTS.none);
  let sort: Sort | null = p.sort ?? null;
  const heads = (p.columns ?? []).map((c) => h('span', { role: 'columnheader', data: { sort: c.key } }, c.plain ? c.label : h('button', { type: 'button', class: 'sort', data: { go: 'sort' } },
    c.label)));
  const across = p.columns && p.columns.length !== 4 ? `c${p.columns.length}` : '';
  const root = h('div', { class: joined('list', across, p.class), ...listOf(p, grid ? 'grid' : 'listbox') },
    grid ? h('div', { role: 'rowgroup' }, h('div', { class: 'cols', role: 'row' }, h('span', { role: 'columnheader' }, h('span', { class: 'sr' }, LISTS.state)), heads)) : null, inside);
  const node = h('div', {}, root, nothing, end), near = nearEnd(p, end);
  const arrows = (): void => { for (const head of heads) if (sort && head.dataset.sort === sort.by) head.setAttribute('aria-sort', sort.down ? 'descending' : 'ascending');
  else head.removeAttribute('aria-sort'); };
  arrows();
  on(root, 'click', (e) => {
    const by = (e.target as Element).closest<HTMLElement>('.cols [data-sort]');
    if (!by || !by.querySelector('.sort')) return;
    e.stopPropagation();
    const now = sort = { by: by.dataset.sort ?? '', down: sort?.by === by.dataset.sort ? !sort?.down : !!p.columns?.find((c) => c.key === by.dataset.sort)?.down };
    arrows();
    void p.sorted?.(now)?.then((has) => { if (sort === now) { sort = has; arrows(); } });
  }, p.signal);
  const keys = behave(p, { root, items: kids(inside), mark, columns: () => 1 });
  nothing.hidden = true;
  return {
    node, chosen: keys.chosen, choose: keys.choose, focus: keys.focus, sort: () => sort,
    draw(rows) {
      replace(inside, rows.map((r) => itemOf('button', r, 'row', grid ? 'row' : 'option', { 'aria-expanded': r.spread },
        h('span', { role: grid ? 'gridcell' : null }, r.icon ? glyph(r.icon, { flag: Boolean(r.unread) }) : null), r.cells.map((c) => h('span', { role: grid ? 'gridcell' : null }, c)))),
          { stick: p.stick ?? false });
      nothing.hidden = rows.length > 0;
      keys.settle();
      near(rows);
    },
  };
}

export function iconGrid(p: Lists): List {
  const node = h('div', { class: joined('grid', p.class), ...listOf(p, 'listbox') });
  const items = kids(node), columns = (): number => { const all = items(), top = all[0]?.offsetTop, n = all.findIndex((c) => c.offsetTop !== top); return n < 1 ? Math.max(1, all.length) : n; };
  const keys = behave(p, { root: node, items, mark, columns });
  return {
    node, chosen: keys.chosen, choose: keys.choose, focus: keys.focus, sort: () => null,
    draw(rows) {
      replace(node, rows.map((r) => itemOf('button', r, 'cell', 'option', r.at ? { style: { gridColumn: `${r.at[0]}`, gridRow: `${r.at[1]}` } } : {},
        glyph(r.icon ?? 'document', { flag: Boolean(r.unread) }), h('span', {}, r.cells[0]))));
      keys.settle();
    },
  };
}

/** The rows come flat, each one with its parent. What is closed is not drawn, and the tree remembers what is open. */
export function treeList(p: Lists): List {
  const node = h('ul', { class: joined('tree', p.class), ...listOf(p, 'tree') }), open = new Map<string, boolean>();
  let rows: readonly Row[] = [];
  const items = (): HTMLElement[] => [...node.querySelectorAll<HTMLElement>('[role=treeitem]')], under = (id: string | null): readonly Row[] => rows.filter((r) => (r.parent ?? null) === id);
  const isOpen = (r: Row): boolean => open.get(r.id) ?? r.spread ?? true;
  const keys = behave(p, { root: node, items, mark, columns: () => 1 });
  function leaf(r: Row, above: ReadonlySet<string>): HTMLElement {
    // A row whose parent is itself, by mistake, is drawn once.
    const inside = above.has(r.id) ? [] : under(r.id), shown = isOpen(r), n = typeof r.unread === 'number' ? r.unread : 0;
    return itemOf('li', r, '', 'treeitem', { 'aria-expanded': inside.length ? shown : null },
      h('div', { class: 'leaf' }, h('i', { class: 'twist' }), r.icon ? glyph(r.icon, { flag: Boolean(r.unread) }) : null, h('span', {}, r.cells[0]), r.cells.slice(1), n ? h('b', { class: 'tally' }, LISTS.unread(n)) : null),
      inside.length && shown ? h('ul', { role: 'group' }, inside.map((one) => leaf(one, new Set([...above, r.id])))) : null);
  }
  function redraw(): void {
    const had = document.activeElement instanceof HTMLElement && node.contains(document.activeElement) ? document.activeElement.dataset.item : undefined, names = new Set(rows.map((r) => r.id));
    // A row whose parent is not in the list stands at the first level.
    replace(node, rows.filter((r) => r.parent === null || r.parent === undefined || !names.has(r.parent)).map((r) => leaf(r, new Set())));
    keys.settle();
    const to = had ? items().find((n) => n.dataset.item === had) : undefined;
    if (to && to !== document.activeElement) to.focus({ preventScroll: true });
  }
  function spread(id: string, now: boolean): void { open.set(id, now); redraw(); p.spreads?.(id, now); }
  on(node, 'click', (e) => { const li = (e.target as Element).closest('.twist')?.closest<HTMLElement>('[role=treeitem]');
  if (li?.hasAttribute('aria-expanded')) spread(li.dataset.item ?? '', li.getAttribute('aria-expanded') !== 'true'); }, p.signal);
  on(node, 'keydown', (e) => {
    const li = e.target as HTMLElement, id = li.dataset?.item, shown = li.getAttribute?.('aria-expanded');
    if (!id || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const right = e.key === 'ArrowRight';
    if (shown === (right ? 'false' : 'true')) spread(id, right);
    else if (right && shown === 'true') keys.go(li.querySelector<HTMLElement>('[role=treeitem]') ?? undefined);
    else if (!right) keys.go(li.parentElement?.closest<HTMLElement>('[role=treeitem]') ?? undefined);
  }, p.signal);
  return { node, chosen: keys.chosen, choose: keys.choose, focus: keys.focus, sort: () => null, draw(next) { rows = next; redraw(); } };
}
