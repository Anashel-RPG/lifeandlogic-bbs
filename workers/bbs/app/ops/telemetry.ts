// follows: simple, need
// What the board did, in counts that name nobody: the requests, the objects and the files. The listener counts, and the board gives this window to an operator only.
import type { At } from '../../src/shapes/base';
import { RANGES, type Telemetry, type TelemetryDoor, type TelemetryFiles, type TelemetryObjects, type TelemetryPage, type TelemetryPile, type TelemetryRange,
  type TelemetryRequests } from '../../src/shapes/ops';
import { call } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bands, button, note, table, tabs } from '../kit/controls';
import { h, replace, say, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import type { Screen } from '../kit/types';
import { full, hour, labelled, number, reader } from '../kit/words';
import { busiest, DAYS_IN, mostOf, nightsOf, NONE, noonOf, placeOf, ticksOf, timeOf, topOf, topWeight, weightOf } from './figures';
import { graph, type Graph, type Picture } from './graph';
import { filled } from './view';
import { TELEMETRY as W } from './words';

/** The window asks by itself once a minute at most, and only while somebody can see it. */
const EVERY = 60_000;
/** These two have no copy of the night. */
const NO_COPY: ReadonlySet<string> = new Set(['PrintIndex', 'Tries']);

const time = (ms: number | null): string => timeOf(ms, reader().locale), weight = (bytes: number): string => weightOf(bytes, reader().locale);
const known = (n: number | null): string => (n === null ? NONE : number(n));
const date = (at: At, year = false): string => new Intl.DateTimeFormat(reader().locale, { timeZone: DAYS_IN, month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) }).format(at);
const minute = (at: At): number => {
  const parts = (zone?: string): Intl.DateTimeFormatPart[] => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(zone ? { timeZone: zone } : {}) }).formatToParts(at);
  let all: Intl.DateTimeFormatPart[];
  // As in the kit: a zone that this browser does not know gives the computer's own.
  try { all = parts(reader().zone); } catch { all = parts(); }
  const of = (type: string): number => Number(all.find((one) => one.type === type)?.value);
  return of('hour') * 60 + of('minute');
};

const figures = (...all: readonly (readonly [name: string, value: string, more?: string])[]): HTMLElement =>
  h('dl', { class: 'figures' }, all.map(([name, value, more]) => h('div', {}, h('dt', {}, name), h('dd', {}, value, more ? h('small', {}, more) : null))));
const nothing = (icon: string, words: string): HTMLElement => h('div', { class: 'empty' }, glyph(icon), h('p', {}, words));
/** A number that is not zero stands out by its weight. */
const errors = (n: number): Kid => (n ? h('b', {}, number(n)) : '0');

