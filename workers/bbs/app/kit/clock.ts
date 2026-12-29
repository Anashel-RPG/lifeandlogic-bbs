// follows: rule
// Dates, sizes and counts, in the language and the zone of the reader. The caller gives them, and the present moment too.
import type { At } from '../../src/shapes/base';

export interface Reader { readonly locale: string; readonly zone: string }
const kept = new Map<string, Intl.DateTimeFormat>();
function write(at: At, { locale, zone }: Reader, how: Intl.DateTimeFormatOptions): string {
  const key = JSON.stringify([locale, zone, how]);
  let made = kept.get(key);
  if (!made) {
    // A zone that this browser does not know gives the computer's own.
    try { made = new Intl.DateTimeFormat(locale, { ...how, ...(zone ? { timeZone: zone } : {}) }); } catch { made = new Intl.DateTimeFormat(locale, how); }
    kept.set(key, made);
  }
  // As in the model: a plain space where browsers put a narrow one, and AM where the English of Canada writes « a.m. ».
  return made.format(at).replace(/[\u202f\u00a0]/g, ' ').replace(/ [ap]\.?m\.?$/i, (half) => half.replace(/\./g, '').toUpperCase());
}
const dayKey = (at: At, reader: Reader): string => write(at, { locale: 'en-CA', zone: reader.zone }, { year: 'numeric', month: '2-digit', day: '2-digit' });

export const hourOf = (at: At, r: Reader): string => write(at, r, { hour: 'numeric', minute: '2-digit' });
export const dayOf = (at: At, r: Reader): string => write(at, r, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
export const fullOf = (at: At, r: Reader): string => write(at, r, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/** The date column of a list: the hour today, the day this year, the year before that. */
export function whenOf(at: At, r: Reader, now: At): string {
  const day = dayKey(at, r), today = dayKey(now, r);
  if (day === today) return hourOf(at, r);
  return write(at, r, { month: 'short', day: 'numeric', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) });
}
const STEPS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [['day', 86_400_000], ['hour', 3_600_000], ['minute', 60_000], ['second', 1_000]];
/** « in 61 minutes », then « in 2 hours »: a unit counts from two of it, so that nobody waits an hour more than there is. */
export function untilOf(at: At, { locale }: Reader, now: At): string {
  const far = at - now, [unit, ms] = STEPS.find(([, step]) => Math.abs(far) >= 2 * step) ?? STEPS[3]!;
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(far / ms), unit);
}
export const numberOf = (n: number, locale: string): string => new Intl.NumberFormat(locale).format(n);
/** « 1K » is the smallest size, as on the boards of the time. French writes « 1 Ko » and « 2,5 Mo ». */
export function sizeOf(bytes: number, locale: string): string {
  const french = locale.startsWith('fr');
  if (bytes < 1_048_576) return `${numberOf(Math.max(1, Math.ceil(bytes / 1024)), locale)}${french ? '\u00a0Ko' : 'K'}`;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1_048_576)}${french ? '\u00a0Mo' : ' MB'}`;
}
/** « Tide » → « Re: Tide » → « Re(2): Tide ». */
export function answerOf(subject: string): string {
  const said = /^\s*re(?:\((\d{1,4})\))?:\s*/i.exec(subject), rest = subject.slice(said?.[0].length ?? 0).trim();
  return said ? `Re(${Number(said[1] ?? 1) + 1}): ${rest}` : `Re: ${rest}`;
}
