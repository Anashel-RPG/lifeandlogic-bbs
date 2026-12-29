// follows: view, simple
// The announcements of one window, under the icons of the home screen or of Bulletin Boards. Each window has its own, `folder` says which. Newest first, or in the order of a heading, and the next pages as the list goes down.
import type { SortBy } from '../../src/shapes/base';
import type { PostRow } from '../../src/shapes/conf';
import { openPost } from '../conf/acts';
import { askView, learn, viewOf } from '../conf/known';
import { call, wordsFor } from '../kit/api';
import { button, rowList, type List, type Row, type Sort } from '../kit/controls';
import { h } from '../kit/dom';
import { askTree, conferences, isUnread, me, quiet, tree, type Known } from '../kit/store';
import type { Win } from '../kit/types';
import { nameOf, size, when } from '../kit/words';
import { SAY } from './words';

export const busy = (words: string): HTMLElement => h('div', { class: 'busy', role: 'status' }, h('i', {}, h('b')), h('span', {}, words));
export const fault = (words: string, again: () => void): HTMLElement =>
  h('div', { class: 'fault', role: 'alert' }, h('p', {}, words), button('retry', SAY.again, { press: again }));

const COLUMNS = (['who', 'size', 'subject', 'at'] as const).map((key) => ({ key, label: SAY[key] }));
export interface News {
  /** `trouble` stands at the top of the window: under the icons, its button would be out of sight. */
  readonly node: HTMLElement; readonly trouble: HTMLElement; readonly list: List;
  count(): number; more(): boolean; draw(): void;
  /** Asks again only when something was posted, unless `always`. */
  ask(always?: boolean): Promise<void>;
}

export function newsList(win: Win, folder: string, chose: (ids: readonly string[]) => void, drawn: () => void): News {
  // `sort` is the order that was asked. `has` is the one of the rows that are here.
  let rows: readonly PostRow[] = [], sort: Sort | null = null, has: Sort | null = null, next: string | null = null, seen = '', asking: string | null = null;
  let more = false, ready = false, reading = false, turn = 0;
  const news = (): Known | null => conferences().find((c) => c.id === folder) ?? null, place = h('div', {}), trouble = h('div', {});
  const list = rowList({
    label: SAY.news, columns: COLUMNS, signal: win.signal, chose, empty: SAY.noneHere,
    open: (id) => { const [, conference = '', n = ''] = id.split(':'); void openPost({ conference, n: Number(n) }, document.activeElement); },
    sorted: async (now) => { sort = now; await ask(true); return sort; }, more: () => (more && !reading ? page() : undefined),
  });
  const say = (node: HTMLElement | null): void => { trouble.replaceChildren(); place.replaceChildren(...(node ? [node] : [])); };
  const rowOf = (r: PostRow, conference: string): Row => ({
    id: `post:${conference}:${r.n}`, icon: r.files ? 'attached' : 'message', unread: isUnread(conference, r.n),
    cells: [nameOf(r.from), size(r.size), r.subject, when(r.at)], ...(r.files ? { say: SAY.files(r.files) } : {}),
  });
  function draw(): void {
    const id = news()?.id ?? '';
    list.node.hidden = !ready || trouble.hasChildNodes();
    if (ready) list.draw(rows.map((r) => rowOf(r, id)));
    drawn();
  }
  /** What it is now: its folder and its last number. */
  const state = (): string => { const one = news(); return one ? `${one.id}:${one.last}` : ''; };
  function failed(e: unknown): void {
    ready = true;
    say(null);
    trouble.append(h('div', { class: 'banner', role: 'alert' }, h('p', {}, `${tree.get() ? SAY.noPosts : SAY.noBoard} ${wordsFor(e)}`),
      button('retry', SAY.again, { press: () => { ready = false; void ask(true); } })));
  }
  const listed = (all: readonly PostRow[]): readonly PostRow[] => all.filter((r) => r.state === 'live');
  /** The answer of an older question never replaces the one of a newer question. */
  async function read(fresh: boolean): Promise<void> {
    const mine = fresh ? ++turn : turn;
    if (!tree.get()) {
      // The Desktop of a visitor is there before the list of the conferences.
      say(busy(SAY.loading));
      draw();
      try { await askTree(); } catch (e) { if (!win.signal.aborted && mine === turn) { failed(e); draw(); } return; }
      if (win.signal.aborted || mine !== turn) return;
    }
    const one = news();
    if (!one) { rows = []; ready = true; say(null); draw(); return; }
    if (!ready) say(busy(SAY.loading));
    const at = state(), by = sort;
    reading = true;
    if (fresh) asking = at;
    try {
      const low = rows.length ? Math.min(...rows.map((r) => r.n)) : 0;
      const asked = by
        ? { sort: by.by as SortBy, down: by.down, ...(!fresh && next ? { next } : {}) }
        : !fresh && low ? { before: low } : {};
      const got = await call('GET /api/conferences/:id/posts', { id: one.id }, asked, { signal: win.signal });
      if (mine !== turn) return;
      // The commands of a message need its row and the right of this person here: without them, Delete finds nothing to act on.
      learn(one.id, got.rows);
      if (me() && !viewOf(one.id)) await askView(one.id, win.signal).catch(quiet);
      if (win.signal.aborted || mine !== turn) return;
      const page = listed(by ? got.rows : [...got.rows].sort((a, b) => b.n - a.n)), had = fresh ? [] : rows, known = new Set(had.map((r) => r.n));
      rows = [...had, ...page.filter((r) => !known.has(r.n))];
      next = got.next ?? null; more = got.more && got.rows.length > 0; ready = true; has = by;
      seen = at;
      say(null);
    } catch (e) {
      if (win.signal.aborted || mine !== turn) return;
      // What was already read stays on the screen in its order, and the window says why nothing newer came.
      if (ready && rows.length) { sort = has; win.status(wordsFor(e)); } else failed(e);
    } finally { if (mine === turn) { reading = false; asking = null; } }
    draw();
  }
  const page = (): Promise<void> => read(false);
  async function ask(always = false): Promise<void> {
    const now = state();
    if (!always && asking === now) return;
    if (always || !ready || seen !== now) await read(true); else draw();
  }
  return { node: h('div', { class: 'below' }, list.node, place), trouble, list, count: () => rows.length, more: () => more, draw, ask };
}
