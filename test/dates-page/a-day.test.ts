// follows: proof, view
// A day that a person presses in the month opens as a day, with its hours and what it holds.
import { moment, press } from '../kit/screen';
import { ada, front, opened, windowNow } from '../kit/open';
import { beforeAll, expect, it } from 'vitest';
import type { DateRow } from '../../workers/bbs/src/shapes/dates';
import { open } from '../../workers/bbs/app/shell';

const race: DateRow = {
  id: 'd-1', title: 'The race of the small boats', place: 'The pier', note: '', starts: Date.UTC(2026, 11, 16, 14), ends: Date.UTC(2026, 11, 16, 16), day: null, zone: 'UTC', colour: 1,
  by: { id: ada.id, name: ada.name }, mine: true, answer: 'yes', guests: [], conference: null,
};
beforeAll(async () => { await opened({ dates: [race] }); });
const shown = (): string[] => [...windowNow().querySelectorAll<HTMLElement>('th')].map((th) => th.textContent ?? '');

it('a day of the month opens the calendar at that day', async () => {
  open('calendar', { scale: 'month', day: '2026-12-09' });
  await moment(20);
  expect([front(), windowNow().querySelectorAll('.month').length, shown().length]).toEqual(['calendar', 1, 7]);
  press('.window.active .month [data-show="2026-12-16"]');
  await moment(20);
  expect([windowNow().querySelectorAll('.month').length, shown()]).toEqual([0, ['Time', 'Wed 16']]);
  expect(windowNow().querySelector('.week.day [data-date=d-1]')?.textContent).toContain('The race of the small boats');
  expect(windowNow().querySelector('[data-go=day]')?.getAttribute('aria-pressed')).toBe('true');
});
it('a day of another month, and a day that holds nothing, open too', async () => {
  open('calendar', { scale: 'month', day: '2026-12-10' });
  await moment(20);
  press('.window.active .month [data-show="2026-12-31"]');
  await moment(20);
  expect(shown()).toEqual(['Time', 'Thu 31']);
  expect(windowNow().querySelectorAll('[data-date]')).toHaveLength(0);
});
