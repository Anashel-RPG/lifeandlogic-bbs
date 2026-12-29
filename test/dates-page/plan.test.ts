// follows: proof
// Where a date stands: its day and its hours on the clock of the reader, on ordinary days and on the days when clocks change.
import { describe, expect, it } from 'vitest';
import { daysOf, firstHour, follows, gridOf, minutesAt, moved, periodOf, piecesOn, sameClock, sharedHeight, shownDays, whenOf, wholeHours, type Typed } from '../../workers/bbs/app/dates/plan';
import type { DateRow } from '../../workers/bbs/src/shapes/dates';

const HOUR = 3_600_000, DAY = 24 * HOUR, TORONTO = 'America/Toronto', TOKYO = 'Asia/Tokyo';
const row = (id: string, starts: number, hours: number, more: Partial<DateRow> = {}): DateRow => ({
  id, title: id, place: '', note: '', starts, ends: starts + hours * HOUR, day: null, zone: TORONTO, colour: 0, by: { id: 'p_anna', name: 'Anna' }, mine: true, answer: 'yes', guests: [],
    conference: null, ...more,
});
const typed = (more: Partial<Typed> = {}): Typed => ({ whole: false, day: '2026-12-16', starts: '18:30', lastday: '2026-12-16', ends: '19:30', ...more });

