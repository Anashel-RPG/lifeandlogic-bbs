// follows: proof, owner, row
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import type { TelemetryRange, TelemetryRequests } from '../../workers/bbs/src/shapes/ops';
import { Counts, COUNTS, type Env } from '../../workers/telemetry/src/counts';
import { heard } from '../../workers/telemetry/src/hear';
import { HOUR } from '../kit';
import { onStorage, run, type MadeUp } from './help';

const START = Date.parse('2027-01-04T17:14:30Z'), MINUTE = 60_000, DAY = 24 * HOUR;
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: START }); });
afterEach(() => { vi.useRealTimers(); });

/** The object of the listener, on a storage of its own. */
const counts = <T>(work: (object: Counts, state: DurableObjectState) => T | Promise<T>): Promise<T> => onStorage(COUNTS, async (state) => {
  await state.storage.deleteAll();
  return work(new Counts(state, {} as Env), state);
});
const add = (object: Counts, runs: MadeUp[], id: string = crypto.randomUUID()) => object.add(COUNTS, id, heard(runs.map(run), Date.now())!);
function see(object: Counts, range: TelemetryRange): TelemetryRequests {
  const seen = object.requests(COUNTS, range);
  if (isRefusal(seen)) throw new Error(seen.refused);
  return seen;
}
/** The columns that have something, by how far they are from the last one. */
const full = ({ n }: TelemetryRequests) => Object.fromEntries(n.map((v, i) => [i - n.length + 1, v] as const).filter(([, v]) => v));

it('adds up one run in its minute, its quarter of an hour and its day, and the three agree', () => counts((object) => {
  add(object, [{}, { status: 503 }, { door: 'GET /api/hello', ms: 100 }]);
  vi.setSystemTime(START + MINUTE); // 17:15:30: another minute and another quarter, on the same day
  add(object, [{}, {}]);
  vi.setSystemTime(START + 13 * HOUR); // 01:14 in Montreal, the day after
  add(object, [{ door: 'none' }]);
  expect(full(see(object, 'hour'))).toEqual({ 0: 1 });
  expect(full(see(object, 'day'))).toEqual({ '-52': 3, '-51': 2, 0: 1 });
  expect(full(see(object, 'days'))).toEqual({ '-1': 5, 0: 1 });
  const { doors, total, bad } = see(object, 'days');
  expect(doors.map((d) => [d.door, d.n, d.bad])).toEqual([['page', 4, 1], ['GET /api/hello', 1, 0], ['none', 1, 0]]);
  expect([total.door, total.n, total.bad, bad.at(-2), bad.at(-1)]).toEqual(['all', 6, 1, 1, 0]);
  expect(Math.abs(total.half! - 10)).toBeLessThan(2);
}));

it('adds a sum once when it comes again under the same id', () => counts((object) => {
  add(object, [{}, {}], 'one-sum');
  add(object, [{}, {}], 'one-sum');
  expect(see(object, 'hour').total.n).toBe(2);
}));

it('leaves the time before the count empty, and shows a zero after it', () => counts((object) => {
  expect(see(object, 'hour').n.every((n) => n === null)).toBe(true);
  add(object, [{}]);
  vi.setSystemTime(START + 2 * MINUTE);
  const { n, bad, frame } = see(object, 'hour');
  expect([n.slice(-4), bad.slice(-4)]).toEqual([[null, 1, 0, 0], [null, 0, 0, 0]]);
  expect([frame.since, frame.at, frame.columns.length]).toEqual([START, START + 2 * MINUTE, 60]);
}));

it('marks a release when its tag is heard for the first time after another one', () => counts((object) => {
  add(object, [{ tag: 'aaaaaaa' }, { tag: 'aaaaaaa' }]);
  vi.setSystemTime(START + 5 * MINUTE);
  add(object, [{ tag: 'aaaaaaa' }, { tag: 'bbbbbbb' }]);
  vi.setSystemTime(START + 6 * MINUTE);
  add(object, [{ tag: 'bbbbbbb' }]);
  expect(see(object, 'hour').releases).toEqual([{ at: START + 5 * MINUTE, tag: 'bbbbbbb' }]);
}));

