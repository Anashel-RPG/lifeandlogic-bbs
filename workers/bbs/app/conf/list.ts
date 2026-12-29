// follows: simple, need, quiet
// The window of a conference: the conferences inside it, then its discussions with their newest answers, or its messages in the order of a heading. The chosen message shows beside them.
import type { PostRow } from '../../src/shapes/conf';
import { EMPTY } from '../desk/opening';
import { call, troubleOf, wordsFor } from '../kit/api';
import { tellBriefly, tellTrouble } from '../kit/ask';
import { bands, bar, button, check, divider, iconGrid, rowList, type List, type Row, type Sort } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { blocked, conferences, desk, markRead, marks, me, quiet, tree, unreadOf } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { number } from '../kit/words';
import { commands, openItem } from './acts';
import { beside } from './beside';
import { Feed, NEWEST } from './feed';
import { filterOf, type Filter, type Pick } from './filter';
import { countOf, lettersOf, matches, type Kept } from './kept';
import { askView, besides, calm, decided, itemOf, learn, nameOfConference, orders, rowOf, setTools, spotOf, summaryOf, viewOf } from './known';
import { lineOf, moreOf, talkLines, type Folds } from './lines';
import { noticesOf } from './notices';
import { TalkFeed } from './talks';
import { FILTER, LIST, roleName, TALK } from './words';

const TOOLS = 'compose reply next flag search history directory chat files help';
const COLUMNS = [{ key: 'who', label: LIST.who }, { key: 'size', label: LIST.size }, { key: 'subject', label: LIST.subject }, { key: 'at', label: LIST.at, down: true }];
const numberOf = (item = ''): number => spotOf(item)?.n ?? 0;

