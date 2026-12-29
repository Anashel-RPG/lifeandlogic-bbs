// follows: simple, view
// Like the home screen, Bulletin Boards shows conference and room icons above a divider and its announcements below. Each conference opens in its own window.
import { OWN } from '../../src/words/links';
import { EMPTY } from './opening';
import { wordsFor } from '../kit/api';
import { bands, button, divider, iconGrid, type Row } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { pictured } from '../kit/icons';
import { askTree, conferences, desk, hello, marks, me, quiet, tree, unreadOf } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { count } from '../kit/words';
import { TOOLS } from './desktop';
import { busy, fault, newsList } from './news';
import { insideOf, shelfOf } from './rules';
import { once, onlyOne } from './things';
import { SAY } from './words';

/** A name, and a word under it: a conference that is private, a room where people are. */
const named = (name: string, more: string | null): Kid => (more ? [name, ' ', h('small', {}, more)] : name);

async function fill(win: Win): Promise<Drawn> {
  const { signal } = win, place = h('div', {}), line = divider(), only = onlyOne(() => [top, news.list]);
  const top = iconGrid({ label: SAY.top, signal, chose: only(() => top) }), news = newsList(win, OWN.board, only(() => news.list), () => undefined);
  let trouble = '', ready = false;
  /** The list, by our question or by the one that the page asked before this window opened. */
  const came = (): Promise<void> => new Promise((go, no) => { tree.watch(() => { if (tree.get()) go(); }, signal); askTree().then(go, no); });
  /** The list, then its pictures: the names come with them. */
  async function ask(): Promise<void> {
    trouble = ''; ready = false;
    draw();
    if (!tree.get()) try { await came(); draw(); } catch (e) { if (signal.aborted) return; trouble = wordsFor(e); }
    // A member hears of a new conference on their line. A visitor has no such line, so their window asks each time that it opens.
    else if (!me()) void askTree().catch(quiet);
    await pictured(top.node);
    ready = true;
    if (signal.aborted) return;
    draw();
    if (!trouble) void news.ask(true);
  }
  /** What stands in the place of an empty list: it is on its way, it did not come, or there is nothing yet. */
  function instead(): HTMLElement {
    if (trouble) return fault(`${SAY.noBoard} ${trouble}`, () => void ask());
    if (!ready || !tree.get()) return busy(SAY.loading);
    const { says, act, go } = EMPTY.conferences;
    return h('div', { class: 'empty' }, h('p', {}, says), me()?.operator ? button(go, act) : null);
  }
  function draw(): void {
    const leaves = conferences(), shelf = shelfOf(leaves, tree.get()?.rooms ?? []), nothing = !ready || !shelf.length;
    bands(win, { tools: TOOLS, summary: [`${SAY.kind} \u00a0 ${SAY.heldFolders(shelf.length)} `, hello.get()?.board.name ?? ''], bottom: SAY.openOne, brief: '' });
    for (const node of [news.trouble, top.node, line, news.node]) node.hidden = nothing;
    place.replaceChildren(...(nothing ? [instead()] : []));
    top.draw(shelf.map((e): Row => ('room' in e ? { id: `room:${e.room.id}`, icon: 'chat', cells: [named(e.room.name, e.room.here ? SAY.here(e.room.here) : null)] }
      : { id: `conf:${e.leaf.id}`, icon: e.leaf.icon, unread: insideOf(leaves, e.leaf.id).some((id) => unreadOf(id) > 0), cells: [named(e.leaf.name, e.leaf.closed ? SAY.private : null)] })));
  }
  const again = once(() => { draw(); news.draw(); }, signal);
  win.body.classList.add('parted');
  win.body.append(place, news.trouble, top.node, line, news.node);
  for (const one of [desk, marks, tree, hello] as const) one.watch(again, signal);
  await ask();
  return {
    wants: ['board', 'desk', `conf:${OWN.board}`], chosen: () => [...top.chosen(), ...news.list.chosen()], focus: top.focus,
    // A message that was removed or put back changes no number, so its own word always asks.
    async refresh(heard) { draw(); if (!trouble) await news.ask(heard.startsWith('conf:')); },
  };
}
/** Four icons on a line, so that the eight boards stand in two lines above the announcements. */
const BOX = [130, 96, 700, 460] as const;
export const board: Screen = { kind: 'board', box: BOX, snug: () => BOX, title: SAY.board, who: 'anybody', fill };
