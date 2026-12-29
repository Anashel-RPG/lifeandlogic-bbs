// follows: view, edge, simple
// The Calendar: a day, a week or a month, on the clock of the reader. The details of the chosen event show under it, in the same window.
import type { DateRow } from '../../src/shapes/dates';
import { call } from '../kit/api';
import { ask, tellTrouble } from '../kit/ask';
import { bands, bar, button, oneStop } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { open } from '../kit/port';
import { conferences, desk, hello, member, settings, tell } from '../kit/store';
import type { Command, Drawn, Place, Screen, Win } from '../kit/types';
import { person } from '../kit/words';
import { agendaOf, leftToday, monthOf, weekOf, type Seen } from './draw';
import { dayAt, daysOf, firstHour, HOURS, isDay, minutesAt, moved, periodOf, piecesOn, sharedHeight, shownDays, wholeHours, type Piece, type Scale } from './plan';
import { answersOf, answerWith, authorTime, dayMonth, longDay, monthYear, placeOf, shortTime, spanOf, whenText, zoneHere } from './show';
import { REFUSED, W } from './words';

const SCALES: readonly Scale[] = ['day', 'week', 'month'], PAGES = 20, TWICE = 500, phone = matchMedia('(max-width:699px)'), finger = matchMedia('(pointer:coarse)');
const BOX = [122, 100, 788, 498] as const;
const isScale = (word: string | undefined): word is Scale => SCALES.includes(word as Scale);
/** The scale stays from one opening to the next, until the page is loaded again. */
let last: Scale = 'week';
interface Live { go(scale: Scale): void; today(): void; add(): void; readonly rows: () => readonly DateRow[] }
const live = new WeakMap<HTMLElement, Live>();

/** The calendar of one BBS alone, in one of its folders. `writes`: this person may add an event there. */
export interface Of { readonly id: string; readonly name: () => string; readonly writes: () => boolean }
/** Every date of the period. The board gives them by pages. */
async function datesIn(days: readonly string[], signal: AbortSignal, of?: Of): Promise<readonly DateRow[]> {
  const rows: DateRow[] = [], period = { ...periodOf(days), ...(of && { conference: of.id }) };
  let next: string | undefined;
  for (let i = 0; i < PAGES; i++) {
    const page = await call('GET /api/dates', {}, { ...period, ...(next ? { next } : {}) }, { signal });
    rows.push(...page.rows);
    if (!page.next) break;
    next = page.next;
  }
  return rows;
}

/** The question before an event is cancelled. True: it is done. */
export async function cancelDate(win: Win, row: DateRow): Promise<boolean> {
  const said = await ask({ title: W.sure, text: W.sureText(row.title, row.guests.length), choices: [['cancel', W.yesCancel], ['keep', W.goBack]], danger: 'cancel' });
  if (said !== 'cancel') return false;
  try { await call('DELETE /api/dates/:id', { id: row.id }); } catch (e) { tellTrouble(win, e, REFUSED); return false; }
  say(W.cancelled(row.title));
  tell('dates');
  return true;
}

