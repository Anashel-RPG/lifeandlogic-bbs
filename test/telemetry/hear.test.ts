// follows: proof, need
import { describe, expect, it } from 'vitest';
import { heard, stepOf, under } from '../../workers/telemetry/src/hear';
import { counted, dayOf, frameOf, startOf } from '../../workers/telemetry/src/times';
import { run } from './help';

const NOW = Date.parse('2026-12-27T18:07:30Z'), HOUR = 3_600_000;
const cell = (...runs: TraceItem[]) => heard(runs, NOW)!.doors;

describe('what the listener hears', () => {
  it('counts an error for a fault of ours alone: an answer of 500 or more, or a run that broke', () => {
    const bad = (one: Parameters<typeof run>[0]) => cell(run(one)).page!.bad;
    expect([200, 304, 400, 401, 403, 404, 429, 499].map((status) => bad({ status }))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect([500, 503, 599].map((status) => bad({ status }))).toEqual([1, 1, 1]);
    expect(['ok', 'canceled', 'responseStreamDisconnected'].map((outcome) => bad({ outcome }))).toEqual([0, 0, 0]);
    expect(['exception', 'exceededCpu', 'exceededMemory', 'scriptNotFound', 'unknown'].map((outcome) => bad({ outcome }))).toEqual([1, 1, 1, 1, 1]);
    expect(bad({ status: 503, outcome: 'exception' })).toBe(1);
  });

  it('keeps no word but those of our own list', () => {
    const sum = heard([run({ door: 'GET /c/:id' }), run({ door: 'GET /c/a-word-of-somebody' }), run({ door: null }), run({ said: 'text' }), run({ said: { d: 7 } }), run({ said: null }), run({ tag: 'a word of <somebody>' })], NOW)!;
    expect(Object.fromEntries(Object.entries(sum.doors).map(([door, { n }]) => [door, n]))).toEqual({ 'GET /c/:id': 1, other: 5, page: 1 });
    expect(sum.tags).toEqual([]);
    expect(JSON.stringify(sum)).not.toMatch(/somebody|example|CA/);
  });

  it('counts requests to the Worker, and nothing else that runs', () => {
    const others = [run({ event: { rpcMethod: 'view' } }), run({ event: { cron: '* * * * *', scheduledTime: 0 } }), run({ event: { scheduledTime: new Date(0) } })];
    expect(heard(others, NOW)).toBeNull();
    expect(cell(...others, run()).page!.n).toBe(1);
    expect(heard([run({ model: 'durableObject', entry: 'Person' }), run({ model: 'durableObject', entry: 'Person', event: { rpcMethod: 'view' } })], NOW)!.doors).toEqual({});
  });

  it('counts each run of an object under its class, with the rows that it told, and a call to the Worker never there', () => {
    const of = (more: Parameters<typeof run>[0]) => run({ model: 'durableObject', door: null, ...more });
    const { objects } = heard([
      of({ entry: 'Person', event: { rpcMethod: 'view' }, rows: [[3, 0], [4, 2]] }), of({ entry: 'Person', event: { scheduledTime: new Date(0) }, rows: [[1, 1]] }), of({ entry: 'Room', event: { getWebSocketEvent: {} } }),
      of({ entry: 'Room', outcome: 'exception' }), of({ entry: 'a-word-of-somebody', rows: [[5, 5]] }), of({ entry: undefined }), of({ entry: 'Desk', said: { r: ['9', -1] } }), of({ entry: 'Desk', said: { r: 'text' } }),
      run({ entry: 'Person', rows: [[100, 100]] }),
    ], NOW)!;
    expect(objects).toEqual({ Person: { calls: 2, read: 8, wrote: 3 }, Room: { calls: 2, read: 0, wrote: 0 }, other: { calls: 2, read: 5, wrote: 5 }, Desk: { calls: 2, read: 0, wrote: 0 } });
  });

  it('loses a run that it cannot read, and counts the others', () => {
    const broken = { get diagnosticsChannelEvents(): never { throw new Error('unreadable'); }, executionModel: 'stateless', event: { request: {} } } as unknown as TraceItem;
    expect(cell(broken, run(), run())).toMatchObject({ page: { n: 2, bad: 0 } });
  });

  it('gives a time that is right within 17 %, also when every run takes the same, and no time to a line that stays open', () => {
    for (let ms = 1; ms < 250_000; ms *= 1.07) for (const share of [0.5, 0.9]) {
      const said = under({ [stepOf(ms)]: 1000 }, share)!;
      expect(Math.abs(said - ms) / ms, `${ms} ms was read as ${said}`).toBeLessThan(0.17 + 0.05 / ms); // the figure has one decimal
    }
    const many = cell(...Array.from({ length: 80 }, () => run({ ms: 10 })), ...Array.from({ length: 20 }, () => run({ ms: 2000 }))).page!;
    expect(under(many.steps, 0.5)! / 10).toBeCloseTo(1, 0);
    expect(under(many.steps, 0.9)!).toBeGreaterThan(1500);
    expect([stepOf(0), stepOf(1e9)]).toEqual([0, 95]);
    // A line comes when it closes: with its 101, or as the visitor cut it, with no status.
    const cut = { event: { request: { url: 'https://bbs.example.com/api/line' } }, outcome: 'responseStreamDisconnected', ms: HOUR };
    for (const line of [{ status: 101, ms: HOUR }, cut]) { const open = cell(run(line)).page!; expect([open.n, open.bad, open.steps, under(open.steps, 0.5)]).toEqual([1, 0, {}, null]); }
    // A run that broke has no status either, and its time is one.
    expect(Object.keys(cell(run({ ...cut, outcome: 'exception' })).page!.steps)).toHaveLength(1);
  });
});

describe('the columns', () => {
  it('begins a day at midnight in Montreal, in summer and in winter', () => {
    const start = (at: string) => new Date(startOf('d', Date.parse(at))).toISOString();
    expect(start('2026-12-28T04:59:59Z')).toBe('2026-12-27T05:00:00.000Z');
    expect(start('2026-12-28T05:00:00Z')).toBe('2026-12-28T05:00:00.000Z');
    expect(start('2026-07-02T03:59:59Z')).toBe('2026-07-01T04:00:00.000Z');
    expect(start('2026-07-02T04:00:00Z')).toBe('2026-07-02T04:00:00.000Z');
  });

  it('has sixty minutes, ninety-six quarters or ninety days, each once, when the clocks change too', () => {
    const { columns: minutes } = frameOf('hour', null, NOW), { columns: quarters } = frameOf('day', null, NOW);
    expect([minutes.length, minutes.at(-1), minutes[0]]).toEqual([60, Date.parse('2026-12-27T18:07:00Z'), Date.parse('2026-12-27T17:08:00Z')]);
    expect([quarters.length, quarters.at(-1), quarters[0]]).toEqual([96, Date.parse('2026-12-27T18:00:00Z'), Date.parse('2026-12-26T18:15:00Z')]);
    for (const now of ['2026-12-27T18:07:30Z', '2026-04-01T04:30:00Z', '2026-03-08T07:30:00Z', '2026-11-01T06:30:00Z']) {
      const days = frameOf('days', null, Date.parse(now)).columns;
      expect(new Set(days.map(dayOf)).size).toBe(90);
      expect(days.every((at) => startOf('d', at) === at)).toBe(true);
      expect([...new Set(days.slice(1).map((at, i) => (at - days[i]!) / HOUR))].sort()).toEqual(now.startsWith('2026-04') || now.startsWith('2026-03') ? [23, 24].filter((h) => h === 24 || now.startsWith('2026-04')) : now.startsWith('2026-12') ? [24, 25] : [24]);
    }
  });

  it('leaves a column empty when nobody counted yet', () => {
    const frame = frameOf('hour', Date.parse('2026-12-27T18:05:10Z'), NOW);
    expect(frame.columns.map((_, i) => counted(frame, i)).slice(-4)).toEqual([false, true, true, true]);
    expect(counted({ ...frame, since: null }, 59)).toBe(false);
  });
});
