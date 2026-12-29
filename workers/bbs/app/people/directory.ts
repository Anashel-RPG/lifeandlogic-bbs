// follows: need, simple
// The Directory of the people, the conferences and the BBSes of the members. From a draft, it gives the chosen names to the field that asked. From anywhere else, it starts a message to them, or opens the one that is chosen.
import type { Addressee, Page } from '../../src/shapes/base';
import type { Listed } from '../../src/shapes/desk';
import { call, troubleOf, wordsFor } from '../kit/api';
import { bands, bar, button, choice, field, form, rowList, type Row } from '../kit/controls';
import { byFinger, h, on, say } from '../kit/dom';
import { open } from '../kit/port';
import { conferences, homes, inHome, me, type Known } from '../kit/store';
import type { Screen } from '../kit/types';
import { nameOf } from '../kit/words';
import { giveNames, newDraft } from '../mail/drafts';
import { itemOf, matches, Picks } from './picks';
import { DIRECTORY as W } from './words';

const SHOWS = [['all', W.all], ['people', W.people], ['online', W.online], ['conferences', W.conferences], ['homes', W.homes]] as const;
type Shows = (typeof SHOWS)[number][0];
interface Line { readonly item: string; readonly one: Addressee; readonly cells: Row['cells']; readonly icon: string; readonly say?: string }
const NONE: Page<Listed> = { rows: [], next: null }, REST = 150, FULL = 25;
/** A BBS where this person is not in yet: it opens, and nobody can write to it from outside. */
const isDoor = (item: string): boolean => item.startsWith('home:');
const stateOf = ({ online, chat }: Listed): Row['cells'][number] => (online ? h('span', { class: 'badge', data: { state: chat ? 'online' : 'waiting' } }, chat ? W.here : W.noChat) : '');

/** The line of the model under the name: what the list shows. The one in use is bold, the others are links, and the arrows go from one to the next. */
function kindsOf(chose: (id: Shows) => void, signal: AbortSignal): HTMLElement {
  const node = h('div', { class: 'facts', role: 'tablist', 'aria-label': W.show });
  let now: Shows = 'all';
  /** The sheets push a `.bar` that ends its parent to the foot of the form: an empty node stands after this one. */
  const bold = (one: HTMLElement): HTMLElement => h('span', { role: 'presentation' }, h('span', { class: 'bar', role: 'presentation' }, h('b', { role: 'presentation' }, one)),
    h('span', { 'aria-hidden': 'true' }));
  function draw(): void {
    node.replaceChildren(...SHOWS.flatMap(([id, words], i) => {
      const chosen = id === now, one = h('button', { type: 'button', class: 'byline', role: 'tab', 'aria-selected': chosen, tabindex: chosen ? 0 : -1, data: { tab: id } }, words);
      return [...(i ? [h('span', { 'aria-hidden': 'true' }, '·')] : []), chosen ? bold(one) : one];
    }));
  }
  function go(id: Shows): void {
    if (id !== now) { now = id; draw(); chose(id); }
    node.querySelector<HTMLElement>('[aria-selected=true]')?.focus();
  }
  on(node, 'click', (e) => { const id = (e.target as Element).closest<HTMLElement>('[data-tab]')?.dataset['tab']; if (id) go(id as Shows); }, signal);
  on(node, 'keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    go(SHOWS[(SHOWS.findIndex(([id]) => id === now) + step + SHOWS.length) % SHOWS.length]![0]);
  }, signal);
  draw();
  return node;
}

