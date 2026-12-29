// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { busiest, gapsOf, nightsOf, placeOf, rowsOf, ticksOf, timeOf, topOf, topWeight, weightOf } from '../../workers/bbs/app/ops/figures';
import consoleCode from '../../workers/bbs/app/ops/console.ts?raw';
import windowCode from '../../workers/bbs/app/ops/telemetry.ts?raw';
import wordsCode from '../../workers/bbs/app/ops/words.ts?raw';

const EN = 'en-CA', MB = 1024 ** 2, GB = 1024 ** 3, MIN = 60_000;

describe('a figure of the telemetry', () => {
  it('a time that nobody measured is a dash, and never a zero', () => {
    expect([timeOf(null, EN), timeOf(0, EN), timeOf(0.6, EN)]).toEqual(['-', '< 1 ms', '< 1 ms']);
  });
  it('a time has two digits and the unit that a person reads', () => {
    expect([4.12, 86.6, 812, 994, 996, 1240, 14_200, 119_000, 150_000].map((ms) => timeOf(ms, EN))).toEqual(['4.1 ms', '87 ms', '810 ms', '990 ms', '1 s', '1.2 s', '14 s', '120 s', '2.5 min']);
  });
  it('a weight goes from one unit to the next, and a small file weighs something', () => {
    expect([0, 1, 1024, 40_000, 1.5 * MB, 1023 * MB, 1.79 * GB].map((n) => weightOf(n, EN))).toEqual(['0 KB', '1 KB', '1 KB', '40 KB', '1.5 MB', '1 GB', '1.79 GB']);
    expect([1, 1.5 * MB, 1.79 * GB].map((n) => weightOf(n, 'fr-CA'))).toEqual(['1\u00a0Ko', '1,5\u00a0Mo', '1,79\u00a0Go']);
  });
  it('the top of a scale is a round number that holds the highest column', () => {
    expect([0, 1, 2, 3, 47, 50, 51, 40_414].map(topOf)).toEqual([1, 1, 2, 5, 50, 50, 100, 50_000]);
    for (const n of [0, 900, 3 * MB, 499 * MB, 900 * MB, 1.2 * GB, 40 * GB]) expect(topWeight(n)).toBeGreaterThanOrEqual(n);
    expect([900 * MB, 1.2 * GB].map((n) => weightOf(topWeight(n), EN))).toEqual(['1 GB', '2 GB']);
  });
});

describe('the columns of a graph', () => {
  it('a column that nobody counted is a gap, and a zero is none', () => {
    expect(gapsOf([null, null, 0, 4, null, 0])).toEqual([[0, 2], [4, 5]]);
    expect(gapsOf([0, 0])).toEqual([]);
  });
  it('the busiest column is the last of the highest, and a graph of zeros has none', () => {
    expect([busiest([null, 3, 7, 7, 1]), busiest([null, 0, 0]), busiest([])]).toEqual([2 + 1, null, null]);
  });
  it('a release stands inside its column, and one before the first column stands nowhere', () => {
    const frame = { columns: [0, 10, 20], at: 24 };
    expect([placeOf(-1, frame), placeOf(5, frame), placeOf(10, frame), placeOf(24, frame)]).toEqual([null, 0.5, 1, 2.4]);
  });
  it('the hours under a graph are round for the reader, and never more than there is room for', () => {
    const columns = Array.from({ length: 60 }, (_, i) => (i + 7) * MIN), minute = (at: number): number => (at / MIN) % 1440;
    expect(ticksOf(columns, 'hour', 12, minute).map((i) => minute(columns[i]!))).toEqual([10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65]);
    expect(ticksOf(columns, 'hour', 4, minute).map((i) => minute(columns[i]!))).toEqual([15, 30, 45, 60]);
    expect(ticksOf(columns.concat(columns, columns).slice(0, 90), 'days', 3, minute)).toEqual([5, 33, 61]);
  });
  it('two tags that would touch take two rows, and one with no row left is not drawn over another', () => {
    expect(rowsOf([{ x: 0, wide: 50 }, { x: 20, wide: 50 }, { x: 30, wide: 50 }, { x: 60, wide: 50 }], 2)).toEqual([0, 1, null, 0]);
  });
  it('ninety nights end with the last one, and a night without a copy keeps its place', () => {
    const night = (day: string) => ({ day, files: 1, copies: 1, filesBytes: 1, copiesBytes: 1 }), all = nightsOf([night('2026-12-27'), night('2026-12-25')], '2026-12-27');
    expect(all.length).toBe(90);
    expect(all.slice(-3).map((one) => one.night?.day ?? null)).toEqual(['2026-12-25', null, '2026-12-27']);
    expect(new Set(all.map(({ at }) => at)).size).toBe(90);
  });
});

describe('the window', () => {
  it('names a page, a wrong address and a run without a name in plain words', () => {
    const said = /way: 'Way in', doors: \{([^}]*)\}/.exec(wordsCode)?.[1] ?? '';
    for (const door of ['page', 'none', 'other']) expect(said, door).toMatch(new RegExp(`(?:^|\\s)${door}: '[A-Z][a-z ]+'`));
  });
  it('is named by the console only when a listener counts', () => { expect(consoleCode).toContain('telemetry.hidden = !view.counted;'); });
  it('asks by itself once a minute at most, never while nobody sees it, and never after it closed', () => {
    expect(windowCode).toContain('const EVERY = 60_000;');
    expect(windowCode).toContain("if (signal.aborted || document.visibilityState !== 'visible') return;");
    expect(windowCode).toContain("signal.addEventListener('abort', () => clearTimeout(timer), { once: true });");
  });
});
