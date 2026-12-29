// follows: simple, quiet, edge
// One room as a window shows it: who is there, the talk, and the field. « Public Chat » and every other room are drawn here.
import type { PersonRef } from '../../src/shapes/base';
import type { Line, RoomView } from '../../src/shapes/chat';
import type { RoomSays } from '../../src/shapes/lines';
import { call, reachable, troubleOf, wordsFor } from '../kit/api';
import { unsaved, type Unsaved } from '../kit/ask';
import { bar, button, form, note } from '../kit/controls';
import { add, h, on, replace, say, type Kid } from '../kit/dom';
import { follow } from '../kit/lines';
import { piecesOf } from '../kit/pieces';
import { onPhone } from '../kit/ground-name';
import { blocked, me, onTold, quiet } from '../kit/store';
import type { Drawn, Win } from '../kit/types';
import { day, hour, nameOf, person } from '../kit/words';
import { cut, EMPTY, hereOf, laid, newsIn, removed, rowsOf, trimmed, type Row } from './log';
import { knownRoom, knows } from './rooms';
import { heardUpto, ownIn, sayIn, takeBack, watchOwn } from './sending';
import { CHAT } from './words';

/** Names shown at once in the head of the window, on a computer and on a phone, where the names and the buttons have one row. Then the lines kept on the screen, characters in one line. */
const NAMES = 12, FEW = 1, MOST = 400, LONG = 2_000, LOW = 8;
interface Extra {
  /** The buttons beside the names, once the room is known. */
  readonly acts: (room: RoomView) => readonly Kid[];
  /** What stands between the names and the talk. */
  readonly above?: Kid;
  /** The window says what people talk about here. */
  readonly about?: boolean;
}
export interface Talk extends Drawn { readonly refresh: (heard: string) => Promise<void>; readonly chosen: () => readonly string[]; readonly focus: () => void }

const names = (list: readonly PersonRef[]): string => (list.length > 3 ? CHAT.people(list.length) : list.map(nameOf).join(', ').replace(/, ([^,]*)$/, ` ${CHAT.and} $1`));
const wordsIn = (text: string): Kid[] => piecesOf(text).map((p) => (p.kind === 'text' ? p.text : h('a',
  { href: p.to, target: '_blank', rel: 'noopener noreferrer nofollow ugc', referrerpolicy: 'no-referrer' }, p.text)));

