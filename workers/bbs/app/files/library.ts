// follows: view, simple
// The File Library: the files of a conference of kind « library ». What one row shows comes from the board in one answer, a page at a time.
import type { Page } from '../../src/shapes/base';
import type { ConferenceView } from '../../src/shapes/conf';
import type { LibraryRow } from '../../src/shapes/files';
import { call } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bands, button } from '../kit/controls';
import { h, on, replace, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { open } from '../kit/port';
import { conferences, hello, isUnread, markRead, me, settings } from '../kit/store';
import type { Drawn, Place, Screen, Win } from '../kit/types';
import { number, size } from '../kit/words';
import { fileIcon, viewerOf } from '../mail/envelope';
import { ENVELOPE } from '../mail/words';
import { addTo, cardsOf } from './adding';
import { takers } from './attach';
import { givenOf } from './door';
import { bare, LIB, TYPE } from './words';
import { openLocal } from './viewer';

interface Here { readonly id: string; name: string; view: ConferenceView | null; rows: readonly LibraryRow[]; next: string | null; pick(): void }
/** What each library window shows, for the commands of the menus. */
const shown = new Map<string, Here>();
export const libraryAt = (at: Place): Here | null => (at.kind === 'files' && at.win ? shown.get(at.win.key) ?? null : null);
export const rowAt = (at: Place): LibraryRow | null => { const id = at.chosen[0]?.startsWith('file:') ? at.chosen[0].slice(5) : ''; return libraryAt(at)?.rows.find((r) => r.file.id === id) ?? null; };

/** Who waits for approval keeps their own file, and those who approve open it too. For the others it is a title. */
export const opens = (here: Pick<Here, 'view'>, row: LibraryRow): boolean => !row.pending || here.view?.can.approve === true || row.by === me()?.name;
export function view(here: Here, row: LibraryRow, from: Element | null): void {
  const kind = viewerOf(row.file.type);
  if (kind && opens(here, row)) void open(kind, givenOf(row.file, row.file.path), { from });
}
/** The browser keeps the file by itself. The link is in the page only for the time of the press. */
export function download(name: string, href: string): void {
  const link = h('a', { href, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  say(LIB.sent(name));
}
const conferenceOf = (win: Win): string => win.given['id'] || conferences().find((c) => c.kind === 'library')?.id || '';

function line(here: Here, row: LibraryRow, fresh: ReadonlySet<number>): HTMLElement {
  const { file, n } = row, name = bare(file.name), kind = viewerOf(file.type), flag = fresh.has(n);
  const facts = [file.name, opens(here, row) ? size(file.size) : '', row.about, row.downloads ? LIB.downloads(number(row.downloads), row.downloads === 1) : ''].filter(Boolean).join(' · ');
  return h('tr', { data: { item: `file:${file.id}`, n } }, h('td', {}, glyph(fileIcon(file.type), { flag }), flag ? h('span', { class: 'sr' }, LIB.unread) : null),
    h('td', {}, h('b', {}, name), h('small', {}, facts), row.pending ? h('span', { class: 'badge', data: { state: 'pending' } }, LIB.pending) : null),
    h('td', {}, row.by), h('td', {}, !opens(here, row) ? null : kind ? h('button', { type: 'button', data: { go: 'view' }, 'aria-label': LIB.viewOne(name) }, LIB.view)
      : h('a', { class: 'file-action', href: file.path, download: file.name, data: { go: 'download' }, 'aria-label': LIB.downloadOne(name) }, LIB.download(TYPE[file.type]))));
}

async function fill(win: Win): Promise<Drawn> {
  const { signal } = win, id = conferenceOf(win), board = hello.get()?.board.name ?? '', body = h('tbody'), fresh = new Set<number>();
  const here: Here = { id, name: conferences().find((c) => c.id === id)?.name ?? LIB.title, view: null, rows: [], next: null, pick: () => {} };
  shown.set(win.key, here);
  signal.addEventListener('abort', () => { if (shown.get(win.key) === here) shown.delete(win.key); }, { once: true });
  bands(win, { tools: 'search directory help', summary: [here.name, board], bottom: LIB.bottom, brief: '' });
  win.title(here.name);
  if (!id) {
    win.body.append(h('div', { class: 'empty' }, glyph('files'), h('p', {}, LIB.noLibrary)));
    return { wants: ['board'], refresh: () => { if (conferenceOf(win)) void win.close().then(() => open('files')); } };
  }

  const table = h('table', { class: 'library', 'aria-label': LIB.files }, h('thead', {}, h('tr', {}, h('th'), ...[LIB.file, LIB.by, LIB.act].map((t) => h('th', { scope: 'col' }, t)))), body);
  const empty = h('div', { class: 'empty', hidden: true }, glyph('files'), h('p', {}, LIB.none)), adding = h('div');
  const rest = h('div', { class: 'rest', hidden: true }, button('more', LIB.more, { press: () => void more() }));
  const file = h('input', { type: 'file', accept: 'image/*,video/*,audio/*', name: 'media' });
  on(file, 'change', () => { const one = file.files?.[0]; file.value = ''; if (!one) return; if (openLocal(one, file)) win.status(''); else win.status(LIB.notMedia); }, signal);
  const take = takers((files) => {
    for (const one of files) adding.append(addTo({ id, name: here.name }, one));
    adding.lastElementChild?.scrollIntoView({ block: 'nearest' });
    adding.lastElementChild?.querySelector<HTMLElement>('[name=about]')?.focus({ preventScroll: true });
  }, signal, LIB.add);
  const local = h('label', { class: 'file-action' }, LIB.local, file), foot = h('div', { class: 'filefoot' }, h('span', { class: 'grow' }, LIB.hint), local);
  here.pick = take.pick;
  adding.append(...cardsOf(id));
  win.body.append(table, empty, rest, adding, foot);

  function draw(): void {
    replace(body, here.rows.map((row) => line(here, row, fresh)));
    table.hidden = !here.rows.length;
    empty.hidden = here.rows.length > 0;
    rest.hidden = here.next === null;
    const many = here.next === null ? LIB.all(number(here.rows.length), here.rows.length === 1) : LIB.first(number(here.rows.length));
    bands(win, { summary: [here.name, `${many} · ${board}`], brief: here.rows.length ? many : '' });
  }
  /** What is new keeps its flag while the window is open, and is read for the counts at once. */
  function seen(rows: readonly LibraryRow[]): void {
    const news = rows.filter((r) => isUnread(id, r.n)).map((r) => r.n);
    for (const n of news) fresh.add(n);
    if (news.length) markRead(id, ...news);
  }
  /** Asks again as many pages as the window shows, so that a file that comes or goes moves nothing else. */
  async function read(): Promise<void> {
    const rows: LibraryRow[] = [], least = here.rows.length;
    let next: string | null = null;
    do {
      const page: Page<LibraryRow> = await call('GET /api/conferences/:id/library', { id }, next ? { next } : {}, { signal });
      rows.push(...page.rows);
      next = page.next;
    } while (next !== null && rows.length < least);
    Object.assign(here, { rows, next });
    seen(rows);
  }
  async function more(): Promise<void> {
    if (here.next === null) return;
    try {
      const page = await call('GET /api/conferences/:id/library', { id }, { next: here.next }, { signal }), had = new Set(here.rows.map((r) => r.file.id));
      Object.assign(here, { rows: [...here.rows, ...page.rows.filter((r) => !had.has(r.file.id))], next: page.next });
      seen(page.rows);
      draw();
    } catch (e) { tellTrouble(win, e); }
  }
  const refresh = async (): Promise<void> => {
    try {
      const [view] = await Promise.all([call('GET /api/conferences/:id', { id }, undefined, { signal }), read()]);
      here.view = view; here.name = view.name;
      win.title(view.name);
      for (const node of take.nodes) if (view.can.post) local.before(node); else node.remove();
      win.status('');
      draw();
    } catch (e) { tellTrouble(win, e); }
  };

  // ── The row that the menus act on: the last one that was pressed, or that holds the focus ──
  let last = '', told = false;
  /** A press on a file that no window shows says so. The next press takes the sentence away. */
  const show = (row: LibraryRow, from: Element | null): void => {
    told = opens(here, row) && !viewerOf(row.file.type);
    if (told) win.status(ENVELOPE.noWindow); else view(here, row, from);
  };
  const mark = (item: string): void => { last = item; for (const row of body.children) row.classList.toggle('selected', (row as HTMLElement).dataset['item'] === item); };
  const itemOf = (e: Event): string => (e.target as Element).closest<HTMLElement>('tr[data-item]')?.dataset['item'] ?? '';
  const rowOf = (item: string): LibraryRow | undefined => here.rows.find((r) => `file:${r.file.id}` === item);
  on(body, 'focusin', (e) => { const item = itemOf(e); if (item && body.querySelector('.selected')) mark(item); else last = item; }, signal);
  on(body, 'click', (e) => {
    const item = itemOf(e), row = rowOf(item), target = e.target as Element, act = target.closest('button,a');
    if (!row) return;
    mark(item);
    if (told) { told = false; win.status(''); }
    // The browser follows the link by itself: the shell must not download it a second time.
    if (act) e.stopPropagation();
    if (act?.matches('[data-go=view]') || (!act && settings().single)) show(row, act ?? target);
  }, signal);
  on(body, 'dblclick', (e) => {
    const row = rowOf(itemOf(e));
    if (row && !settings().single && !(e.target as Element).closest('button,a')) show(row, body.querySelector('.selected button'));
  }, signal);
  on(body, 'contextmenu', (e) => { const item = itemOf(e); if (item) mark(item); }, signal);

  await refresh();
  return { wants: [`conf:${id}`, `rights:${id}`], refresh, chosen: () => (last && rowOf(last) ? [last] : []) };
}
export const files: Screen = { kind: 'files', box: [125, 110, 710, 465], title: LIB.title, fill };
