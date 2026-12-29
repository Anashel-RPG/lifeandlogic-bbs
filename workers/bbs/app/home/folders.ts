// follows: simple, door
// The folders of a BBS: the list at the left, the chosen one at the right. Each act is kept at once, and no message is ever deleted here.
import type { ConferenceView } from '../../src/shapes/conf';
import { learnView, viewOf } from '../conf/known';
import { call } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { button, choice, field, treeList, wrong } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { hello, me, tell } from '../kit/store';
import type { Win } from '../kit/types';
import { pickIcon } from './pick';
import { EDIT, MAKE } from './words';

export interface Folders { readonly node: HTMLElement; draw(): void; /** What is typed there and not kept yet. */ typed(): string }
export function foldersOf(win: Win, id: string): Folders {
  let chosen: string | null = null, icon = 'folder', busy = false;
  const all = () => viewOf(id)?.home?.folders ?? [], one = () => all().find((f) => f.id === chosen);
  const list = treeList({ label: EDIT.list, signal: win.signal, chose: ([item]) => { chosen = item?.split(':')[2] ?? null; show(); }, open: () => name.focus() });
  const named = field('folder', MAKE.name, '', { max: 60 }), name = named.querySelector('input')!, shown = h('span', {}), group = h('fieldset', { class: 'group' });
  const places = h('div', {}), shelves = h('div', {}), nothing = h('p', {}, EDIT.none);
  // The window keeps the other fields with Save. These have their own button.
  name.removeAttribute('name');
  const parentNow = (): string => places.querySelector('select')?.value ?? 'front';
  /** What a folder shows from the portal is the choice of an operator, on a board that has one. */
  const chooses = (): boolean => me()?.operator === true && hello.get()?.board.portal !== undefined, shelfNow = (): string => shelves.querySelector('select')?.value ?? one()?.shelf ?? 'none';

  /** Those where the chosen folder may stand: neither itself nor one that stands inside it. */
  function hosts(): readonly (readonly [string, string])[] {
    const under = (parent: string | null, depth: number): (readonly [string, string])[] => all().filter((f) => f.parent === parent && f.id !== chosen)
      .flatMap((f) => [[f.id, `${'\u2003'.repeat(depth)}${f.name}`] as const, ...under(f.id, depth + 1)]);
    return [['front', EDIT.first], ...under(null, 1)];
  }
  function show(): void {
    const now = one(), beside = now ? all().filter((f) => f.parent === now.parent) : [], at = now ? beside.indexOf(now) : -1;
    if (!now) chosen = null;
    icon = now?.icon ?? 'folder';
    name.value = now?.name ?? '';
    wrong(group, 'folder', '');
    const inside = choice('parent', EDIT.inside, hosts(), now?.parent ?? 'front');
    inside.querySelector('select')!.removeAttribute('name');
    places.replaceChildren(inside);
    const shows = choice('shelf', EDIT.shows, EDIT.shelves, now?.shelf ?? 'none');
    shows.querySelector('select')!.removeAttribute('name');
    shelves.replaceChildren(...(chooses() ? [shows] : []));
    shown.replaceChildren(glyph(icon));
    const choose = button('pick-icon', MAKE.pick, { press: () => void pickIcon(icon, choose).then((next) => { if (next) { icon = next; shown.replaceChildren(glyph(icon)); } }) });
    group.replaceChildren(h('legend', {}, now ? EDIT.one : EDIT.fresh), named, places, shelves, h('div', { class: 'home-icon' }, h('span', {}, MAKE.icon), shown, choose),
      h('div', { class: 'acts' }, button('keep-folder', now ? EDIT.keep : EDIT.add, { press: () => void keep() }),
        ...(now ? [button('folder-up', EDIT.up, { disabled: at <= 0, press: () => void move(beside[at - 1]!.id) }), button('folder-down', EDIT.down, { disabled: at >= beside.length - 1,
          press: () => void move(beside[at + 2]?.id ?? 'last') }), button('folder-remove', EDIT.remove, { press: () => void remove() }), button('folder-new', EDIT.fresh, { press: () => { list.choose([]);
          chosen = null; show(); name.focus(); } })] : [])));
  }
  function draw(): void {
    list.draw(all().map((f) => ({ id: `place:${id}:${f.id}`, parent: f.parent ? `place:${id}:${f.parent}` : null, icon: f.icon, cells: [f.name] })));
    nothing.hidden = all().length > 0;
    if (!typed()) show();
  }
  const typed = (): string => (name.value.trim() !== (one()?.name ?? '') || icon !== (one()?.icon ?? 'folder') || (places.firstChild !== null && parentNow() !== (one()?.parent ?? 'front'))
    || shelfNow() !== (one()?.shelf ?? 'none') ? `${name.value.trim()}|${icon}|${parentNow()}|${shelfNow()}` : '');
  async function act(run: () => Promise<ConferenceView>, sentence: string): Promise<ConferenceView | null> {
    if (busy) return null;
    busy = true;
    try {
      const view = await run();
      learnView(view);
      win.status('');
      say(sentence);
      tell(`conf:${id}`);
      return view;
    } catch (e) { tellTrouble(win, e, { full: EDIT.full, deep: EDIT.deep, parent: EDIT.parent }); return null; } finally { busy = false; }
  }
  const change = (what: object): Promise<ConferenceView> => call('PUT /api/homes/:id/folders', { id }, what);
  async function keep(): Promise<void> {
    const now = one(), called = name.value.trim(), had = new Set(all().map((f) => f.id)), parent = parentNow(), shelf = shelfNow();
    if (!called) { name.focus(); win.status(EDIT.noName); return; }
    const done = await act(() => change({ ...(now && { id: now.id }), name: called, icon, ...(parent !== (now?.parent ?? 'front') && { parent }),
      ...(shelf !== (now?.shelf ?? 'none') && { shelf }) }), now ? EDIT.saved : EDIT.added(called));
    if (!done) return;
    // The new one is chosen, or the same one stays: the next act is about it.
    chosen = now?.id ?? done.home?.folders.find((f) => !had.has(f.id))?.id ?? null;
    show(); draw();
    if (chosen) list.choose([`place:${id}:${chosen}`]);
  }
  async function move(before: string): Promise<void> { const now = one(); if (now && await act(() => change({ id: now.id, before }), EDIT.moved(now.name))) { show(); draw(); } }
  async function remove(): Promise<void> {
    const now = one();
    if (!now || await ask({ title: EDIT.removing(now.name), text: EDIT.removeText, choices: [['remove', EDIT.removeIt], ['stay', EDIT.stay]], main: 'stay', danger: 'remove' }) !== 'remove') return;
    if (await act(() => call('DELETE /api/homes/:id/folders/:folder', { id, folder: now.id }), EDIT.removed(now.name))) { chosen = null; show(); draw(); }
  }
  on(name, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void keep(); } }, win.signal);
  show();
  return { node: h('div', { class: 'home-folders' }, h('div', { class: 'rooms grow' }, nothing, list.node), group), draw, typed };
}
