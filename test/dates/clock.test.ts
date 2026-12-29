// follows: proof
import { describe, expect, it } from 'vitest';
import { DAY, dayAt, HOUR, knownZone, momentOf, todayIn, whenIn } from '../../workers/bbs/src/dates/clock';
import { at } from './kit';

const T = 'America/Toronto';
describe('the clock of a place', () => {
  it('finds the moment of an hour before and after the change', () => {
    expect(momentOf('2027-03-13', 9 * 60, T)).toBe(at('2027-03-13T14:00:00Z'));
    expect(momentOf('2027-03-14', 9 * 60, T)).toBe(at('2027-03-14T13:00:00Z')); // the clock changed that same night
    expect(momentOf('2027-03-15', 9 * 60, T)).toBe(at('2027-03-15T13:00:00Z'));
    expect(momentOf('2027-03-15', 9 * 60, 'Asia/Seoul')).toBe(at('2027-03-15T00:00:00Z'));
  });
  it('an hour that spring skips is read on the clock of before, and one that comes twice is its first time', () => {
    expect(momentOf('2027-03-14', 150, T)).toBe(at('2027-03-14T07:30:00Z'));
    expect(momentOf('2027-11-07', 90, T)).toBe(at('2027-11-07T05:30:00Z'));
  });
  it('a day has 23 hours in spring and 25 in autumn, and midnight can be missing', () => {
    const length = (iso: string, zone: string) => { const { from, to } = todayIn(at(iso), zone); return (to - from) / HOUR; };
    expect([length('2027-03-14T18:00:00Z', T), length('2027-11-07T18:00:00Z', T), length('2027-06-01T18:00:00Z', T)]).toEqual([23, 25, 24]);
    // In Beirut the clock goes from midnight to one o'clock.
    const { day, from } = todayIn(at('2027-03-28T09:00:00Z'), 'Asia/Beirut');
    expect([day, dayAt(from, 'Asia/Beirut'), dayAt(from - 1, 'Asia/Beirut')]).toEqual(['2027-03-28', '2027-03-28', '2027-03-27']);
  });
  it('writes each end with the name of its own hour when the clock changes in the middle', () => {
    const night = { starts: at('2027-03-14T04:30:00Z'), ends: at('2027-03-14T08:30:00Z'), day: null }, text = whenIn(night, T, 'en').replace(/\s/g, ' ');
    expect(text).toMatch(/^Saturday, March 13, 2027, 11:30 p\.m\. EST to Sunday, March 14, 2027, 4:30 a\.m\. EDT$/);
    expect(whenIn(night, T, 'fr').replace(/\s/g, ' ')).toMatch(/^samedi 13 mars 2027, 23 h 30 HNE à dimanche 14 mars 2027, 4 h 30 HAE$/);
    expect(whenIn(night, 'Asia/Seoul', 'en')).toContain('Sunday, March 14, 2027, 1:30');
  });
  it('a whole day is the same day for every reader', () => {
    const starts = at('2026-12-24T00:00:00Z'), day = { starts, ends: starts + DAY, day: '2026-12-24' };
    for (const zone of [T, 'Asia/Seoul', 'Pacific/Honolulu']) expect(whenIn(day, zone, 'en')).toBe('Thursday, December 24, 2026');
    expect(whenIn({ ...day, ends: starts + 3 * DAY }, T, 'en')).toBe('Thursday, December 24, 2026 to Saturday, December 26, 2026');
  });
  it('knows which zones exist', () => expect([knownZone('Asia/Seoul'), knownZone('Mars/Base')]).toEqual([true, false]));
});
