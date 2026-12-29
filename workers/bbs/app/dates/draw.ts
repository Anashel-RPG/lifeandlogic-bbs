// follows: simple, edge
// The nodes of a day, a week, a month and a list of days. They show what plan.ts decided, and hold no state.
import { h } from '../kit/dom';
import { gridOf, lastDay, minutesAt, type Grid, type Piece } from './plan';
import { dayNumber, hourLabel, hoursOf, longDay, shortDate, shortTime, spoken, weekdayName, zoneHere } from './show';
import { W } from './words';

export interface Seen { readonly today: string; readonly chosen: string | null; readonly label: string }
const COLOURS = 5;
type Way = 'grid' | 'month' | 'list';

/** One date on one day. The piece that begins it holds its name for the board, and the days that follow only point to it. */
function event(piece: Piece, way: Way, alone: boolean, { chosen }: Seen): HTMLButtonElement {
  const { row, first, whole, from } = piece, goesOn = !first, exact = whole || from % 60 === 0;
  const hour = goesOn || row.day ? '' : shortTime(row.starts), title = way === 'month' && hour ? `${hour} ${row.title}` : row.title;
  const small = way === 'list' ? (goesOn ? W.goesOn : [hoursOf(row), row.place].filter(Boolean).join(', ')) : way === 'month' ? '' : goesOn ? W.goesOn : exact && alone ? '' : hour;
  return h('button', {
    type: 'button', class: `bare event e${row.colour % COLOURS}`, 'aria-pressed': row.id === chosen, 'aria-label': spoken(row, `${title}${small ? `, ${small}` : ''}`, goesOn && !small),
    data: { date: row.id, item: goesOn ? undefined : `date:${row.id}` },
  }, title, small ? h('small', {}, small) : null);
}

/** The names of the days and the whole days stay in view while the hours scroll. */
const held = (top: number): { readonly style: Readonly<Record<string, string>> } => ({ style: { position: 'sticky', top: `${top}px`, zIndex: '1' } });
/** The names of the days are 33 points high. The line under them scrolls away with the hours, so the whole days start one point higher, and no hour shows between the two. */
const HEAD = 32;
const cellOf = (day: string, hour: number | null, pieces: readonly Piece[], seen: Seen, span = 1): HTMLElement =>
  h('td', { rowspan: span > 1 ? span : undefined, data: { day, hour }, ...(hour === null ? held(HEAD) : {}) }, pieces.map((p) => event(p, 'grid', pieces.length === 1, seen)));
/** A row for each hour. A date stands in the cell of its first hour and covers the hours that it lasts. */
export function weekOf(days: readonly string[], pieces: readonly Piece[], seen: Seen): HTMLElement {
  const grid: Grid = gridOf(days, pieces), taken = new Map<string, number>(), rows: HTMLElement[] = [];
  if (days.some((day) => grid.whole.get(day)?.length)) rows.push(h('tr', {}, h('td', { role: 'rowheader', ...held(HEAD) }, W.wholeDay),
    days.map((day) => cellOf(day, null, grid.whole.get(day) ?? [], seen))));
  for (const hour of grid.hours) rows.push(h('tr', {}, h('td', { role: 'rowheader' }, hourLabel(hour)), days.map((day) => {
    if (hour < (taken.get(day) ?? 0)) return null;
    const cell = grid.cells.get(day)?.find((c) => c.hour === hour);
    if (cell) taken.set(day, hour + cell.span);
    return cellOf(day, hour, cell?.pieces ?? [], seen, cell?.span);
  })));
  return h('div', { class: `week${days.length === 1 ? ' day' : days.length > 5 ? ' full' : ''}` }, h('table', { 'aria-label': seen.label }, h('tbody', {},
    h('tr', {}, h('th', { scope: 'col', ...held(0) }, W.time), days.map((day) =>
      h('th', { scope: 'col', 'aria-current': day === seen.today ? 'date' : undefined, ...held(0) }, `${weekdayName(day)} ${dayNumber(day)}`))), rows)));
}

const MOST = 3;
/** Whole weeks. A day that holds more than three dates says how many more, and opens. */
export function monthOf(days: readonly string[], month: string, pieces: readonly Piece[], seen: Seen): HTMLElement {
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return h('table', { class: 'month', 'aria-label': seen.label }, h('tbody', {}, h('tr', {}, days.slice(0, 7).map((day) => h('th', { scope: 'col' }, weekdayName(day)))),
    weeks.map((week) => h('tr', {}, week.map((day) => {
      const mine = pieces.filter((p) => p.day === day), shown = mine.length > MOST ? mine.slice(0, MOST - 1) : mine, more = mine.length - shown.length, today = day === seen.today;
      return h('td', { class: day.slice(0, 7) === month ? undefined : 'other', 'aria-current': today ? 'date' : undefined, data: { day } },
        h('button', { type: 'button', class: 'date', 'aria-label': `${dayNumber(day)}, ${longDay(day)}${today ? W.isToday : ''}${W.held(mine.length)}`, data: { show: day } }, dayNumber(day)),
        shown.map((p) => event(p, 'month', true, seen)), more ? h('button', { type: 'button', class: 'others', 'aria-label': W.othersOn(more, longDay(day)), data: { show: day } }, W.others(more)) :
          null);
    })))));
}

/** The week of a phone: the days that hold something, one under the other. */
export const agendaOf = (days: readonly string[], pieces: readonly Piece[], seen: Seen): HTMLElement =>
  h('ol', { class: 'agenda', 'aria-label': seen.label }, days.filter((day) => pieces.some((p) => p.day === day)).map((day) =>
  h('li', { 'aria-current': day === seen.today ? 'date' : undefined, data: { day } }, h('h3', {}, `${shortDate(day)}${day === seen.today ? W.isToday : ''}`),
    pieces.filter((p) => p.day === day).map((p) => event(p, 'list', true, seen)))));

/** The dates of today that are not over. */
export const leftToday = (pieces: readonly Piece[], today: string, now: number): readonly Piece[] =>
  pieces.filter((p) => p.day === today && (p.whole || p.to > minutesAt(now, zoneHere()) || lastDay(p.row, zoneHere()) > today));