describe('the days of a scale', () => {
  it('begins a week on Monday, on a Sunday too', () => {
    expect(daysOf('week', '2026-12-20')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
  });
  it('gives a month its whole weeks', () => {
    const days = daysOf('month', '2026-12-16');
    expect([days[0], days.at(-1), days.length]).toEqual(['2026-11-30', '2027-01-03', 35]);
    expect(daysOf('month', '2027-02-10')).toHaveLength(28);
  });
  it('moves by a day, a week or a month, and keeps to the end of a short month', () => {
    expect([moved('day', '2026-12-31', 1), moved('week', '2026-12-28', 1), moved('month', '2027-01-31', 1), moved('month', '2027-01-15', -1)]).toEqual(['2027-01-01', '2027-01-04', '2027-02-28',
      '2026-12-15']);
  });
  it('asks for one more day on each side', () => {
    expect(periodOf(['2026-12-16'])).toEqual({ from: Date.UTC(2026, 11, 15), to: Date.UTC(2026, 11, 18) });
  });
});

describe('a date on the days of the reader', () => {
  const at = Date.UTC(2026, 11, 16, 23, 30), days = daysOf('week', '2026-12-16');
  it('stands on the day and at the hour of each reader', () => {
    expect(piecesOn([row('concert', at, 1)], days, TORONTO)).toMatchObject([{ day: '2026-12-16', from: 18 * 60 + 30, to: 19 * 60 + 30, first: true }]);
    expect(piecesOn([row('concert', at, 1)], days, TOKYO)).toMatchObject([{ day: '2026-12-17', from: 8 * 60 + 30, first: true }]);
  });
  it('goes on after midnight, and stops there when it ends at midnight', () => {
    const late = Date.UTC(2026, 11, 17, 4);
    expect(piecesOn([row('watch', late, 2)], days, TORONTO).map((p) => [p.day, p.from, p.to, p.first])).toEqual([['2026-12-16', 1380, 1440, true], ['2026-12-17', 0, 60, false]]);
    expect(piecesOn([row('watch', late, 1)], days, TORONTO)).toHaveLength(1);
  });
  it('keeps a whole day on its day in every zone', () => {
    const fair = row('fair', Date.UTC(2026, 11, 18), 48, { day: '2026-12-18' });
    for (const zone of [TORONTO, TOKYO, 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) expect(piecesOn([fair], days, zone).map((p) => p.day)).toEqual(['2026-12-18', '2026-12-19']);
  });
  it('knows when two clocks read the same hour', () => {
    const one = row('concert', at, 1);
    expect([sameClock(one, TORONTO, 'America/New_York'), sameClock(one, TORONTO, TOKYO), sameClock(row('noon', at - 6 * HOUR, 1), TORONTO, 'America/Los_Angeles')]).toEqual([true, false, false]);
  });
});

describe('the rows of a week', () => {
  const days = daysOf('week', '2026-12-16'), at = (hour: number): number => Date.UTC(2026, 11, 16, 5) + hour * HOUR;
  it('shows nine to one, and grows to hold what is outside', () => {
    expect(gridOf(days, []).hours).toEqual([9, 10, 11, 12, 13]);
    expect(gridOf(days, piecesOn([row('early', at(7), 1), row('late', at(20.5), 1)], days, TORONTO)).hours).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
  });
  it('puts in one cell the dates that touch the same hours', () => {
    const cells = gridOf(days, piecesOn([row('a', at(9.5), 3), row('b', at(11), 1), row('c', at(13), 1)], days, TORONTO)).cells.get('2026-12-16')!;
    expect(cells.map((c) => [c.hour, c.span, c.pieces.map((p) => p.row.id)])).toEqual([[9, 4, ['a', 'b']], [13, 1, ['c']]]);
  });
  it('leaves the weekend out until something is there', () => {
    expect(shownDays(days, [], '2026-12-16', '2026-12-16')).toHaveLength(5);
    expect(shownDays(days, [], '2026-12-16', '2026-12-19')).toHaveLength(7);
    expect(shownDays(days, piecesOn([row('sat', at(9) + 3 * DAY, 1)], days, TORONTO), '2026-12-16', '2026-12-16')).toHaveLength(7);
  });
});

describe('the room that the window leaves', () => {
  it('cuts no hour of a long week, whatever its room', () => {
    const hours = Array.from({ length: 15 }, () => 53);
    for (const [room, whole] of [[300, 4], [272, 4], [271, 3], [60 + 15 * 53, 15]] as const) expect(wholeHours(room, 60, hours), `${room}`).toBe(60 + whole * 53);
    // The scroll ends at the last hour, so the last ones count. An hour that is taller than the room shows as far as it goes.
    expect([wholeHours(300, 60, [53, 53, 110, 110]), wholeHours(100, 60, [53, 53])]).toEqual([60 + 220, 60 + 53]);
  });
  it('gives each week of a month its part, and no less than its events need', () => {
    expect(sharedHeight(400, [30, 30, 30, 30, 30])).toBe(80);
    expect(sharedHeight(400, [30, 140, 30, 30, 30])).toBe(65);
    expect(sharedHeight(400, [90, 90, 90, 90, 90]), 'they need more than the room').toBe(0);
  });
});

describe('what the form holds', () => {
  it('gives the moment on the clock of the zone', () => {
    expect(whenOf(typed(), TORONTO)).toEqual({ starts: Date.UTC(2026, 11, 16, 23, 30), ends: Date.UTC(2026, 11, 17, 0, 30), day: null });
    expect(whenOf(typed(), TOKYO)).toMatchObject({ starts: Date.UTC(2026, 11, 16, 9, 30) });
  });
  it('gives the right hour in summer, and on the day when clocks change', () => {
    expect(whenOf(typed({ day: '2026-07-01', lastday: '2026-07-01' }), TORONTO)).toMatchObject({ starts: Date.UTC(2026, 6, 1, 22, 30) });
    const { starts, ends } = whenOf(typed({ day: '2026-11-01', lastday: '2026-11-01', starts: '00:30', ends: '09:00' }), TORONTO) as { starts: number; ends: number };
    expect([minutesAt(starts, TORONTO), minutesAt(ends, TORONTO), (ends - starts) / HOUR]).toEqual([30, 540, 9.5]);
  });
  it('gives a whole day its midnights', () => {
    expect(whenOf(typed({ whole: true, lastday: '2026-12-17' }), TORONTO)).toEqual({ starts: Date.UTC(2026, 11, 16, 5), ends: Date.UTC(2026, 11, 18, 5), day: '2026-12-16' });
  });
  it('names the field that is wrong', () => {
    expect([whenOf(typed({ day: '' }), TORONTO), whenOf(typed({ starts: '' }), TORONTO), whenOf(typed({ lastday: '2026-12-15' }), TORONTO), whenOf(typed({ ends: '18:00' }), TORONTO),
      whenOf(typed({ day: '2026-02-31' }), TORONTO)])
      .toEqual([{ wrong: 'day' }, { wrong: 'starts' }, { wrong: 'lastday' }, { wrong: 'ends' }, { wrong: 'day' }]);
  });
  it('lets the end follow the start', () => {
    expect(follows(typed(), typed({ starts: '23:30' }))).toMatchObject({ lastday: '2026-12-17', ends: '00:30' });
    expect(follows(typed(), typed({ day: '2026-12-20' }))).toMatchObject({ lastday: '2026-12-20', ends: '19:30' });
  });
  it('proposes the next hour today, and nine on another day', () => {
    expect([firstHour('2026-12-16', '2026-12-16', 570), firstHour('2026-12-17', '2026-12-16', 570), firstHour('2026-12-16', '2026-12-16', 1430)]).toEqual(['10:00', '09:00', '09:00']);
  });
});