function requestsOf({ frame, n, bad, releases }: TelemetryRequests): Picture {
  const { columns, range } = frame, label = (at: At): string => (range === 'days' ? date(at) : hour(at));
  const marks = releases.flatMap(({ at, tag }) => { const place = placeOf(at, frame); return place === null ? [] : [{ place, tag, at }]; }), top = busiest(n), most = topOf(mostOf(n)), worst = topOf(mostOf(bad));
  const read = (i: number): string => {
    const all = n[i] ?? null, came = marks.filter(({ place }) => Math.min(columns.length - 1, Math.floor(place)) === i).map(({ tag }) => tag);
    return `${labelled(label(columns[i]!), all === null ? W.uncounted : W.column(all, bad[i] ?? 0))}.${came.length ? ` ${W.release(came.join(', '))}` : ''}`;
  };
  const line = [top === null ? W.quiet : W.busiest(range, label(columns[top]!), n[top]!), n.includes(null) ? W.striped : ''].filter(Boolean).join(' ');
  return {
    columns, marks, read, line, hand: W.hand[range], running: true, last: range === 'days' ? W.today : W.now,
    strips: [{ name: W.requests, values: n, top: most, most: number(most), tall: 120, look: 'main' }, { name: W.errors, values: bad, top: worst, most: number(worst), tall: 44, look: 'bad' }],
    ticks: (room) => ticksOf(columns, range, room, minute).map((i) => ({ i, words: label(columns[i]!) })),
    says: [W.graph(range, label(columns[0]!)), line, W.allErrors(bad.reduce<number>((sum, one) => sum + (one ?? 0), 0)),
      marks.length ? W.releases(marks.map(({ at, tag }) => W.releaseAt(tag, full(at))).join(', ')) : ''].filter(Boolean).join(' '),
  };
}
function weightsOf({ nights }: TelemetryFiles, night: string): Picture {
  const all = nightsOf(nights, night), columns = all.map(({ at }) => at), files = all.map((one) => one.night?.filesBytes ?? null), copies = all.map((one) => one.night?.copiesBytes ?? null);
  const [a, b] = [topWeight(mostOf(files)), topWeight(mostOf(copies))], first = all.find((one) => one.night), last = all.at(-1);
  const grew = first?.night && last?.night && first !== last ? W.grew(date(first.at), weight(first.night.filesBytes), weight(last.night.filesBytes), weight(first.night.copiesBytes), weight(last.night.copiesBytes)) : '';
  const line = [grew, all.some((one) => !one.night) ? W.striped : ''].filter(Boolean).join(' ');
  return {
    columns, marks: [], line, hand: W.nights, running: false, last: date(noonOf(night)),
    strips: [{ name: W.files, values: files, top: a, most: weight(a), tall: 80, look: 'main' }, { name: W.copies, values: copies, top: b, most: weight(b), tall: 80, look: 'other' }],
    ticks: (room) => ticksOf(columns, 'days', room, minute).map((i) => ({ i, words: date(columns[i]!) })),
    says: [W.weights, line].filter(Boolean).join(' '),
    read: (i) => { const { at, night: one } = all[i]!; return `${labelled(date(at), one ? W.nightly(weight(one.filesBytes), one.files, weight(one.copiesBytes), one.copies) : W.uncounted)}.`; },
  };
}

const doorRow = (d: TelemetryDoor): readonly Kid[] => [W.doors[d.door] ?? d.door, number(d.n), errors(d.bad), time(d.half), time(d.slow)];
/** On a phone, each number has its name beside it. */
const classTable = (all: TelemetryObjects['classes']): HTMLElement => {
  const heads = [W.many, W.held, W.calls, W.read, W.wrote];
  return h('div', { class: 'named' }, table(W.objects, [W.object, ...heads], [...all].sort((a, b) => b.calls - a.calls || (a.name < b.name ? -1 : 1)).map((c) =>
    [c.name === 'other' ? W.doors['other'] : c.name, ...[known(c.many), known(c.held), number(c.calls), number(c.read), number(c.wrote)].map((n, i) => [h('small', {}, heads[i]), n])])));
};
const pileTable = (head: string, all: readonly TelemetryPile[], names: Readonly<Record<string, string>> = {}): HTMLElement =>
  table(head, [head, W.number, W.weight], [...all].sort((a, b) => b.bytes - a.bytes).map((p) => [names[p.name] ?? p.name, number(p.n), weight(p.bytes)]));

