// follows: rule, simple
// The figures of « Telemetry », with no page: units, the top of a scale, the columns that nobody counted, and where the words of a graph stand.
import type { At } from '../../src/shapes/base';
import type { TelemetryFiles, TelemetryFrame, TelemetryRange } from '../../src/shapes/ops';

/** What nobody knows. A zero is written 0. */
export const NONE = '-';
/** The board begins its days at midnight there, wherever the reader is. */
export const DAYS_IN = 'America/Toronto';
const NIGHTS = 90, DAY = 86_400_000;

const written = (n: number, locale: string, digits: number): string => new Intl.NumberFormat(locale, { maximumSignificantDigits: digits }).format(n);
/** A time is right within 17 %, so it has two digits. */
export function timeOf(ms: number | null, locale: string): string {
  if (ms === null) return NONE;
  if (ms < 1) return '< 1 ms';
  if (ms < 995) return `${written(ms, locale, 2)} ms`;
  return ms < 119_500 ? `${written(ms / 1000, locale, 2)} s` : `${written(ms / 60_000, locale, 2)} min`;
}

const UNITS = ['KB', 'MB', 'GB', 'TB'] as const;
/** « 0 KB », « 1 KB » for anything smaller, then three digits. French writes « 425 Mo ». */
export function weightOf(bytes: number, locale: string): string {
  let n = bytes / 1024, unit = 0;
  while (n >= 999.5 && unit < UNITS.length - 1) { n /= 1024; unit += 1; }
  return `${unit ? written(n, locale, n < 1 ? 2 : 3) : new Intl.NumberFormat(locale).format(Math.ceil(n))}${locale.startsWith('fr') ? `\u00a0${UNITS[unit]![0]}o` : ` ${UNITS[unit]}`}`;
}

/** The first of 1, 2, 5, 10, 20… that holds this number. Never under 1, so that an empty graph has a scale. */
export function topOf(most: number): number {
  if (most <= 1) return 1;
  const ten = 10 ** Math.floor(Math.log10(most));
  return ([1, 2, 5, 10].find((n) => n * ten >= most) ?? 10) * ten;
}
/** The same for bytes: a round number of the unit in which it is written. */
export function topWeight(most: number): number {
  let unit = 1024;
  while (most / unit > 500 && unit < 1024 ** 4) unit *= 1024;
  const n = most / unit;
  return (n > 0 && n < 1 && unit > 1024 ? 1 : topOf(n)) * unit;
}
export const mostOf = (all: readonly (number | null)[]): number => all.reduce<number>((most, n) => Math.max(most, n ?? 0), 0);

/** The columns that nobody counted, side by side in one piece: [the first, the one after the last]. */
export function gapsOf(all: readonly (number | null)[]): readonly (readonly [from: number, to: number])[] {
  const gaps: [number, number][] = [];
  all.forEach((n, i) => {
    if (n !== null) return;
    const last = gaps.at(-1);
    if (last?.[1] === i) last[1] = i + 1; else gaps.push([i, i + 1]);
  });
  return gaps;
}
/** The column with the most, the last one when two are equal. Null: there is nothing over zero. */
export function busiest(all: readonly (number | null)[]): number | null {
  const most = mostOf(all);
  return most > 0 ? all.lastIndexOf(most) : null;
}

/** Where a moment stands, counted in columns. Null: before the first one. */
export function placeOf(at: At, { columns, at: now }: Pick<TelemetryFrame, 'columns' | 'at'>): number | null {
  const i = columns.findLastIndex((start) => start <= at), start = columns[i];
  if (start === undefined) return null;
  const long = (columns[i + 1] ?? Math.max(now, start + (start - (columns[i - 1] ?? start)))) - start;
  return i + (long > 0 ? Math.min(1, (at - start) / long) : 0);
}

const MINUTES: Readonly<Record<'hour' | 'day', readonly number[]>> = { hour: [5, 10, 15, 30], day: [60, 120, 180, 360, 720] }, WEEKS = [7, 14, 28];
/** The columns that have their time written under them, `most` at most: round hours of the reader, or whole weeks back from the last day, which has its own word. `minute`: of the day, for the reader. */
export function ticksOf(columns: readonly At[], range: TelemetryRange, most: number, minute: (at: At) => number): readonly number[] {
  const all = columns.map((_, i) => i), fits = (every: number): readonly number[] =>
    all.filter((i) => (range === 'days' ? i < columns.length - 1 && (columns.length - 1 - i) % every === 0 : minute(columns[i]!) % every === 0));
  const steps = range === 'days' ? WEEKS : MINUTES[range];
  return steps.map(fits).find((found) => found.length <= most) ?? [];
}
/** Each word takes the first row where it touches no other. Null: the rows are full, and the word is not drawn. `x` grows from one word to the next. */
export function rowsOf(words: readonly { readonly x: number; readonly wide: number }[], rows: number): readonly (number | null)[] {
  const ends: number[] = [];
  return words.map(({ x, wide }) => {
    for (let row = 0; row < rows; row++) if ((ends[row] ?? -Infinity) <= x) { ends[row] = x + wide; return row; }
    return null;
  });
}

type Night = TelemetryFiles['nights'][number];
/** Ninety nights that end with the last one. A night without a copy is null, and its place stays. Noon in London is the same day in Montreal. */
export function nightsOf(nights: readonly Night[], last: string): readonly { readonly at: At; readonly night: Night | null }[] {
  const had = new Map(nights.map((one) => [one.day, one])), end = noonOf(last);
  return Array.from({ length: NIGHTS }, (_, i) => { const at = end - (NIGHTS - 1 - i) * DAY; return { at, night: had.get(new Date(at).toISOString().slice(0, 10)) ?? null }; });
}
export const noonOf = (day: string): At => Date.parse(`${day}T12:00:00Z`);
