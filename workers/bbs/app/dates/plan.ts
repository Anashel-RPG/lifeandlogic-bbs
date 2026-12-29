// follows: rule, simple
// Where each date stands in a day, a week or a month, on the clock of the reader. No page and no network here.
import { DAY, dayAt, momentOf } from '../../src/dates/clock';
import type { DateRow } from '../../src/shapes/dates';

export { DAY, dayAt, momentOf };
export type Scale = 'day' | 'week' | 'month';
/** The hours that a week always shows, as in the model. A date outside them adds its own. */
export const HOURS = { first: 9, last: 13 } as const;

// ── Days, by their name « 2026-12-16 » ──
const noon = (day: string): number => Date.parse(`${day}T12:00:00Z`);
export const dayPlus = (day: string, n: number): string => new Date(noon(day) + n * DAY).toISOString().slice(0, 10);
/** 0 is Monday. */
export const weekday = (day: string): number => (new Date(noon(day)).getUTCDay() + 6) % 7;
export const mondayOf = (day: string): string => dayPlus(day, -weekday(day));
const daysFrom = (first: string, count: number): string[] => Array.from({ length: count }, (_, i) => dayPlus(first, i));
export const isDay = (text: string | undefined): text is string => !!text && /^\d{4}-\d{2}-\d{2}$/.test(text) && Number.isFinite(noon(text)) && dayPlus(text, 0) === text;

/** The days that a scale draws. A week gives seven, a month gives its whole weeks. */
export function daysOf(scale: Scale, day: string): readonly string[] {
  if (scale === 'day') return [day];
  if (scale === 'week') return daysFrom(mondayOf(day), 7);
  const first = mondayOf(`${day.slice(0, 8)}01`), last = dayPlus(`${dayPlus(`${day.slice(0, 8)}01`, 31).slice(0, 8)}01`, -1);
  return daysFrom(first, Math.ceil((Math.round((noon(last) - noon(first)) / DAY) + 1) / 7) * 7);
}
/** The same day one period further. The 31st goes to the last day of a shorter month. */
export function moved(scale: Scale, day: string, by: 1 | -1): string {
  if (scale !== 'month') return dayPlus(day, by * (scale === 'day' ? 1 : 7));
  const [y, m, d] = day.split('-').map(Number) as [number, number, number], last = new Date(Date.UTC(y, m + by, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + by, Math.min(d, last))).toISOString().slice(0, 10);
}
/** What the board is asked: the days on the screen, and one more on each side, because a whole day is kept in universal time. */
export const periodOf = (days: readonly string[]): { readonly from: number; readonly to: number } =>
  ({ from: Date.parse(`${days[0]!}T00:00:00Z`) - DAY, to: Date.parse(`${days.at(-1)!}T00:00:00Z`) + 2 * DAY });

// ── The clock on the wall ──
const clocks = new Map<string, Intl.DateTimeFormat>();
/** The minutes since midnight that a clock of this place shows. */
export function minutesAt(at: number, zone: string): number {
  let clock = clocks.get(zone);
  if (!clock) clocks.set(zone, clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }));
  const [hour = 0, minute = 0] = clock.format(at).split(':').map(Number);
  return hour * 60 + minute;
}
const two = (n: number): string => String(n).padStart(2, '0');
/** « 18:30 », as a field of an hour holds it. */
export const clockOf = (at: number, zone: string): string => { const m = minutesAt(at, zone); return `${two(Math.floor(m / 60))}:${two(m % 60)}`; };
export function minutesOf(clock: string): number | null {
  const [, hour, minute] = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(clock) ?? [];
  return hour === undefined || Number(hour) > 23 || Number(minute) > 59 ? null : Number(hour) * 60 + Number(minute);
}
/** Two places whose clocks read the same thing during this date need only one hour. */
export const sameClock = (row: Pick<DateRow, 'starts' | 'ends'>, a: string, b: string): boolean =>
  [row.starts, row.ends].every((at) => minutesAt(at, a) === minutesAt(at, b) && dayAt(at, a) === dayAt(at, b));

// ── A date on the days of the screen ──
/** Each piece covers one day of an event. `first` marks its start and `whole` a full day. A timed event ending at midnight takes no space on the next day. */
export interface Piece { readonly row: DateRow; readonly day: string; readonly from: number; readonly to: number; readonly first: boolean; readonly whole: boolean }
export const lastDay = (row: DateRow, zone: string): string => (row.day ? dayPlus(row.day, Math.max(1, Math.round((row.ends - row.starts) / DAY)) - 1) :
  dayAt(Math.max(row.starts, row.ends - 1), zone));
export const firstDay = (row: DateRow, zone: string): string => row.day ?? dayAt(row.starts, zone);
export function piecesOn(rows: readonly DateRow[], days: readonly string[], zone: string): readonly Piece[] {
  const out: Piece[] = [];
  for (const row of rows) {
    const begins = firstDay(row, zone), ends = lastDay(row, zone);
    for (const day of days) {
      if (day < begins || day > ends) continue;
      const from = row.day || day > begins ? 0 : minutesAt(row.starts, zone), ended = minutesAt(row.ends, zone),
        to = row.day || day < ends || (ended === 0 && row.ends > row.starts) ? 1440 : Math.max(from, ended);
      out.push({ row, day, from, to, first: day === begins, whole: row.day !== null || (from === 0 && to === 1440) });
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : Number(b.whole) - Number(a.whole) || a.from - b.from || a.to - b.to || (a.row.id < b.row.id ? -1 : 1)));
}