export const telemetry: Screen = {
  kind: 'telemetry', box: [140, 44, 760, 580], title: W.title, who: 'staff',
  async fill(win) {
    const { signal } = win, place = h('div', { class: 'form telling' });
    let page: TelemetryPage = 'requests', range: TelemetryRange = 'hour', turn = 0, asked = 0, timer = 0, drawing: Graph | null = null, box = h('div', { class: 'telling' }), drawn = false;
    const heads = tabs(W.pages, [['requests', W.requests], ['objects', W.objects], ['files', W.files_]], page, (id) => { page = id as TelemetryPage; void show(); }, signal);
    const spans = RANGES.map((one) => button(`range-${one}`, W.ranges[one], { press: () => { if (range === one) return; range = one; void show(); } }));
    const choice = h('div', { class: 'ranges', role: 'group', 'aria-label': W.range }, spans), again = button('refresh', W.refresh, { press: () => { void fresh(true); } });

    const ask = (): Promise<Telemetry> => {
      asked = Date.now();
      return call('GET /api/ops/telemetry', {}, page === 'files' ? { page } : { page, range }, { signal });
    };
    /** The graph stays from one answer to the next, with the column that the person reads. */
    const put = (picture: Picture | null, before: readonly HTMLElement[], after: readonly HTMLElement[]): void => {
      const pieces = [...before, ...(picture ? [(drawing ??= graph(signal)).node] : []), ...after];
      pieces.forEach((piece, i) => { piece.dataset.item = `piece:${i}`; });
      replace(box, pieces);
      if (picture) drawing?.draw(picture);
    };
    function draw(got: Telemetry): void {
      drawn = true;
      if (got.page === 'files') {
        const { night, buckets } = got;
        bands(win, { summary: [night === null ? W.noNight : W.night(date(noonOf(night), true))], bottom: W.heaviest });
        if (night === null) { put(null, [nothing('files', W.nextFiles)], []); return; }
        const of = (name: string): TelemetryPile => buckets.find((b) => b.name === name) ?? { name, n: 0, bytes: 0 }, files = of('files'), copies = of('copies');
        put(weightsOf(got, night), [figures([W.files, weight(files.bytes), W.inFiles(files.n)], [W.copies, weight(copies.bytes), W.inFiles(copies.n)])],
          [h('div', { class: 'tables' }, pileTable(W.purpose, got.purposes, W.purposes), pileTable(W.type, got.types, W.types), pileTable(W.copyOf, got.copies))]);
        return;
      }
      const { since, at } = got.frame;
      bands(win, { summary: [W.at(hour(at)), since === null ? undefined : W.since(full(since))], bottom: W.busy });
      if (got.page === 'objects') {
        const { night, classes } = got, missing = classes.map((c) => c.name).filter((name) => NO_COPY.has(name));
        put(null, [classTable(classes)], [note(night === null ? W.nextNight : [h('b', {}, `${W.night(date(noonOf(night), true))}.`), ` ${W.census}`], missing.length ? [h('br'), W.noCopy(missing)] : null)]);
        return;
      }
      if (since === null) { put(null, [nothing('time', W.nobody)], []); return; }
      const { total, doors } = got;
      put(requestsOf(got), [figures([W.requests, number(total.n)], [W.errors, number(total.bad)], [W.half, time(total.half)], [W.slow, time(total.slow)])],
        doors.length ? [table(W.ways, [W.way, W.requests, W.errors, W.halfShort, W.slowShort], doors.map(doorRow)), note(W.openLines)] : []);
    }
    /** Another page or another range is another list: each one waits in a box of its own, so a late answer or a late fault draws nothing. */
    async function show(): Promise<void> {
      turn += 1;
      drawn = false; drawing = null;
      choice.hidden = page === 'files';
      for (const [i, one] of RANGES.entries()) spans[i]!.setAttribute('aria-pressed', String(one === range));
      win.status('');
      // The band keeps its height, and says nothing of the page that leaves.
      bands(win, { summary: ['\u00a0'], bottom: '' });
      box = h('div', { class: 'telling' });
      place.replaceChildren(box);
      win.body.scrollTop = 0;
      await filled(win, box, ask, (() => { const mine = turn; return (got: Telemetry): void => { if (mine === turn) draw(got); }; })());
    }
    /** The same page again. What stands on the screen stays there when the answer does not come. */
    async function fresh(byHand = false): Promise<void> {
      if (!drawn) { if (byHand) await show(); return; }
      const mine = turn;
      if (byHand) win.status(W.asking);
      try {
        const got = await ask();
        if (mine !== turn) return;
        draw(got);
        win.status('');
        if (byHand) say(W.fresh);
      } catch (e) { if (mine === turn) tellTrouble(win, e); }
    }

    // A window that is rolled up, minimized or behind another page of the phone is not seen. The files change once a night, so nobody asks for them again.
    const seen = (): boolean => document.visibilityState === 'visible' && win.frame.getClientRects().length > 0 && !win.frame.matches('.small,.shaded');
    const beat = (): void => {
      clearTimeout(timer);
      if (signal.aborted || document.visibilityState !== 'visible') return;
      const left = asked + EVERY - Date.now();
      if (left <= 0 && page !== 'files' && seen()) { void fresh(); }
      timer = window.setTimeout(beat, left > 0 ? left : EVERY);
    };
    document.addEventListener('visibilitychange', beat, { signal });
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });

    win.body.before(heads.node, h('div', { class: 'span' }, choice, again));
    win.body.replaceChildren(place);
    await show();
    beat();
    return { refresh: () => fresh() };
  },
};