export async function calendarIn(win: Win, of?: Of): Promise<Drawn> {
  let scale: Scale = isScale(win.given['scale']) ? win.given['scale'] : last, day = isDay(win.given['day']) ? win.given['day'] : dayAt(Date.now(), zoneHere());
  let rows: readonly DateRow[] = [], chosen: string | null = null, turn = 0, known = false, drawnFor = '', still = 0, timer = 0, reveal = false, scrolls = false;
  const { signal } = win, today = (): string => dayAt(Date.now(), zoneHere()), adds = !of || of.writes();
  if (of) win.needs(BOX);

  // ── The controls: words in the toolbar, or a strip of their own where a look has no toolbar ──
  const press = (name: string, label: string, act: () => void, spoken?: string): HTMLButtonElement => button(name, label, { press: act, ...(spoken ? { label: spoken } : {}) });
  const heading = h('h2', {}), back = press('prev', '‹', () => step(-1)), onward = press('next', '›', () => step(1)), now = press('today', W.today, () => goTo(today()));
  const choices = SCALES.map((s) => press(s, W[s], () => show(s))), add = press('new-date', W.add, () => create()), controls = [back, now, onward, ...choices, ...(adds ? [add] : [])];
  const strip = h('div', { class: 'span', role: 'toolbar', 'aria-label': W.calendar });
  bands(win, { tools: of ? 'directory help' : 'directory compose help', summary: ['', ''], bottom: W.foot, brief: '' });
  const tools = win.frame.querySelector<HTMLElement>(':scope > .toolbar')!;
  oneStop(tools, controls, signal);
  oneStop(strip, controls, signal);
  function place(): void {
    const small = phone.matches, words = small || settings().look === 'early', high = finger.matches ? '44px' : '24px';
    // In the toolbar a button keeps the height of the tools beside it, so that the week stands where the model puts it. For a finger both are higher.
    for (const b of controls) Object.assign(b.style, words ? { height: '', minHeight: '', minWidth: '', padding: '', marginLeft: '' } :
      { height: high, minHeight: high, minWidth: finger.matches ? high : '26px', padding: '0 8px', marginLeft: '' });
    if (!words) { back.style.marginLeft = 'auto'; tools.append(...controls); strip.remove(); return; }
    strip.replaceChildren(...(small ? [heading] : []), ...controls);
    if (!small) add.style.marginLeft = 'auto';
    if (small) win.body.prepend(strip); else win.body.after(strip);
  }

  // ── The screen ──
  const board = h('div', {}), details = h('div', { 'aria-live': 'polite' }), acts = h('div', {}), under = h('div', { class: 'appointment' }, details, acts);
  win.body.append(board, under);
  signal.addEventListener('abort', () => strip.remove(), { once: true });
  const inside = (): DateRow | undefined => rows.find((r) => r.id === chosen);

  function draw(): void {
    const zone = zoneHere(), all = daysOf(scale, day), pieces = piecesOn(rows, all, zone), days = scale === 'week' ? shownDays(all, pieces, day, today()) : all,
      list = scale === 'week' && phone.matches;
    const range = scale === 'day' ? longDay(day) : scale === 'week' ? spanOf(days[0]!, days.at(-1)!) : monthYear(day), seen: Seen = { today: today(), chosen, label: `${W[scale]}, ${range}` };
    if (!rows.some((r) => r.id === chosen)) chosen = null;
    const month = monthYear(scale === 'week' ? days[0]! : day);
    win.title(of ? W.of(of.name(), month) : W.titled(month));
    heading.textContent = scale === 'day' ? `${longDay(day)}` : range;
    bands(win, { summary: [`${W[scale]} \u00a0 ${scale === 'day' ? `${dayMonth(day)}` : range}`, W.theirTime(placeOf(zone))],
      bottom: chosen ? W.shown : W.foot, brief: W.theirTime(placeOf(zone)) });
    back.setAttribute('aria-label', W.before[scale]);
    onward.setAttribute('aria-label', W.after[scale]);
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(SCALES[i] === scale)));

    const next = scale === 'month' ? monthOf(all, day.slice(0, 7), pieces, seen) : list && known && !pieces.length ? nothing() : list ? agendaOf(all, pieces, seen) : weekOf(days, pieces, seen),
      old = board.firstElementChild;
    if (!old?.isEqualNode(neutral(next, old))) {
      // The same event, or the same day, keeps the focus in the new drawing.
      const at = old?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null, top = old?.scrollTop ?? 0, left = old?.scrollLeft ?? 0;
      board.replaceChildren(next);
      fit();
      if (drawnFor === `${scale} ${day}`) next.scrollTo(left, top); else toFirst(next, pieces);
      if (at) (find('date', at.dataset['date']) ?? find('show', at.dataset['show']) ?? controls.find((b) => b.tabIndex === 0))?.focus({ preventScroll: true });
    }
    if (known) drawnFor = `${scale} ${day}`;
    drawDetails(pieces);
    fit();
  }
  /** The size that `fit` gives to the old drawing is no difference. */
  function neutral(next: HTMLElement, old: Element | null): HTMLElement {
    if (!(old instanceof HTMLElement) || !old.hasAttribute('style')) return next;
    const copy = next.cloneNode(true) as HTMLElement;
    copy.style.cssText = old.style.cssText;
    return copy;
  }
  const find = (key: 'date' | 'show', value: string | undefined): HTMLElement | undefined =>
    (value ? [...board.querySelectorAll<HTMLElement>(`[data-${key}]`)].find((n) => n.dataset[key] === value) : undefined);
  const nothing = (): HTMLElement => h('div', { class: 'empty' }, glyph('calendar'), h('p', {}, W.empty), adds ? press('new-date', W.add, () => create()) : null);
  /** The names of the days, and the row of the whole days when there is one, stay in view over the hours. */
  function rowsOf(week: HTMLElement): { readonly heads: number; readonly hours: readonly number[] } {
    const all = [...week.querySelectorAll('tr')].map((tr) => tr.offsetHeight), first = week.querySelector('td[data-day]:not([data-hour])') ? 2 : 1;
    return { heads: all.slice(0, first).reduce((sum, high) => sum + high, 0), hours: all.slice(first) };
  }
  /** A long day begins at its first event, or at nine. */
  function toFirst(next: HTMLElement, pieces: readonly Piece[]): void {
    const hours = pieces.filter((p) => p.first && !p.whole).map((p) => Math.floor(p.from / 60)), hour = Math.min(HOURS.first, ...hours);
    const row = next.querySelector<HTMLElement>(`[data-hour="${Math.max(0, hour)}"]`)?.closest('tr');
    if (row && scale !== 'month') next.scrollTop = row.offsetTop - rowsOf(next).heads;
  }
  /** A week or a month takes the room of the window, and the details stay in view under it. */
  function fit(): void {
    const node = board.firstElementChild as HTMLElement | null;
    clearTimeout(timer);
    if (!node?.matches('.week,.month')) { win.body.style.overflow = ''; return; }
    // Nothing moves under the pointer between the two presses of a double click. A scroll bar that stands there stays.
    const wait = still - performance.now();
    win.body.style.overflow = wait > 0 && !scrolls ? 'hidden' : '';
    if (wait > 0) { timer = window.setTimeout(fit, wait); return; }
    const room = win.body.clientHeight - Number.parseFloat(getComputedStyle(win.body).paddingBottom) - under.offsetHeight - (phone.matches ? strip.offsetHeight : 0), month = node.matches('.month');
    if (month) fitMonth(node, room); else fitWeek(node, room);
    scrolls = win.body.scrollHeight > win.body.clientHeight;
    if (!reveal) return;
    reveal = false;
    (month ? under : find('date', chosen ?? undefined))?.scrollIntoView({ block: 'nearest' });
  }
  /** A week longer than its room scrolls by itself. It shows whole hours, and each scroll ends on one: a sheet gives them their place under the rows that stay. */
  function fitWeek(node: HTMLElement, room: number): void {
    if (node.firstElementChild!.scrollHeight <= room) { node.removeAttribute('style'); return; }
    const { heads, hours } = rowsOf(node);
    Object.assign(node.style, { maxHeight: `${Math.max(140, room)}px`, overflow: 'auto', scrollPaddingTop: `${heads}px` });
    const across = node.offsetHeight - node.clientHeight;
    node.style.maxHeight = `${wholeHours(Math.max(140, room) - across, heads, hours) + across}px`;
  }
  /** The weeks of a month share the room when their usual height is too much for it. On a phone they always do, down to the edge of the screen. */
  function fitMonth(node: HTMLElement, room: number): void {
    const top = win.body.scrollTop;
    node.removeAttribute('style');
    if (phone.matches || node.offsetHeight > room) {
      node.style.setProperty('--week', '0px');
      const needs = [...node.querySelectorAll('tr')].slice(1).map((tr) => tr.offsetHeight), each = sharedHeight(room - node.offsetHeight + needs.reduce((sum, high) => sum + high, 0), needs);
      if (each) node.style.setProperty('--week', `${each}px`); else node.removeAttribute('style');
    }
    win.body.scrollTop = top;
  }

  function drawDetails(pieces: readonly Piece[]): void {
    const row = inside();
    // A month needs all the room, and the last line of the window says the same as the hint.
    under.hidden = phone.matches || (scale === 'month' && !row);
    let words: HTMLElement;
    if (row) {
      const theirs = authorTime(row), shared = row.conference ? conferences().find((c) => c.id === row.conference)?.name : null, more = [row.place, shared, theirs].filter(Boolean).join(' · ');
      words = h('div', { class: 'event-detail', data: { details: row.id } }, h('b', {}, row.title), h('span', {}, ` \u00a0 ${whenText(row)} · `), person(row.by), more ? h('p', {}, more) : null,
        row.note ? h('p', { style: { whiteSpace: 'pre-line' } }, row.note) : null, row.mine && row.guests.length ? h('p', {}, answersOf(row)) : null);
    } else {
      const left = leftToday(pieces, today(), Date.now()).map((p) => (p.whole || !p.first ? p.row.title : `${p.row.title}, ${shortTime(p.row.starts)}`)).join(' · ');
      words = h('div', { class: 'event-detail' }, h('b', {}, W.today), ` \u00a0 ${left || (known ? W.nothing : '')}`, h('p', {}, W.hint));
      // Today is told only when the screen holds it.
      if (!daysOf(scale, day).includes(today())) words = h('div', { class: 'event-detail' }, pieces.length || !known ? null : h('b', {}, W.nothing), h('p', {}, W.hint));
    }
    if (!details.firstElementChild?.isEqualNode(words)) details.replaceChildren(words);
    const buttons = row ? h('div', { class: 'event-detail bar', style: { paddingTop: '0' }, data: { acts: row.id } }, button('open-date', W.open, { press: () => openOne(row.id) }),
      !row.mine && row.conference === null ? button('decline', W.decline, { press: () => void decline(row.id) }) : null) : null;
    if (!buttons) acts.replaceChildren(); else if (!acts.firstElementChild?.isEqualNode(buttons)) acts.replaceChildren(buttons);
  }

  // ── What the person does ──
  async function load(): Promise<void> {
    const mine = ++turn;
    try {
      const got = await datesIn(daysOf(scale, day), signal, of);
      if (mine !== turn) return;
      rows = got; known = true;
      win.status('');
    } catch (e) { if (mine !== turn) return; tellTrouble(win, e); }
    if (!signal.aborted) draw();
  }
  function change(): void { chosen = null; known = false; still = 0; draw(); say(`${W[scale]}, ${heading.textContent}`); void load(); }
  function goTo(to: string): void { if (to === day) return; day = to; change(); }
  function step(by: 1 | -1): void { goTo(moved(scale, day, by)); }
  function show(to: Scale, on = day): void { if (to === scale && on === day) return; scale = last = to; day = on; change(); }
  function create(on = '', hour = ''): void {
    const t = today(), at = on || (daysOf(scale, day).includes(t) ? t : scale === 'month' ? `${day.slice(0, 8)}01` : day);
    open('date', { day: at, hour: hour || firstHour(at, t, minutesAt(Date.now(), zoneHere())), ...(of && adds && { conference: of.id }) }, { from: document.activeElement });
  }
  const openOne = (id: string): void => { open('date', { id }, { from: document.activeElement }); };
  function choose(id: string, byPointer = false): void {
    if (phone.matches) { openOne(id); return; }
    chosen = chosen === id ? null : id;
    reveal = chosen !== null;
    if (byPointer) still = performance.now() + TWICE;
    // The node that is pressed stays the same one, so that a second press reaches it.
    for (const node of board.querySelectorAll<HTMLElement>('[data-date]')) node.setAttribute('aria-pressed', String(node.dataset['date'] === chosen));
    draw();
  }
  async function decline(id: string): Promise<void> { try { await answerWith(id, 'no', signal); } catch (e) { tellTrouble(win, e, REFUSED); } }

  on(board, 'click', (e) => {
    const target = (e.target as Element).closest<HTMLElement>('[data-date],[data-show]');
    if (!target) return;
    const { date, show: to } = target.dataset;
    if (to) { show('day', to); return; }
    // The second press of a double click opens the event, and leaves the choice alone.
    if (date && e.detail < 2) choose(date, e.detail === 1);
  }, signal);
  on(board, 'dblclick', (e) => {
    const target = e.target as Element, date = target.closest<HTMLElement>('[data-date]')?.dataset['date'], cell = target.closest<HTMLElement>('td[data-day]');
    if (phone.matches) return;
    if (date) { if (chosen !== date) choose(date); openOne(date); } else if (cell && adds && !target.closest('button')) create(cell.dataset['day'],
      cell.dataset['hour'] ? `${cell.dataset['hour'].padStart(2, '0')}:00` : '');
  }, signal);
  // The right button chooses without opening.
  on(board, 'contextmenu', (e) => { const date = (e.target as Element).closest<HTMLElement>('[data-date]')?.dataset['date']; if (date && !phone.matches && chosen !== date) choose(date); }, signal);

  const again = (): void => { place(); draw(); };
  phone.addEventListener('change', again, { signal });
  const drawnWith = (): string => { const { look, zone, lang } = settings(); return `${look} ${zone} ${lang}`; };
  let dressed = drawnWith();
  for (const cell of [desk, hello]) cell.watch(() => { if (drawnWith() !== dressed) { dressed = drawnWith(); again(); void load(); } }, signal);
  const size = new ResizeObserver(() => fit());
  size.observe(win.body);
  signal.addEventListener('abort', () => { size.disconnect(); clearTimeout(timer); }, { once: true });

  const mine: Live = { go: (s) => show(s), today: () => goTo(today()), add: () => create(), rows: () => rows };
  signal.addEventListener('abort', () => { if (live.get(win.frame) === mine) live.delete(win.frame); }, { once: true });
  live.set(win.frame, mine);
  place();
  draw();
  await load();
  return { wants: ['dates'], refresh: load, chosen: () => (chosen ? [`date:${chosen}`] : []) };
}