/** One cell of a day: its first hour, how many hours it covers, and the dates that share it. */
export interface Cell { readonly hour: number; span: number; readonly pieces: Piece[] }
export interface Grid { readonly days: readonly string[]; readonly hours: readonly number[]; readonly whole: ReadonlyMap<string, readonly Piece[]>; readonly cells: ReadonlyMap<string,
  readonly Cell[]> }
/** Saturday and Sunday show when something happens on them, or when the reader stands there. */
export const shownDays = (days: readonly string[], pieces: readonly Piece[], day: string, today: string): readonly string[] => {
  const weekend = days.slice(5);
  return days.length !== 7 || weekend.some((d) => d === day || d === today || pieces.some((p) => p.day === d)) ? days : days.slice(0, 5);
};
export function gridOf(days: readonly string[], all: readonly Piece[]): Grid {
  const pieces = all.filter((p) => days.includes(p.day)), whole = new Map<string, Piece[]>(), cells = new Map<string, Cell[]>();
  let first: number = HOURS.first, last: number = HOURS.last;
  for (const day of days) {
    const list: Cell[] = [];
    whole.set(day, pieces.filter((p) => p.day === day && p.whole));
    for (const piece of pieces.filter((p) => p.day === day && !p.whole)) {
      const hour = Math.min(23, Math.floor(piece.from / 60)), end = Math.max(hour + 1, Math.ceil(piece.to / 60)), before = list.at(-1);
      first = Math.min(first, hour); last = Math.max(last, end - 1);
      if (before && hour < before.hour + before.span) { before.pieces.push(piece); before.span = Math.max(before.span, end - before.hour);
        } else list.push({ hour, span: end - hour, pieces: [piece] });
    }
    cells.set(day, list);
  }
  return { days, hours: Array.from({ length: last - first + 1 }, (_, i) => first + i), whole, cells };
}

// ── The room that the window leaves ──
/** The height of a week that is longer than its room: the rows that stay in view, then as many whole hours as there is room for. They count from the last hour, where the scroll ends. */
export function wholeHours(room: number, heads: number, hours: readonly number[]): number {
  let high = heads;
  for (const hour of [...hours].reverse()) {
    if (high > heads && high + hour > room) break;
    high += hour;
  }
  return high;
}
/** The height of one week in a month that is longer than its room. A week whose events need more keeps what they need.
 *  Zero: they need more than the room together, so each week keeps its usual height and the window scrolls. */
export function sharedHeight(room: number, needs: readonly number[]): number {
  const all = [...needs].sort((a, b) => b - a);
  let left = room;
  for (const [i, need] of all.entries()) {
    const each = Math.floor(left / (all.length - i));
    if (each >= need) return each;
    left -= need;
  }
  return 0;
}

// ── What the form holds ──
export interface Typed { readonly whole: boolean; readonly day: string; readonly starts: string; readonly lastday: string; readonly ends: string }
export type When = { readonly starts: number; readonly ends: number; readonly day: string | null };
/** The moments of what was typed, or the name of the field that is wrong. */
export function whenOf({ whole, day, starts, lastday, ends }: Typed, zone: string): When | { readonly wrong: 'day' | 'starts' | 'lastday' | 'ends' } {
  if (!isDay(day)) return { wrong: 'day' };
  if (!isDay(lastday) || lastday < day) return { wrong: 'lastday' };
  if (whole) return { starts: momentOf(day, 0, zone), ends: momentOf(dayPlus(lastday, 1), 0, zone), day };
  const a = minutesOf(starts), b = minutesOf(ends);
  if (a === null) return { wrong: 'starts' };
  if (b === null) return { wrong: 'ends' };
  const from = momentOf(day, a, zone), to = momentOf(lastday, b, zone);
  return to < from ? { wrong: 'ends' } : { starts: from, ends: to, day: null };
}
/** The start moved: the end follows, and the date lasts as long as before. */
export function follows(was: Typed, now: Typed): Typed {
  const at = (day: string, clock: string): number | null => { const m = minutesOf(clock); return isDay(day) && m !== null ? noon(day) - DAY / 2 + m * 60_000 : null; };
  const from = at(was.day, was.starts), to = at(was.lastday, was.ends), next = at(now.day, now.starts);
  if (from === null || to === null || next === null || to < from) return now;
  const end = new Date(next + to - from).toISOString();
  return { ...now, lastday: end.slice(0, 10), ends: end.slice(11, 16) };
}
/** The first moment that a new date proposes: the next full hour today, and nine o'clock on another day. */
export function firstHour(day: string, today: string, minutes: number): string {
  return day === today && minutes < 22 * 60 ? `${two(Math.floor(minutes / 60) + 1)}:00` : `${two(HOURS.first)}:00`;
}
