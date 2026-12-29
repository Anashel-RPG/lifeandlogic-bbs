// follows: simple, edge
// A date as this reader sees it: the hours in their own zone and language, and the nodes that several windows use.
import type { At } from '../../src/shapes/base';
import type { Answer, DateRow } from '../../src/shapes/dates';
import { knownZone } from '../../src/dates/clock';
import { call } from '../kit/api';
import { settings, tell } from '../kit/store';
import { labelled, nameOf, reader } from '../kit/words';
import { say } from '../kit/dom';
import { dayAt, firstDay, lastDay, minutesAt, sameClock } from './plan';
import { ANSWERED, W } from './words';

/** The zone of the settings, or the computer's own. */
export const zoneHere = (): string => { const { zone } = settings(); return zone && knownZone(zone) ? zone : Intl.DateTimeFormat().resolvedOptions().timeZone; };
/** « America/Argentina/Buenos_Aires » → « Buenos Aires ». */
export const placeOf = (zone: string): string => zone.split('/').at(-1)!.replace(/_/g, ' ');

const written = new Map<string, Intl.DateTimeFormat>();
function write(at: At, zone: string, how: Intl.DateTimeFormatOptions): string {
  const { locale } = reader(), key = `${locale}|${zone}|${JSON.stringify(how)}`;
  let clock = written.get(key);
  if (!clock) written.set(key, clock = new Intl.DateTimeFormat(locale, { ...how, timeZone: zone }));
  const text = clock.format(at).replace(/[\u202f\u00a0]/g, ' ').replace(/^0(\d) h/, '$1 h');
  // The board writes « 9 AM » and « Mon », as its model does, in each country where English is read.
  return locale.startsWith('en') ? text.replace(/\b([ap])\.?m\b\.?/gi, (_, half: string) => `${half.toUpperCase()}M`).replace(/^([A-Z][a-z]{2})\.$/, '$1') : text;
}
const noon = (day: string): number => Date.parse(`${day}T12:00:00Z`);
const inDay = (day: string, how: Intl.DateTimeFormatOptions): string => write(noon(day), 'UTC', how);
export const weekdayName = (day: string): string => inDay(day, { weekday: 'short' }).replace(/\.$/, '');
export const dayNumber = (day: string): string => String(Number(day.slice(8)));
export const monthName = (day: string): string => inDay(day, { month: 'long' });
export const monthYear = (day: string): string => inDay(day, { month: 'long', year: 'numeric' });
/** « Wednesday, December 16, 2026 » */
export const longDay = (day: string): string => inDay(day, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
/** Korean writes the month first. */
const monthFirst = (): boolean => reader().locale.startsWith('ko');
/** « 13–17 December », « 28 December–3 January », « 12월 13일–17일 ». */
export const spanOf = (a: string, b: string): string => {
  const same = a.slice(0, 7) === b.slice(0, 7);
  if (monthFirst()) return `${monthName(a)} ${dayNumber(a)}일–${same ? '' : `${monthName(b)} `}${dayNumber(b)}일`;
  return same ? `${dayNumber(a)}–${dayNumber(b)} ${monthName(b)}` : `${dayNumber(a)} ${monthName(a)}–${dayNumber(b)} ${monthName(b)}`;
};
export const hourLabel = (hour: number): string => (hour === 12 && reader().locale.startsWith('en') ? W.noon : write(Date.UTC(2000, 0, 1, hour), 'UTC', { hour: 'numeric' }));
export const timeOf = (at: At, zone = zoneHere()): string => write(at, zone, { hour: 'numeric', minute: '2-digit' });
/** Short, for a cell: « 9 AM », « 9:30 AM ». */
export const shortTime = (at: At): string => (minutesAt(at, zoneHere()) % 60 === 0 ? write(at, zoneHere(), { hour: 'numeric' }) : timeOf(at));

/** « 14 December », « 12월 14일 ». */
export const dayMonth = (day: string): string => (monthFirst() ? `${monthName(day)} ${dayNumber(day)}일` : `${dayNumber(day)} ${monthName(day)}`);
const shortDay = (day: string): string => `${weekdayName(day)} ${dayNumber(day)}`;
export const shortDate = (day: string): string => (monthFirst() ? `${dayMonth(day)} (${weekdayName(day)})` : `${shortDay(day)} ${monthName(day)}`);
/** Its hours alone, or « All day ». */
export function hoursOf(row: DateRow, zone = zoneHere()): string {
  if (row.day) return W.wholeDay;
  if (row.ends === row.starts) return timeOf(row.starts, zone);
  const a = dayAt(row.starts, zone), b = dayAt(row.ends, zone);
  return `${timeOf(row.starts, zone)} ${W.to} ${a === b ? '' : `${shortDate(b)}, `}${timeOf(row.ends, zone)}`;
}
/** Its day and its hours. */
export function whenText(row: DateRow, zone = zoneHere()): string {
  const a = firstDay(row, zone), b = lastDay(row, zone);
  return row.day ? `${shortDate(a)}${a === b ? '' : ` ${W.to} ${shortDate(b)}`} · ${W.wholeDay}` : `${shortDate(a)} · ${hoursOf(row, zone)}`;
}
/** The hour of the author, in words, when their clock reads something else. */
export function authorTime(row: DateRow): string | null {
  if (row.day || !knownZone(row.zone) || sameClock(row, row.zone, zoneHere())) return null;
  return W.there(whenText(row, row.zone), nameOf(row.by), placeOf(row.zone));
}
export const answersOf = (row: DateRow): string => row.guests.map((g) => labelled(nameOf(g.who), ANSWERED[g.answer])).join(' · ');
/** What is read aloud for a date: its words on the screen come first. */
export const spoken = (row: DateRow, shown: string, goesOn: boolean): string =>
  [shown, goesOn ? W.goesOn : null, whenText(row), row.place || null, row.mine ? null : W.by(nameOf(row.by)), row.guests.length && row.mine ? answersOf(row) : null].filter(Boolean).join(', ');

/** Sends the answer of a guest, says it aloud, and makes the windows ask again. */
export async function answerWith(id: string, answer: Exclude<Answer, 'waiting'>, signal?: AbortSignal): Promise<DateRow> {
  const row = await call('POST /api/dates/:id/answer', { id }, { answer }, signal ? { signal } : {});
  say(W.answered[answer]);
  tell('dates');
  return row;
}