export const calendar: Screen = { kind: 'calendar', box: BOX, title: W.calendar, fill: (win) => calendarIn(win) };

const here = (at: Place): Live | undefined => (at.win ? live.get(at.win.frame) : undefined);
const oneOf = (at: Place): DateRow | undefined => { const id = at.chosen[0]?.startsWith('date:') ? at.chosen[0].slice(5) : ''; return here(at)?.rows().find((r) => r.id === id); };
const guest = (at: Place): boolean => { const row = oneOf(at); return !!row && !row.mine && row.conference === null; };
export const commands: readonly Command[] = [
  { name: 'open', can: (at) => !!oneOf(at), run: (at) => { open('date', { id: oneOf(at)!.id }, { from: at.from }); } },
  { name: 'delete', can: (at) => oneOf(at)?.mine === true, run: async (at) => { await cancelDate(at.win!, oneOf(at)!); } },
  { name: 'decline', can: guest, run: async (at) => { try { await answerWith(oneOf(at)!.id, 'no'); } catch (e) { tellTrouble(at.win!, e, REFUSED); } } },
  ...SCALES.map((scale): Command => ({ name: scale, can: (at) => !!here(at), run: (at) => here(at)!.go(scale) })),
  { name: 'today', can: (at) => !!here(at), run: (at) => here(at)!.today() },
  { name: 'new-date', can: member, run: (at) => { const c = here(at); if (c) c.add(); else open('date', {}, { from: at.from }); } },
];