it('forgets minutes after two hours, quarters after two days, days after ninety days, releases after a hundred and eighty', () => counts(async (object, { storage }) => {
  const left = () => storage.sql.exec<{ span: string; n: number }>('SELECT span, COUNT(*) AS n FROM doors GROUP BY span ORDER BY span').toArray().map(({ span, n }) => `${span}${n}`).join(' ');
  const at = async (time: number) => { vi.setSystemTime(time); await object.alarm({ scheduledTime: time } as AlarmInvocationInfo); return left(); };
  add(object, [{ tag: 'aaaaaaa' }], 'old');
  expect(left()).toBe('d1 m1 q1');
  const said = vi.spyOn(console, 'log');
  expect(await at(START + HOUR)).toBe('d1 m1 q1');
  expect(said.mock.calls).toContainEqual([{ event: 'job', number: expect.any(String) as string, job: 'sweep', count: 1 }]);
  said.mockRestore();
  expect(storage.sql.exec('SELECT key FROM once').toArray()).toEqual([{ key: 'old' }]);
  expect(await at(START + 3 * HOUR)).toBe('d1 q1');
  expect(storage.sql.exec('SELECT key FROM once').toArray()).toEqual([]);
  expect(await at(START + 2 * DAY + HOUR)).toBe('d1');
  expect(await at(START + 89 * DAY)).toBe('d1');
  expect(storage.sql.exec('SELECT tag FROM versions').toArray()).toHaveLength(1);
  expect(await at(START + 91 * DAY)).toBe('');
  expect(storage.sql.exec('SELECT tag FROM versions').toArray()).toHaveLength(1);
  expect(await at(START + 181 * DAY)).toBe('');
  expect(storage.sql.exec('SELECT tag FROM versions').toArray()).toEqual([]);
}));

it('adds up the objects in the same write as the doors, and has a line for each class, a quiet one too', () => counts((object) => {
  const person: MadeUp = { model: 'durableObject', entry: 'Person', rows: [[7, 2]] };
  add(object, [person, person, {}], 'one-sum');
  add(object, [person, person, {}], 'one-sum');
  vi.setSystemTime(START + 13 * HOUR);
  add(object, [{ model: 'durableObject', entry: 'Watch', rows: [[1, 1]] }]);
  const of = (range: TelemetryRange) => { const seen = object.objects(COUNTS, range); if (isRefusal(seen)) throw new Error(seen.refused); return seen; };
  const full = (range: TelemetryRange) => Object.fromEntries(of(range).classes.filter((c) => c.calls).map((c) => [c.name, [c.calls, c.read, c.wrote]]));
  expect(full('hour')).toEqual({ Watch: [1, 1, 1] });
  expect(full('day')).toEqual({ Person: [2, 14, 4], Watch: [1, 1, 1] });
  expect(full('days')).toEqual({ Person: [2, 14, 4], Watch: [1, 1, 1] });
  expect(of('hour').classes.map((c) => c.name)).toEqual(['Access', 'Board', 'Conference', 'Desk', 'Directory', 'Index', 'Person', 'PrintIndex', 'Room', 'Tries', 'Watch']);
  expect(of('hour').classes.every((c) => c.many === null && c.held === null)).toBe(true);
  expect([of('hour').night, see(object, 'days').total.n]).toEqual([null, 1]);
}));

it('keeps a night ninety days, and a day of the objects as long', () => counts(async (object, { storage }) => {
  const nights = () => storage.sql.exec<{ day: string }>('SELECT DISTINCT day FROM nights ORDER BY day').toArray().map(({ day }) => day);
  const at = async (time: number) => { vi.setSystemTime(time); await object.alarm({ scheduledTime: time } as AlarmInvocationInfo); };
  const row = { list: 'files', place: 'posts', kind: 'png', n: 1, held: 10 } as const;
  expect(object.night('somebody', '2027-01-04', [row])).toMatchObject({ refused: 'NOT_FOUND' });
  add(object, [{ model: 'durableObject', entry: 'Person' }]);
  object.night(COUNTS, '2027-01-04', [row]);
  object.night(COUNTS, '2027-01-05', [row]);
  await at(START + 89 * DAY);
  expect([nights(), storage.sql.exec('SELECT span FROM objects').toArray()]).toEqual([['2027-01-04', '2027-01-05'], [{ span: 'd' }]]);
  await at(START + 90 * DAY);
  expect([nights(), storage.sql.exec('SELECT span FROM objects').toArray()]).toEqual([['2027-01-05'], []]);
}));

it('refuses every other name', () => counts((object) => {
  expect(object.add('somebody', 'x', heard([run()], START)!)).toMatchObject({ refused: 'NOT_FOUND' });
  expect(object.requests('somebody', 'hour')).toMatchObject({ refused: 'NOT_FOUND' });
  expect(see(object, 'hour').total.n).toBe(0);
}));