export async function talkIn(win: Win, id: string, extra: Extra): Promise<Talk> {
  const { signal } = win;
  let log = EMPTY, room: RoomView | null = null, over = false, news = 0, wide = false, picked = '', asking = false, typed: Unsaved | null = null;
  const shown = new Set<number>();

  const guests = h('b', { data: { here: '' } }), head = bar(guests);
  const talk = h('div', { class: 'chatlog', role: 'log', 'aria-label': CHAT.talk, 'aria-live': 'polite', 'aria-relevant': 'additions', tabindex: 0 });
  const fresh = button('newest', '', { class: 'fresh', press: () => { toEnd(); talk.focus({ preventScroll: true }); } });
  const field = h('input', { class: 'grow', name: 'line', type: 'text', maxlength: LONG, autocomplete: 'off', enterkeyhint: 'send', placeholder: CHAT.type, 'aria-label': CHAT.field });
  const send = button('post', CHAT.send, { main: true, press: post });
  const body = form(head, extra.above, talk, fresh, bar(field, send));
  body.classList.add('tall');
  fresh.hidden = true;

  // ── The end of the talk ──
  const atEnd = (): boolean => talk.scrollHeight - talk.clientHeight - talk.scrollTop < LOW;
  function toEnd(): void { talk.scrollTop = talk.scrollHeight; told(0); }
  function told(n: number): void { news = n; fresh.hidden = n === 0; if (n) fresh.textContent = CHAT.fresh(n); }
  // The keyboard of a phone takes lines from the talk. A person who was at its end stays there.
  let low = true;
  on(talk, 'scroll', () => { low = atEnd(); if (news && low) told(0); }, signal);
  const size = new ResizeObserver(() => { if (low) toEnd(); });
  size.observe(talk);
  signal.addEventListener('abort', () => size.disconnect(), { once: true });

  // ── The rows ──
  const quietRow = (key: string, ...kids: readonly Kid[]): HTMLElement => h('div', { class: 'said', data: { key } }, kids);
  function rowNode(row: Row): HTMLElement {
    if (row.kind === 'day') return quietRow(row.key, row.text);
    if (row.kind === 'moves') return quietRow(row.key, [row.came.length ? CHAT.came(names(row.came), row.came.length > 1) : '', row.left.length ? CHAT.left(names(row.left),
      row.left.length > 1) : ''].filter(Boolean).join(' '));
    if (row.kind === 'gone') return quietRow(row.key, CHAT.gone(row.numbers.length));
    if (row.kind === 'hidden') return quietRow(row.key, CHAT.hidden(row.numbers.length), ' ', h('button', { type: 'button', class: 'bare', data: { show: row.numbers.join(' ') } }, CHAT.show));
    const item = row.n === null ? undefined : `line:${id}:${row.n}`;
    return h('div', { class: `line${row.mine ? ' mine' : ''}`, data: { key: row.key, item, state: row.waits ? 'waiting' : undefined } },
      h('time', { datetime: new Date(row.at).toISOString() }, hour(row.at)), person(row.who), h('p', { dir: 'auto' }, wordsIn(row.text)),
      row.waits ? h('small', {}, CHAT.waiting) : item && item === picked && !row.mine ? reportButton() : null);
  }
  const reportButton = (): HTMLElement => button('report', CHAT.report, { class: 'bare' });
  function drawLines(): void {
    const m = me();
    if (!m) return;
    heardUpto(id, log.last);
    const rows = rowsOf(log, ownIn(id), { me: { id: m.id, name: m.name }, blocked: blocked.get(), shown, dayOf: day }).map(rowNode);
    if (log.more) rows.unshift(h('div', { data: { key: 'older' } }, h('button', { type: 'button', class: 'bare', data: { older: '' } }, CHAT.older)));
    replace(talk, rows.length ? rows : [quietRow('empty', CHAT.empty)], { stick: true, key: (row) => (row as HTMLElement).dataset['key'] ?? '' });
  }
  function drawHere(): void {
    if (!room) return;
    const all = hereOf(room.here, me()?.id ?? null), most = wide ? all.length : onPhone() ? FEW : NAMES, more = all.length - most;
    // A name keeps its comma: no line begins with one.
    const kids = all.slice(0, most).map((p, i, them) => [i ? ' ' : '', i < them.length - 1 ? h('span', {}, person(p), ',') : person(p)]);
    // Drawn again only when somebody came or left: the focus on a name stays.
    const text = `${all.map((p) => `${p.id} ${p.name}`).join()} ${most}`;
    if (guests.dataset['names'] === text) return;
    const had = guests.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset['item'] : undefined;
    guests.dataset['names'] = text;
    head.classList.toggle('open', wide);
    guests.replaceChildren(h('span', {}, CHAT.here, ' \u00a0 '), ...kids.flat(), ...(more > 0 ? [' ', h('button', { type: 'button', class: 'bare', data: { everybody: '' } },
      CHAT.andMore(more))] : []));
    if (had) (guests.querySelector<HTMLElement>(`[data-item="${CSS.escape(had)}"]`) ?? guests.querySelector<HTMLElement>('button') ?? talk).focus({ preventScroll: true });
  }
  /** Whether one may write, and why not. */
  function drawState(): void {
    const shut = over || !reachable(), had = document.activeElement === field;
    if (field.disabled !== shut) { field.disabled = send.disabled = shut; win.status(over ? CHAT.over : shut ? CHAT.offline : ''); if (had) talk.focus({ preventScroll: true }); }
  }
  /** What came back to the person: a line that the board refused. */
  function drawBack(): void {
    const back = takeBack(id);
    if (!back) return;
    if (back.text) { field.value = [back.text, field.value].filter(Boolean).join(' '); field.dispatchEvent(new Event('input', { bubbles: true })); }
    win.status(CHAT.returned(back.why));
  }

  // ── What the room says ──
  function lay(lines: readonly Line[], more?: boolean): void {
    const low = atEnd(), n = low ? 0 : newsIn(lines, log, me()?.id ?? null, blocked.get());
    log = laid(log, lines, more);
    if (low) log = trimmed(log, MOST);
    drawLines();
    if (n) told(news + n);
  }
  function heard(said: RoomSays): void {
    if (said.say === 'lines') lay(said.lines);
    else if (said.say === 'gone') { log = removed(log, said.n); drawLines(); }
    else if (said.say === 'here') { if (room) { room = { ...room, here: said.here }; drawHere(); } }
    else { over = true; drawState(); }
  }
  async function hereAgain(): Promise<void> {
    if (!room || over) return;
    try {
      const { here, name, mine } = await call('GET /api/rooms/:id', { id }, {}, { signal });
      room = { ...room, here, name, mine };
      drawHere();
    } catch (e) { if (troubleOf(e)?.code === 'NOT_FOUND') { over = true; drawState(); } else throw e; }
  }
  async function older(): Promise<void> {
    const first = log.lines[0]?.n;
    if (asking || first === undefined) return;
    asking = true;
    try {
      const got = await call('GET /api/rooms/:id', { id }, { before: first }, { signal }), { last } = log;
      // Older lines are for the eyes: the room does not read a hundred of them aloud.
      talk.setAttribute('aria-live', 'off');
      const topOf = (): number | undefined => talk.querySelector(`[data-item="line:${id}:${near}"]`)?.getBoundingClientRect().top,
        near = log.lines.find((l) => talk.querySelector(`[data-item="line:${id}:${l.n}"]`))?.n, was = topOf();
      log = { ...laid(log, got.lines, got.more), last };
      drawLines();
      // At the very top of the talk nothing holds the place by itself: what was read stays under the eyes.
      const now = topOf();
      if (was !== undefined && now !== undefined) talk.scrollTop += now - was;
      win.status('');
      setTimeout(() => talk.setAttribute('aria-live', 'polite'), 500);
    } catch (e) { if (!signal.aborted) win.status(wordsFor(e)); } finally { asking = false; }
  }

  // ── What the person does ──
  function post(): void {
    const lines = cut(field.value, LONG);
    field.focus({ preventScroll: true });
    if (!lines.length || field.disabled) return;
    field.value = '';
    win.status('');
    for (const line of lines) sayIn(id, line);
    toEnd();
  }
  function pick(node: HTMLElement | null, aloud = false): void {
    for (const was of talk.querySelectorAll('.line.selected')) { was.classList.remove('selected'); was.querySelector(':scope > [data-go=report]')?.remove(); }
    picked = node?.dataset['item'] ?? '';
    if (!node || !picked) return;
    node.classList.add('selected');
    if (!node.matches('.mine')) node.append(reportButton());
    // The button can make the line taller: all of it stays in view.
    node.scrollIntoView({ block: 'nearest' });
    if (!aloud) return;
    say([...node.children].filter((n) => !n.matches('button.bare')).map((n) => n.textContent).join(', '));
  }
  on(talk, 'click', (e) => {
    const target = e.target as Element, show = target.closest<HTMLElement>('[data-show]');
    if (target.closest('[data-older]')) { void older(); return; }
    if (show) { for (const n of (show.dataset['show'] ?? '').split(' ')) shown.add(Number(n)); drawLines(); return; }
    if (!target.closest('a,button')) pick(target.closest<HTMLElement>('.line[data-item]'));
  }, signal);
  talk.addEventListener('choose', (e) => pick((e.target as Element).closest<HTMLElement>('.line[data-item]')), { signal });
  on(talk, 'keydown', (e) => {
    if (e.target !== talk || e.ctrlKey || e.metaKey || e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const all = [...talk.querySelectorAll<HTMLElement>('.line[data-item]')], at = all.findIndex((n) => n.dataset['item'] === picked);
    const to = at < 0 ? all.length - 1 : Math.max(0, Math.min(all.length - 1, at + (e.key === 'ArrowUp' ? -1 : 1)));
    e.preventDefault();
    pick(all[to] ?? null, true);
  }, signal);
  on(guests, 'click', (e) => { if ((e.target as Element).closest('[data-everybody]')) { wide = true; drawHere(); } }, signal);

  // ── The first drawing ──
  async function load(): Promise<void> {
    asking = true;
    try {
      const got = await call('GET /api/rooms/:id', { id }, {}, { signal });
      room = got;
      log = { ...laid(EMPTY, got.lines, got.more), last: got.last };
      knows(got);
      head.replaceChildren(guests);
      add(head, extra.acts(got));
      if (extra.about && got.about) head.after(note(got.about));
      win.title(got.name);
      win.status('');
      win.body.replaceChildren(body);
      typed = unsaved(win, CHAT.unsent);
      drawHere(); drawLines(); drawState(); drawBack(); toEnd();
      watchOwn(id, () => { drawLines(); drawBack(); }, signal);
      blocked.watch(() => { drawLines(); }, signal);
      onTold((word) => { if (word === `room:${id}`) void hereAgain().catch(quiet); }, signal);
      follow([`room:${id}`], signal, { after: () => log.last, heard });
    } catch (e) {
      if (signal.aborted) return;
      if (!troubleOf(e)) throw e;
      const again = button('retry', CHAT.retry, { main: true, press: () => { again.disabled = true; asking = false; void load().then(() => field.isConnected && field.focus()); } });
      win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e, { NOT_FOUND: CHAT.none, full: CHAT.full, OFFLINE: CHAT.offline })), again));
    } finally { asking = false; }
  }
  await load();

  return {
    wants: ['online'],
    async refresh(word) {
      if (word !== 'online') return;
      if (room) drawState(); else if (reachable() && !asking) await load();
    },
    // Nothing can be sent any more to a room that is closed, or that this person left.
    leaving: () => over || !knownRoom(id) || !typed || typed.leaving(),
    chosen() {
      const at = document.activeElement?.closest<HTMLElement>('[data-item^="person:"]');
      return at && win.body.contains(at) ? [at.dataset['item']!] : picked ? [picked] : [];
    },
    focus() { if (field.isConnected && !field.disabled && !matchMedia('(pointer: coarse)').matches) field.focus({ preventScroll: true });
      else (win.body.querySelector<HTMLElement>('.fault button') ?? null)?.focus(); },
  };
}
