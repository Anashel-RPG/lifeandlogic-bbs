// follows: view, simple, edge
// MailBox, and a folder. The board gives the order and the pages. What this device still holds stands in the same list.
import type { SortBy } from '../../src/shapes/base';
import type { Folder, LetterRow } from '../../src/shapes/mail';
import { call, isOff, troubleOf, wordsFor } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bands, button, rowList, type Row, type Sort } from '../kit/controls';
import { h, type Kid } from '../kit/dom';
import { waiting } from '../kit/offline';
import { open } from '../kit/port';
import { sent } from '../kit/sayings';
import { desk, hello, me, setMailUnread } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { size, until, when } from '../kit/words';
import { heldHere } from './drafts';
import { inside, joined, ordered, type Shown } from './rows';
import { ENVELOPE, MAIL as W } from './words';

/** What the lists said of each letter: a command knows from it what a letter is. */
export const known = new Map<string, Shown>();
export const knownFolders = new Map<string, Folder>();
const TOOLS = 'compose reply next flag search history directory chat files help';
const badge = (state: string, words: string): HTMLElement => h('span', { class: 'badge', data: { state } }, words);
const iconOf = (r: Shown): string => (r.row ? 'queued' : r.way === 'draft' ? 'draft' : r.priority !== 'normal' ? r.priority : 'message');

/** The word that a script and a sheet read on the row. The badge says it to the person. */
const stateOf = (r: Shown): { state?: string } => { const all = [r.row ?? (r.way === 'draft' ? 'unsent' : r.leaves ? 'waiting' : ''),
  r.unread ? 'unread' : ''].filter(Boolean).join(' '); return all ? { state: all } : {}; };

function rowOf(r: Shown): Row {
  const marks: Kid[] = [r.row === 'returned' ? badge('unsent', W.returned) : r.row === 'waiting' ? badge('waiting', W.waiting) : r.way === 'draft' ? badge('unsent', r.here ? W.here : W.unsent) : null,
    r.leaves ? badge('waiting', W.leaves(until(r.leaves))) : null, r.priority === 'urgent' ? badge('urgent', W.urgent) : r.priority === 'bulk' ? badge('unread', W.bulk) : null].filter(Boolean);
  const subject = r.subject || ENVELOPE.untitled;
  return {
    id: `${r.way === 'draft' ? 'draft' : 'letter'}:${r.id}`, icon: iconOf(r), unread: r.unread, ...stateOf(r), say: r.files ? W.files(r.files) : '',
    cells: [r.way === 'in' ? sent(r.who) : W.to(r.who), size(r.size), marks.length ? [h('span', { class: 'cut' }, subject), marks] : subject, when(r.at)],
  };
}
const folderRow = (f: Folder): Row => ({ id: `folder:${f.id}`, icon: f.id === 'trash' ? 'delete' : 'folder', unread: f.unread > 0,
  cells: [f.id === 'trash' ? W.trash : f.name, '', W.inside(f.count), ''], say: W.folder });