export const directory: Screen = {
  kind: 'directory', title: W.title, box: [214, 128, 520, 410],
  async fill(win) {
    const { signal, given } = win, forDraft = Boolean(given['draft']), picks = new Picks();
    let shows: Shows = 'all', people: readonly Listed[] = [], next: string | null = null, asking = new AbortController(), timer = 0, drawing = false, shown = new Map<string, Addressee>(), order: readonly string[] = [],
      fault = '', busy = true, giving = false;

    const mine = homes().filter((c) => inHome(c.id)), which = choice('among', W.among, [['', W.everybody], ...mine.map((c) => [c.id, c.name] as const)], given['home'] ?? '');
    let among = mine.some((c) => c.id === given['home']) ? given['home']! : '';
    const entry = field('q', W.name, '', { max: 80 }), typed = entry.querySelector('input')!;
    const select = button('address', W.select, { main: true, disabled: true, press: () => void give() });
    // A touch opens a row by itself: the button is for a mouse and the keys.
    const see = button('open-row', W.openRow, { disabled: true, press: () => openRow(list.chosen()[0] ?? '') });
    const chosen = h('div', { class: 'names', role: 'group', 'aria-label': W.picked, hidden: true });
    const nothing = h('p', {}), again = button('retry', W.again, { press: () => void look() });
    const list = rowList({
      label: W.list, signal, many: true, picks: forDraft, class: 'c3', empty: [nothing, again],
      chose: (items) => { if (drawing) return; picks.chose(items, shown, typed.value.trim()); mark(); settle(); },
      open: (item) => { if (forDraft) void give(); else openRow(item); },
      more: () => void more(),
    });

    function openRow(item: string): void { const [kind, id = ''] = item.split(':'); if (id) void open(kind === 'person' ? 'person' : 'conf', { id }); }
    /** The rows of the names that are chosen, whatever the search that chose them, and the BBS that the hand chose. */
    function mark(): void {
      const now = list.chosen(), right = order.filter((item) => picks.has(item) || (isDoor(item) && now.includes(item)));
      if (right.join() === now.join()) return;
      drawing = true;
      list.choose(right);
      drawing = false;
    }
    /** The names that the list no longer shows are written above it, each with its own way out. */
    function settle(): void {
      select.disabled = picks.size === 0;
      see.disabled = list.chosen().length !== 1;
      chosen.hidden = !picks.hidden(new Set(shown.keys()));
      chosen.replaceChildren(...(chosen.hidden ? [] : picks.list.map((one) => h('span', { class: 'name', data: { picked: itemOf(one) } }, h('span', {}, one.name), h('button', { type: 'button',
        'aria-label': W.remove(one.name) })))));
    }
    function draw(): void {
      const q = typed.value.trim(), on = (kind: Shows): boolean => !among && (shows === 'all' || shows === kind);
      const places = on('conferences') ? conferences().filter((c) => c.kind !== 'home' && matches(c.name, q)) : [];
      // Its own name finds a BBS, and the name of whoever made it. A message goes only to one where its writer is in.
      const bbses = on('homes') ? homes().filter((c) => (!forDraft || inHome(c.id)) && (matches(c.name, q) || (c.home !== undefined && matches(c.home.by.name, q)))).sort((a, b) => a.name.localeCompare(b.name)) : [];
      const place = (kind: string, c: Known, ...cells: readonly [string, string]): Line => ({ item: `${kind}:${c.id}`, one: { kind: 'conference', id: c.id, name: c.name }, cells: [c.name, ...cells], icon: c.icon });
      const rows = [
        ...people.map((p): Line => ({ item: `person:${p.id!}`, one: { kind: 'person', id: p.id!, name: p.name }, cells: [p.name, p.location, stateOf(p)], icon: 'user', say: p.online && !p.chat ? W.noChatSaid : '' })),
        ...places.map((c) => place('conf', c, W.conference, '')), ...bbses.map((c) => place(inHome(c.id) ? 'conf' : 'home', c, W.home, c.home ? W.by(nameOf(c.home.by)) : '')),
      ];
      drawing = true;
      shown = new Map(rows.filter(({ item }) => !isDoor(item)).map(({ one, item }) => [item, one]));
      order = rows.map(({ item }) => item);
      nothing.textContent = busy ? W.looking : fault || (q ? { all: W.nothing, people: W.nobody, online: W.nobody, conferences: W.noConference, homes: W.noHome }[shows](q)
        : among ? W.nobodyIn : { all: W.empty, people: W.noPeople, online: W.noOnline, conferences: W.noConferences, homes: W.noHomes }[shows]);
      again.hidden = !fault || busy;
      list.draw(rows.map(({ item, cells, icon, say: said = '' }) => ({ id: item, icon, cells, say: said })));
      drawing = false;
      mark();
      win.status(fault && rows.length ? fault : '');
      settle();
      const total = busy ? '' : W.count(rows.length, next !== null);
      bands(win, { bottom: total, brief: total });
    }
    /** One page. With « Online » and a typed name, the board finds the names and this window leaves out who is not here: it asks on until the window is full or the names end. */
    const ask = async (q: string, from: string | null, until: AbortSignal): Promise<Page<Listed>> => {
      if (shows === 'conferences' || shows === 'homes') return NONE;
      const how = { signal: until }, page = (at: string | null): Promise<Page<Listed>> => (shows === 'online' && !q && !among ? call('GET /api/people/online', {}, at ? { next: at } : {}, how)
        : call('GET /api/people', {}, { q, ...(at && { next: at }), ...(among && { home: among }) }, how));
      if (shows !== 'online' || (!q && !among)) return page(from);
      const rows: Listed[] = [];
      let at = from;
      do { const got = await page(at); rows.push(...got.rows.filter((p) => p.online)); at = got.next; } while (at && rows.length < FULL);
      return { rows, next: at };
    };
    async function look(): Promise<void> {
      clearTimeout(timer);
      asking.abort();
      asking = new AbortController();
      const now = asking, q = typed.value.trim();
      busy = true;
      list.node.setAttribute('aria-busy', 'true');
      try {
        const page = await ask(q, null, AbortSignal.any([signal, now.signal]));
        if (now.signal.aborted || signal.aborted) return;
        [people, next, fault] = [page.rows, page.next, ''];
      } catch (e) {
        if (now.signal.aborted || signal.aborted) return;
        if (!troubleOf(e)) throw e;
        [people, next, fault] = [[], null, wordsFor(e)];
      }
      busy = false;
      list.node.removeAttribute('aria-busy');
      draw();
      if (q) say(fault || (order.length ? W.count(order.length, next !== null) : nothing.textContent ?? ''));
    }
    async function more(): Promise<void> {
      const from = next, now = asking; if (!from || busy) return;
      busy = true;
      try {
        const page = await ask(typed.value.trim(), from, AbortSignal.any([signal, now.signal]));
        if (now !== asking || signal.aborted) return;
        const had = new Set(people.map((p) => p.id));
        [people, next] = [[...people, ...page.rows.filter((p) => !had.has(p.id))], page.next];
      } catch (e) {
        if (now !== asking || signal.aborted) return;
        if (!troubleOf(e)) throw e;
        fault = wordsFor(e);
      }
      busy = false;
      draw();
    }
    async function give(): Promise<void> {
      const names = picks.list; if (!names.length || giving) return;
      giving = true;
      // The draft was closed in the meantime: the names start a new message, and nothing that was chosen is lost.
      try { if (!forDraft || !giveNames(given['draft']!, given['field'] ?? 'to', names)) await newDraft({ to: names }, null); await win.close(); } finally { giving = false; }
    }

    on(typed, 'input', () => { clearTimeout(timer); timer = window.setTimeout(() => void look(), REST); }, signal);
    on(typed, 'keydown', (e) => { if (e.key === 'ArrowDown' && order.length) { e.preventDefault(); list.focus(); } }, signal);
    on(chosen, 'click', (e) => {
      const name = (e.target as Element).closest('button')?.closest<HTMLElement>('[data-picked]'), item = name?.dataset['picked']; if (!name || !item) return;
      const at = [...chosen.children].indexOf(name), words = name.textContent ?? '';
      picks.remove(item);
      mark();
      settle();
      say(W.removed(words));
      (chosen.children[Math.min(at, chosen.children.length - 1)]?.querySelector('button') ?? typed).focus();
    }, signal);
    // A finger has no Ctrl key: each touch adds a name or takes it away.
    if (forDraft) on(list.node, 'click', (e) => {
      const row = (e.target as Element).closest('[data-item]'); if (!row || !byFinger(e) || e.ctrlKey) return;
      e.stopImmediatePropagation();
      row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true, detail: 1 }));
    }, signal, { capture: true });
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });

    const kinds = kindsOf((id) => { shows = id; void look(); }, signal);
    which.hidden = !mine.length;
    on(which.querySelector('select')!, 'change', (e) => { among = (e.target as HTMLSelectElement).value; void look(); }, signal);
    win.body.append(form(entry, which, kinds, chosen, h('div', { class: 'rooms grow' }, list.node), bar(button('close', W.cancel), forDraft ? null : see, select)));
    if (me()) await look();
    return { wants: ['board', 'online'], refresh: (heard) => (busy ? undefined : heard === 'board' ? draw() : look()), chosen: list.chosen, focus: () => typed.focus() };
  },
};
