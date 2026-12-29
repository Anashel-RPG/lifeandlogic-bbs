// follows: rule, simple
// The clock of a place. A date is kept as a moment and the name of a zone, and these functions say what the clock on the wall reads there, on the days when the hour changes too.
import { LOCALES, type Lang } from '../shapes/base';

export const DAY = 86_400_000, HOUR = 3_600_000;
const wall = new Map<string, Intl.DateTimeFormat>();
/** What the wall reads, written as if it were universal time: two of them can be compared and subtracted. */
function reads(at: number, zone: string): number {
  let clock = wall.get(zone);
  if (!clock) {
    const whole = { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' } as const;
    wall.set(zone, clock = new Intl.DateTimeFormat('en', { timeZone: zone, hourCycle: 'h23', ...whole }));
  }
  const p = Object.fromEntries(clock.formatToParts(at).map(({ type, value }) => [type, Number(value)])) as Record<string, number>;
  return Date.UTC(p.year!, p.month! - 1, p.day, p.hour, p.minute, p.second);
}

/** Whether this machine knows the zone. */
export function knownZone(zone: string): boolean {
  try { return Boolean(new Intl.DateTimeFormat('en', { timeZone: zone })); } catch { return false; }
}
/** The day that the calendar of this place shows, « 2026-12-24 ». */
export const dayAt = (at: number, zone: string): string => new Date(reads(at, zone)).toISOString().slice(0, 10);

/** The moment when the clock of this place reads this day and these minutes. An hour that comes twice in autumn is its first time. One that spring skips
 *  is read on the clock of before, so a missing midnight is the moment of the change. */
export function momentOf(day: string, minutes: number, zone: string): number {
  const wanted = Date.parse(`${day}T00:00:00Z`) + minutes * 60_000;
  const tries = [wanted - DAY, wanted + DAY].map((near) => wanted - (reads(near, zone) - near)), right = tries.filter((at) => reads(at, zone) === wanted);
  return right.length ? Math.min(...right) : Math.max(...tries);
}
/** Today in this place: its name, and its two ends. It lasts 23 or 25 hours when the clock changes. */
export function todayIn(now: number, zone: string): { readonly day: string; readonly from: number; readonly to: number } {
  const day = dayAt(now, zone), next = new Date(Date.parse(`${day}T00:00:00Z`) + DAY).toISOString().slice(0, 10);
  return { day, from: momentOf(day, 0, zone), to: momentOf(next, 0, zone) };
}

/** French says « 4 h 30 ». The platform puts a zero in front when the zone or the date is written too. No English hour has this form. */
export const hourSaid = (text: string): string => text.replace(/\b0(?=\d\sh\s)/, '');

export interface Span { readonly starts: number; readonly ends: number; readonly day: string | null }
/** When a date is, in the words of the reader and on the clock of a place. Each end has the name of its own hour, because the clock can change between the two. */
export function whenIn({ starts, ends, day }: Span, zone: string, lang: Lang): string {
  const tag = LOCALES[lang], to = { en: ' to ', fr: ' à ', ko: ' ~ ' }[lang], where = day ? 'UTC' : zone;
  const date = new Intl.DateTimeFormat(tag, { timeZone: where, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  if (day) return ends - starts <= DAY ? date.format(starts) : `${date.format(starts)}${to}${date.format(ends - DAY)}`;
  const clock = new Intl.DateTimeFormat(tag, { timeZone: where, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }), time = (at: number): string => hourSaid(clock.format(at));
  const first = `${date.format(starts)}, ${time(starts)}`;
  if (ends === starts) return first;
  return `${first}${to}${dayAt(starts, zone) === dayAt(ends, zone) ? '' : `${date.format(ends)}, `}${time(ends)}`;
}