async function fill(win: Win): Promise<Drawn> {
  const { signal } = win, id = win.kind === 'mail' ? 'mailbox' : win.given.id ?? '', top = id === 'mailbox', trash = id === 'trash';
  // `sort` is the order that was asked. `has` is the one of the rows that are here: they differ while an answer is on its way.
  let folders: readonly Folder[] = [], letters: readonly LetterRow[] = [], next: string | null = null, sort: Sort | null = null, has: Sort | null = null, pages = 1, turn = 0,
    there = true, wanted: readonly string[] = [], drawing = false;
  const list = rowList({
    label: W.list, signal, many: true, empty: W.empty, columns: Object.entries(W.columns).map(([key, label]) => ({ key, label })),
    sorted: async (now) => { sort = now; try { await load(1); } catch (e) { sort = has; tellTrouble(win, e); } return sort; },
    more: () => { if (next !== null) void more().catch((e: unknown) => tellTrouble(win, e)); },
    // A row that a new order puts on a later page stays the one that the person chose, and comes back chosen.
    chose: (ids) => { if (!drawing) wanted = ids; },
  });
  const foot = top ? null : h('div', { class: 'filefoot' }, h('span', { class: 'grow' }, trash ? W.trashNote : ''),
    trash ? null : [button('new-folder', W.newFolder), button('rename', W.rename, { press: (e) => { void open('new-folder', { rename: id }, { from: e.currentTarget as Element }); } })]);
  const page = (by: Sort | null, from: string | null) =>
    call('GET /api/mail', {}, { folder: id, ...(from ? { next: from } : {}), ...(by ? { sort: by.by as SortBy, down: by.down } : {}) }, { signal });

  function draw(): void {
    const own = top ? joined(letters, heldHere(), waiting.get()) : letters, rows = has && !there ? ordered(own, has.by as SortBy, has.down) : own, here = folders.find((f) => f.id === id);
    for (const f of folders) knownFolders.set(f.id, f);
    for (const r of rows) known.set(r.id, r);
    const all = [...inside(folders, top ? null : id).map(folderRow), ...rows.map(rowOf)], back = all.map((r) => r.id).filter((r) => wanted.includes(r));
    drawing = true;
    list.draw(all);
    if (back.join() !== list.chosen().join()) list.choose(back);
    drawing = false;
    const title = top ? W.title : trash ? W.trash : here?.name ?? W.folder, unread = top ? desk.get()?.mail.unread ?? 0 : here?.unread ?? 0;
    win.title(title);
    bands(win, { summary: [[title, ' \u00a0 ', h('b', {}, W.unread(unread)), h('span', { data: { member: '' } }, me()?.name ?? '')]], bottom: hello.get()?.board.name ?? '', brief: unread ? W.unread(unread) : '' });
  }
  /** Every page that the person had is asked again, so that a long list stays as long. */
  async function load(many = pages): Promise<void> {
    const mine = ++turn, by = sort;
    try {
      const all: LetterRow[] = [];
      let from: string | null = null, n = 0;
      do { const got = await page(by, from); all.push(...got.rows); from = got.next; n++; } while (from !== null && n < many);
      if (mine !== turn) return;
      letters = all; next = from; there = true; has = by; pages = many;
      win.status('');
    } catch (e) {
      if (mine !== turn || signal.aborted) return;
      // The order that was asked is not on this device: what is here is put in that order.
      if (!troubleOf(e)) throw e;
      if (!isOff(e)) {
        if (troubleOf(e)!.code === 'NOT_FOUND') { letters = []; next = null; }
        // The new order did not come: the rows and the heading keep the one that they had.
        sort = has;
        win.status(wordsFor(e, { NOT_FOUND: W.goneFolder }));
        draw();
        return;
      }
      there = false; has = by;
      if (!letters.length) win.status(wordsFor(e));
    }
    draw();
  }
  async function more(): Promise<void> {
    const mine = turn, got = await page(has, next);
    if (mine !== turn) return;
    const had = new Set(letters.map((r) => r.id));
    letters = [...letters, ...got.rows.filter((r) => !had.has(r.id))]; next = got.next; pages++;
    draw();
  }
  async function askFolders(): Promise<void> { try { folders = (await call('GET /api/mail/folders', {}, undefined, { signal })).rows; } catch (e) { if (signal.aborted || !troubleOf(e)) throw e; } }

  bands(win, { tools: TOOLS });
  win.body.append(list.node, ...(foot ? [foot] : []));
  await Promise.all([askFolders(), load()]);
  draw();
  if (top) { waiting.watch(draw, signal); desk.watch(draw, signal); }
  return {
    wants: ['mail', 'online'], chosen: list.chosen, focus: list.focus,
    async refresh() { await Promise.all([askFolders(), load()]); draw(); },
  };
}
/** A letter was read or marked here: every list and the count say it before the board does. */
export function countUnread(by: number): void { const now = desk.get()?.mail.unread; if (now !== undefined) setMailUnread(Math.max(0, now + by)); }

export const mail: Screen = { kind: 'mail', box: [122, 144, 744, 375], title: W.title, fill };
export const folder: Screen = { kind: 'folder', box: [136, 170, 700, 350], title: (given) => (given.id === 'trash' ? W.trash : knownFolders.get(given.id ?? '')?.name ?? W.folder), fill };
