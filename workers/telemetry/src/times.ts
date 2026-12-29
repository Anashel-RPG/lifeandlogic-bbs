// follows: rule, simple
// When each column of a graph begins: sixty minutes, ninety-six quarters of an hour, or ninety days. A day begins at midnight in Montreal.
import type { TelemetryFrame, TelemetryRange } from '../../bbs/src/shapes/ops';

export const MINUTE = 60_000, QUARTER = 15 * MINUTE, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** The three sizes of time that a table holds: a minute, a quarter of an hour, a day. */
export type Span = 'm' | 'q' | 'd';
export const SPAN: Readonly<Record<TelemetryRange, Span>> = { hour: 'm', day: 'q', days: 'd' };
const COLUMNS: Readonly<Record<Span, number>> = { m: 60, q: 96, d: 90 };

const LOCAL = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The day in Montreal, as « 2026-12-27 ». */
export const dayOf = (at: number): string => LOCAL.format(at);
/** Montreal midnight falls at 04:00 UTC in summer and 05:00 UTC in winter. */
function midnight(day: string): number {
  const at = Date.parse(`${day}T04:00:00Z`);
  return dayOf(at) === day ? at : at + HOUR;
}
/** Montreal differs from UTC by whole hours, so minutes and quarter hours start at the same instant on both clocks. */
export const startOf = (span: Span, at: number): number => (span === 'd' ? midnight(dayOf(at)) : Math.floor(at / (span === 'm' ? MINUTE : QUARTER)) * (span === 'm' ? MINUTE : QUARTER));
/** Stepping back 12 hours from midnight finds the preceding local date even when the clocks make a day 23 or 25 hours long. */
const before = (span: Span, start: number): number => startOf(span, start - (span === 'd' ? DAY / 2 : 1));

/** The columns of a range, the last one still running. */
export function frameOf(range: TelemetryRange, since: number | null, now: number): TelemetryFrame {
  const span = SPAN[range], columns = [startOf(span, now)];
  while (columns.length < COLUMNS[span]) columns.unshift(before(span, columns[0]!));
  return { range, columns, since, at: now };
}
/** A column is empty until counting begins. After that, zero means no recorded requests in that interval. */
export const counted = ({ columns, since }: TelemetryFrame, i: number): boolean => since !== null && (columns[i + 1] ?? Infinity) > since;
