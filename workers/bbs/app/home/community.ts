// follows: simple, view
// Community shows the member boards this person can see, as icons or a list. Each board opens on its welcome screen.
import { bands, bar, button, iconGrid, rowList, type Row } from '../kit/controls';
import { h, on } from '../kit/dom';
import { pictured } from '../kit/icons';
import { desk, hello, homes, inHome, marks, tree, unreadOf, type Known } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { count, nameOf, number, when } from '../kit/words';
import { COMMUNITY as W } from './words';

/** The order of the list. Those that say the same are in the order of their names. */
const WAYS: Readonly<Record<string, (a: Known, b: Known) => number>> = {
  made: (a, b) => (b.home?.made ?? 0) - (a.home?.made ?? 0), members: (a, b) => (b.home?.members ?? 0) - (a.home?.members ?? 0), at: (a, b) => b.at - a.at, name: () => 0,
};
export const inOrder = (all: readonly Known[], by: string): readonly Known[] => [...all].sort((a, b) => WAYS[by]?.(a, b) || a.name.localeCompare(b.name));

/** The row that makes a BBS. */
export const NEW = 'new:home';
let shows: 'icons' | 'list' = 'icons', order = 'made';
async function fill(win: Win): Promise<Drawn> {
  const { signal } = win, grid = iconGrid({ label: W.title, class: 'whole', signal });
  const columns = (['name', 'by', 'members', 'made', 'at'] as const).map((key) => ({ key, label: W[key], plain: true }));
  const list = rowList({ label: W.title, class: 'homes-list', columns, signal });
  const icons = button('show-icons', W.icons, { press: () => turn('icons') }), rows = button('show-list', W.list, { press: () => turn('list') });
  const pick = h('select', { 'aria-label': W.order }, W.orders.map(([value, label]) => h('option', { value }, label))), nothing = h('div', { class: 'empty' }, h('p', {}, W.none));
  const strip = bar(h('div', { class: 'twins', role: 'group', 'aria-label': W.view }, icons, rows), h('div', { class: 'grow' }), h('label', {}, h('span', {}, W.order), pick));
  strip.classList.add('sorting');
  pick.value = order;
  on(pick, 'change', () => { order = pick.value; draw(); }, signal);
  function turn(to: typeof shows): void { shows = to; draw(); }
  const now = () => (shows === 'icons' ? grid : list);
  function draw(): void {
    const all = inOrder(homes(), order);
    bands(win, { tools: 'reply compose next search directory chat files help', summary: [W.count(all.length), hello.get()?.board.name ?? ''], bottom: W.open, brief: '' });
    for (const [one, is] of [[icons, shows === 'icons'], [rows, shows === 'list']] as const) one.setAttribute('aria-pressed', String(is));
    grid.node.hidden = shows !== 'icons'; list.node.hidden = shows !== 'list'; nothing.hidden = all.length > 0;
    const rowOf = (c: Known, cells: Row['cells']): Row => ({ id: `conf:${c.id}`, icon: c.icon, unread: Boolean(inHome(c.id)) && unreadOf(c.id) > 0, cells });
    // The first place is empty, with a plus: a BBS that is still to be made. A phone leaves it to the computer.
    const fresh = (cells: Row['cells']): Row => ({ id: NEW, icon: 'new-bbs', class: 'wide-only', cells });
    grid.draw([fresh([W.fresh]), ...all.map((c) => rowOf(c, [c.name]))]);
    list.draw([fresh([W.fresh, '', '', '', '']), ...all.map((c) => rowOf(c, [c.name, c.home ? nameOf(c.home.by) : '', c.home?.members === undefined ? '' : number(c.home.members), c.home?.made ? when(c.home.made) : '', c.at ? when(c.at) : '']))]);
  }
  draw();
  await pictured(grid.node);
  if (signal.aborted) return {};
  win.body.append(strip, nothing, grid.node, list.node);
  for (const one of [desk, marks, tree] as const) one.watch(draw, signal);
  return { wants: ['board', 'desk'], chosen: () => now().chosen(), focus: () => now().focus(), refresh: async () => { draw(); } };
}
export const community: Screen = { kind: 'community', box: [150, 84, 700, 420], title: W.title, fill };