/** The inside of a member's BBS, or of one of its folders: its folders take the place of the conferences, and its messages are those of this place alone. */
export interface Inside { readonly folder: string; readonly tools: string; readonly above: HTMLElement; readonly rows: () => readonly Row[]; readonly title: () => string; readonly drawn: () => void }
/** Where the person was in a list. */
interface Spot { readonly wanted: Set<string>; readonly top: number }
const fill = (win: Win): Promise<Drawn> => listIn(win);
export async function listIn(win: Win, home?: Inside): Promise<Drawn> {
  const id = win.given['id'] ?? '', { signal } = win, rows = h('div', { class: 'pane mail-list' }), nothing = h('div', { class: 'empty' });
  const folder = home ? { folder: home.folder } : {}, whole = !home || home.folder === 'front';
  const feedOf = (only: Pick['only'] | object = {}): Feed => new Feed((asked) => call('GET /api/conferences/:id/posts', { id }, { ...asked, ...folder, ...only }, { signal }), (e) => troubleOf(e)?.code === 'NOT_FOUND');
  const flat = feedOf();
  const talks = new TalkFeed({ talks: (asked) => call('GET /api/conferences/:id/talks', { id }, { ...asked, ...folder }, { signal }),
    older: (thread, before) => call('GET /api/conferences/:id/talks/:n', { id, n: thread }, { before, ...folder }, { signal }) });
  const folds: Folds = new Map();
  let nested = true, list: List | null = null, ready = false, wanted = new Set<string>(), drawing = false, keys = false, over = 0;
  /** What the filter keeps. `before`: the list as it was, for when the filter goes. `left`: the results that « Show in Thread » left. */
  let kept: Kept | null = null, before: Spot | null = null, left: { readonly kept: Kept; readonly spot: Spot } | null = null, filter: Filter | null = null, asking = 0;
  const sortNow = (): Sort | null => (kept ? kept.sort : nested ? null : flat.sort), spot = (): Spot => ({ wanted, top: list?.node.scrollTop ?? 0 });
  const place = () => ({ win, kind: win.kind, given: win.given, chosen: chosen(), from: null });
  const chosen = (): readonly string[] => { const kids = grid.chosen(); return kids.length ? kids : list?.chosen().filter((item) => moreOf(item) === null) ?? []; };
  const tools = (): void => setTools(win, commands, place());

  // ── The conferences inside this one ──
  const grid = iconGrid({ label: LIST.inside(nameOfConference(id)), class: 'places', signal, open: (item) => void openItem(item, win),
    chose: (ids) => { if (ids.length) { wanted = new Set(); list?.choose([]); side.show(null); } tools(); } });
  const line = divider();
  function drawInside(): void {
    const all = home ? home.rows() : conferences().filter((c) => c.parent === id).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
      .map((c): Row => ({ id: `conf:${c.id}`, cells: [c.name], icon: c.icon, unread: unreadOf(c.id) }));
    // Give Language Rooms the full window. If its operator adds a discussion, keep it readable below the rooms.
    const rooms = id === 'c-languages' && all.length > 0 && !here().length && !kept;
    grid.node.hidden = !all.length;
    grid.node.classList.toggle('places', !rooms);
    grid.node.classList.toggle('scroll', rooms);
    grid.node.classList.toggle('three', rooms);
    line.hidden = !all.length || rooms;
    side.node.hidden = rooms;
    grid.draw(all);
  }

  // ── The order ──
  const byThread = check('thread', TALK.byThread, true), box = byThread.querySelector('input')!;
  const newest = button('newest', TALK.newest, { press: () => void turn(true) }), oldest = button('oldest', TALK.oldest, { press: () => void turn(false) });
  const ways = h('div', { class: 'joined', role: 'group', 'aria-label': TALK.order }, newest, oldest);
  const again = h('button', { type: 'button', class: 'bare refresh', 'aria-label': TALK.refresh, data: { go: 'refresh' }, on: { click: (e) => { e.stopPropagation(); void renew(); } } }, glyph('refresh'));
  const side = beside(win, id, rows, { pick: (n) => void go(n), turned: () => band?.turned() });
  // A BBS shows them in its first window, and its folders have none.
  const band = !whole ? null : noticesOf(win, id, { paper: (node) => !side.node.hidden && side.paper(node), alone: () => { wanted = new Set(); list?.choose([]); side.show(null); buttons(); } });
  // On a phone the headings and these buttons are one button. `thread` is the discussions, and the others are the headings.
  const pick = h('select', { class: 'pick-order', 'aria-label': TALK.ordered }, TALK.orders.map(([by, down, up]) => { const both = [h('option', { value: `${by} down` }, down), h('option', { value: `${by} up` }, up)];
    return by === 'thread' || by === 'at' || by === 'size' ? both : both.reverse(); }));
  const around = button('show-thread', FILTER.inThread, { press: () => void inThread(one()) }), results = button('back-results', FILTER.results, { press: () => toResults() });
  const strip = bar(byThread, ways, pick, around, results, h('div', { class: 'grow' }), again, side.toggle);
  strip.classList.add('order');
  function buttons(): void {
    box.checked = nested && !kept; ways.hidden = !nested || Boolean(kept);
    const sort = sortNow();
    pick.value = sort ? `${sort.by} ${sort.down ? 'down' : 'up'}` : `thread ${talks.down ? 'down' : 'up'}`;
    around.hidden = !kept || !one(); results.hidden = !left || Boolean(kept);
    // A phone has room for one of them: the way to the discussion, or back, stands in the place of the order.
    pick.hidden = !around.hidden || !results.hidden;
    newest.setAttribute('aria-pressed', String(talks.down)); oldest.setAttribute('aria-pressed', String(!talks.down));
  }
  on(box, 'change', () => void (kept ? inThread(one()) : order(box.checked ? null : NEWEST)), signal);
  on(pick, 'change', () => void picks(pick.value), signal);
  async function picks(value: string): Promise<void> {
    const [by, way] = value.split(' ') as [string, string], down = way === 'down';
    if (by !== 'thread') { await order({ by, down }); return; }
    if (kept) await inThread(one()); else if (!nested) await order(null);
    if (nested) await turn(down);
  }
  async function turn(down: boolean): Promise<void> {
    if (down === talks.down) return;
    try { await talks.start(down); toTop(); drawRows(); } catch (e) { tellTrouble(win, e); }
    buttons();
  }
  async function renew(): Promise<void> {
    again.classList.add('turning');
    try { if (await refresh('')) tellBriefly(win, TALK.fresh); } finally { again.classList.remove('turning'); }
  }

  // ── The messages ──
  function made(sort: Sort | null): List {
    const one = rowList({
      label: LIST.label(nameOfConference(id)), columns: COLUMNS, sort, many: true, signal, empty: nothing, open: (item) => { const thread = moreOf(item);
        if (thread === null) void openItem(item, win); else void unfold(thread); },
      // Beside its preview a message is chosen with one press, and opened in its own window with two.
      get picks() { return side.visible(); },
      sorted: async (next) => { await order(next, true); return sortNow(); }, more: () => void more(),
      // A row that a new order puts out of sight stays the one that the person chose, and comes back chosen.
      chose: (ids) => { if (!drawing) { wanted = new Set(ids); if (ids.length) grid.choose([]); look(keys ? 150 : 0); buttons(); } tools(); },
    });
    one.node.className = 'scroll mail-rows';
    on(one.node, 'pointerover', (e) => {
      // A message under the pointer is asked for, so that a press shows it at once.
      const n = numberOf((e.target as Element).closest<HTMLElement>('.row')?.dataset.item);
      clearTimeout(over);
      if (n && e.pointerType === 'mouse') over = window.setTimeout(() => side.ahead(n), 40);
    }, signal);
    // The row above stays where it is: somebody may be writing in its filter.
    if (list) list.node.replaceWith(one.node); else rows.replaceChildren(strip, one.node);
    return one;
  }
  /** The one message that is chosen, or 0. */
  const one = (): number => { const all = [...wanted].filter((item) => numberOf(item)); return all.length === 1 ? numberOf(all[0]) : 0; };
  /** The preview shows it. */
  function look(delay = 0): void {
    const n = one(), row = n ? rowAt(itemOf(id, n)) : null;
    band?.left();
    side.show(n || null, delay);
    if (delay === 0) for (const next of [row?.nextElementSibling, row?.previousElementSibling]) { const n = numberOf((next as HTMLElement | null | undefined)?.dataset.item); if (n) side.ahead(n); }
  }
  const rowAt = (item: string): HTMLElement | null => list?.node.querySelector<HTMLElement>(`[data-item="${CSS.escape(item)}"]`) ?? null;
  const toTop = (): void => { if (list) list.node.scrollTop = 0; };
  const known = (row: PostRow): PostRow => learn(id, [row])[0]!, here = (): readonly PostRow[] => (nested ? talks.rows() : flat.list());
  /** The rows of the list, where they stand one by one. */
  const shown = (): readonly PostRow[] => (kept ? kept.feed?.list() ?? matches(here(), kept.name, kept.sort) : flat.list());
  function drawRows(): void {
    if (!list || !ready) return;
    const view = viewOf(id), first = view?.can.post ? EMPTY.conference : EMPTY.readOnlyConference, state = filter?.state();
    if (kept) nothing.replaceChildren(h('p', {}, kept.feed || state === 'none' ? FILTER.none : state === 'asks' ? FILTER.looks : FILTER.choose), button('clear-filter', FILTER.clear, { press: () => filter?.clear() }));
    else nothing.replaceChildren(h('p', {}, view && !view.can.read ? LIST.noTitles : first.says), h('button', { type: 'button', data: { go: first.go } }, first.act));
    drawing = true;
    list.node.classList.toggle('nested', nested && !kept);
    list.draw(nested && !kept ? talkLines(id, talks, folds, known) : shown().map((row) => lineOf(id, known(row))));
    const back = [...wanted].filter((item) => rowAt(item));
    if (back.length !== list.chosen().length || back.some((item) => !list!.chosen().includes(item))) list.choose(back);
    drawing = false;
    // Nobody can read these any more, so they are not something to read.
    const never = [...(nested ? talks : flat).gone, ...here().filter((row) => row.state === 'removed' || row.state === 'refused').map((row) => row.n)];
    if (never.length) queueMicrotask(() => { if (!signal.aborted) markRead(id, ...never); });
  }
  function drawBands(): void {
    const view = viewOf(id), waits = view?.can.approve && view.pending ? h('span', { class: 'badge', data: { state: 'pending' } }, LIST.toApprove(number(view.pending))) : null;
    win.title(home?.title() ?? nameOfConference(id));
    const n = kept ? countOf(kept, shown()) : 0, all = number(n);
    const words = !kept ? '' : !kept.feed ? FILTER.matches(n, all) : !home && view ? FILTER.of(all, number(view.count)) : FILTER.messages(n, all), unread = me() && whole ? unreadOf(id) : 0;
    bands(win, { summary: [summaryOf(id, waits, whole, kept ? h('div', { data: { kept: '' } }, words) : null)], bottom: !view ? '' : me() ? roleName(view.role) : LIST.visitor,
      brief: words || waits?.textContent || (unread ? LIST.unread(number(unread)) : '') });
    home?.drawn();
    tools();
  }
  const draw = (): void => {
    drawInside(); drawRows(); drawBands();
    if (ready && !side.node.hidden) filter ??= filterOf(win, { after: ways, ask: (q) => call('GET /api/conferences/:id/find', { id }, { q, ...folder }, { signal }),
      typed, picked: (one) => void picked(one), turned: () => { if (kept && !kept.feed) drawRows(); } });
  };
  async function more(): Promise<void> { try { await (kept ? kept.feed?.next() : nested ? talks.page() : flat.next()); drawRows(); } catch (e) { tellTrouble(win, e); } }
  /** Null: the discussions. What the filter keeps takes the order of a heading too, and the discussions take the filter off. */
  async function order(sort: Sort | null, pressed = false): Promise<void> {
    if (kept && sort) { await orderKept(kept, sort, pressed); return; }
    if (kept) { filter?.put(''); kept = before = null; drawBands(); }
    left = null;
    const was = { nested, sort: flat.sort };
    try {
      if (sort) await flat.start(sort); else await talks.start();
      nested = !sort;
      if (!pressed) list = made(sort);
      toTop();
    } catch (e) {
      // The arrow says the order that the rows really have.
      flat.sort = was.sort; nested = was.nested; list = made(sortNow()); tellTrouble(win, e);
    }
    buttons();
    drawRows();
  }

  // ── The filter ──
  async function orderKept(now: Kept, sort: Sort, pressed: boolean): Promise<void> {
    try { await now.feed?.start(sort); now.sort = sort; } catch (e) { if (now.feed) now.feed.sort = now.sort; tellTrouble(win, e); }
    if (kept !== now) return;
    if (!pressed || now.sort !== sort) list = made(now.sort);
    toTop(); buttons(); drawRows();
  }
  /** Draws the list for another filter. What is chosen stays chosen where it is still there. */
  function keep(next: Kept | null, to?: Spot): void {
    kept = next;
    if (to) ({ wanted } = to);
    list = made(sortNow());
    drawRows();
    if (next && !to) { const rest = [...wanted].filter((item) => rowAt(item)); if (rest.length !== wanted.size) { wanted = new Set(rest); look(); } } else look();
    list.node.scrollTop = to?.top ?? 0;
    buttons(); drawBands();
  }
  function typed(letters: string): void {
    asking++; rows.removeAttribute('aria-busy');
    if (!ready) return;
    if (letters) { before ??= spot(); left = null; keep(lettersOf(letters)); } else if (before) { const to = before; before = null; keep(null, to); }
  }
  async function picked({ name, count, only }: Pick): Promise<void> {
    const mine = ++asking, feed = feedOf(only);
    if (!ready) return;
    before ??= spot(); left = null;
    rows.setAttribute('aria-busy', 'true');
    try { await feed.start(NEWEST); if (mine === asking) { keep({ name, count, feed, sort: NEWEST }); say(FILTER.messages(count, number(count))); } }
    catch (e) { if (mine === asking) { keep(lettersOf(name)); tellTrouble(win, e); } } finally { if (mine === asking) rows.removeAttribute('aria-busy'); }
  }
  /** From a result to its place in its discussion. The results wait behind one button. */
  async function inThread(n: number): Promise<void> {
    if (!kept) return;
    const had = { kept, spot: spot() };
    asking++; filter?.put(''); before = null;
    if (nested) keep(null); else await order(null);
    if (!n || !nested) return;
    left = had;
    await go(n);
    buttons();
  }
  function toResults(): void {
    if (!left) return;
    const had = left;
    before = spot(); left = null;
    filter?.put(had.kept.name);
    keep(had.kept, had.spot);
  }

  // ── The discussions ──
  async function unfold(thread: number, to?: number): Promise<void> { try { await talks.older(thread, to); drawRows(); } catch (e) { tellTrouble(win, e); } }
  function fold(n: number, spread: boolean): void {
    const thread = rowOf(id, n)?.thread ?? n, hid = !spread && [...wanted].some((item) => numberOf(item) !== n && rowOf(id, numberOf(item))?.thread === thread);
    folds.set(thread, spread);
    if (!spread) talks.forget(thread);
    if (hid) wanted = new Set([itemOf(id, n)]);
    drawRows();
    if (hid) look();
  }
  /** Goes to a message wherever it stands. The history of its discussion opens down to it. */
  async function go(n: number): Promise<void> {
    const item = itemOf(id, n);
    if (kept && !rowAt(item)) { await inThread(n); return; }
    try {
      if (!rowAt(item) && nested) {
        const thread = rowOf(id, n)?.thread ?? n;
        if (!await talks.reach(thread)) { side.show(n); return; }
        folds.set(thread, true);
        if (!talks.loaded(thread).some((row) => row.n === n) && talks.talk(thread)?.topic.n !== n) await talks.older(thread, n);
      } else while (!rowAt(item) && flat.more) { await flat.next(); drawRows(); }
    } catch (e) { tellTrouble(win, e); return; }
    wanted = new Set([item]);
    drawRows();
    look();
    const row = rowAt(item);
    row?.scrollIntoView({ block: 'nearest' });
    row?.focus({ preventScroll: true });
  }
  on(rows, 'click', (e) => {
    const at = e.target as Element, row = at.closest('.twist')?.closest<HTMLElement>('.row'), thread = moreOf(row?.dataset.item);
    if (thread !== null) void unfold(thread); else if (row?.hasAttribute('aria-expanded')) fold(numberOf(row.dataset.item), row.getAttribute('aria-expanded') !== 'true');
  }, signal);
  on(rows, 'keydown', (e) => {
    keys = true;
    setTimeout(() => { keys = false; }, 0);
    const row = e.target as HTMLElement, way = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, item = row.dataset?.item, thread = moreOf(item);
    if (kept && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); filter?.clear(); return; }
    if (!nested || kept || !way || !item || !row.classList.contains('row') || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); e.stopPropagation();
    const shown = row.getAttribute('aria-expanded'), head = way < 0 && shown === null ? talks.talk(thread ?? rowOf(id, numberOf(item))?.thread ?? 0)?.topic.n : undefined;
    if (thread !== null && way > 0) void unfold(thread); else if (shown === (way > 0 ? 'false' : 'true')) fold(numberOf(item), way > 0);
    else if (shown === 'true') { const next = row.nextElementSibling as HTMLElement | null; if (next) list?.choose([next.dataset.item ?? '']); next?.focus(); }
    else if (head !== undefined && itemOf(id, head) !== item) void go(head);
  }, signal, { capture: true });

  /** The announcements come after the messages. A window that closes meanwhile stops them, and nobody waits for that answer. */
  const announced = async (): Promise<void> => { try { await band?.fresh(); } catch (e) { if (!signal.aborted) quiet(e); } };
  async function load(): Promise<void> {
    win.body.classList.remove('conference');
    win.body.replaceChildren(h('div', { class: 'busy', role: 'status' }, h('i', {}, h('b')), h('span', {}, LIST.loading)));
    try {
      await Promise.all([askView(id, signal), nested ? talks.start() : flat.start()]);
      ready = true;
      list ??= made(sortNow());
      win.body.classList.add('conference');
      win.body.replaceChildren(...(home ? [home.above] : []), grid.node, line, side.node);
      buttons();
      draw();
      void announced();
    } catch (e) { fault(e); }
  }
  /** The place of the list says what happened, and one press tries again. */
  function fault(e: unknown): void {
    if (signal.aborted) return;
    ready = false;
    win.body.classList.remove('conference');
    win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e)),
      h('button', { type: 'button', data: { go: 'retry' }, on: { click: (at) => { at.stopPropagation(); void load(); } } }, LIST.again)));
    drawBands();
  }
  /** False: it did not arrive, and the window says why. */
  async function refresh(heard: string): Promise<boolean> {
    if (heard === `notices:${id}`) { await calm(id, signal); if (!signal.aborted) await announced(); return true; }
    if (heard === 'board' || heard === 'desk') { drawInside(); drawBands(); return true; }
    if (heard === `conf:${id}`) await calm(id, signal);
    if (signal.aborted) return false;
    if (!ready) { await load(); return ready; }
    try {
      // The view says what this person may do. A new message changes it only for those who approve.
      if (heard !== `conf:${id}` || viewOf(id)?.can.approve) await askView(id, signal);
      await Promise.all([(nested ? talks : flat).fresh(), kept?.feed?.fresh()]);
      draw();
      side.again();
      return true;
    } catch (e) { if (viewOf(id)) tellTrouble(win, e); else fault(e); return false; }
  }

  bands(win, { tools: home?.tools ?? TOOLS, summary: [summaryOf(id, null, whole)], bottom: '', brief: '' });
  besides.set(win, side.reply);
  orders.set(win, { sort: sortNow, async order(sort) { await order(sort); list?.focus(); } });
  marks.watch(draw, signal);
  if (home) desk.watch(drawInside, signal);
  if (id === 'c-languages') tree.watch(drawInside, signal);
  blocked.watch(() => { drawRows(); side.again(); }, signal);
  desk.watch(drawBands, signal);
  decided.watch((act) => { if (act?.conference === id && [nested ? talks : flat, kept?.feed].map((feed) => feed?.decided(act.n, act.how.state)).some(Boolean)) drawRows(); }, signal);
  await load();
  return {
    wants: [`conf:${id}`, `notices:${id}`, `rights:${id}`, 'board', 'desk'], refresh: async (heard) => { await refresh(heard); }, chosen, leaving: side.leaving, last: side.last,
    focus: () => { if (!ready) (win.body.querySelector<HTMLElement>('button') ?? win.frame).focus({ preventScroll: true }); else if (rowsShown()) list?.focus();
      else if (grid.node.childElementCount) grid.focus(); else (nothing.querySelector('button') ?? win.frame).focus({ preventScroll: true }); },
  };
  function rowsShown(): boolean { return Boolean(list?.node.querySelector('.rows > *')); }
}
/** Wide enough for the message beside its list, where the screen has the room. */
export const conf: Screen = { kind: 'conf', box: [122, 60, 1100, 640], snug: ({ id }) => (id === 'c-languages' ? [190, 120, 520, 320] : null), title: (given) => nameOfConference(given['id'] ?? ''), who: 'anybody', fill };
