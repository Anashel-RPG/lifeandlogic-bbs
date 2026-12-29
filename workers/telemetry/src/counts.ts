// follows: owner, row, need
import type { Refusal } from '#hub-core/door/refusal';
import { log } from '#hub-core/log';
import { BaseObject, type Job } from '#hub-core/object/base';
import { forgetOnce, once, ONCE } from '#hub-core/object/once';
import type { Step } from '#hub-core/steps';
import type { TelemetryDoor, TelemetryFiles, TelemetryNight, TelemetryObjects, TelemetryRange, TelemetryRequests } from '../../bbs/src/shapes/ops';
import { blank, join, under, type Cell, type Sum, type Work } from './hear';
import { classesOf, filesOf, type NightRow } from './nights';
import { counted, DAY, dayOf, frameOf, HOUR, SPAN, startOf, type Span } from './times';

/** The name of the one object. */
export const COUNTS = 'counts';
export interface Env { COUNTS: DurableObjectNamespace<Counts>; CF_VERSION_METADATA: WorkerVersionMetadata }

/** A shape as SQLite gives it, one field for each column. */
type Flat<T> = { [K in keyof T]: T[K] };
type Row = { at: number; door: string; n: number; bad: number; steps: string };
const SPANS = ['m', 'q', 'd'] as const satisfies readonly Span[], KEPT = 90 * DAY;
const shown = (door: string, { n, bad, steps }: Cell): TelemetryDoor => ({ door, n, bad, half: under(steps, 0.5), slow: under(steps, 0.9) });

/** One Counts object adds each sum to its minute, quarter hour and day in a single write so the totals agree across all three intervals. */
export class Counts extends BaseObject<Env> {
  static override readonly STEPS: readonly Step[] = [
    ONCE,
    { name: 'doors', sql: `CREATE TABLE doors (span TEXT NOT NULL, at INTEGER NOT NULL, door TEXT NOT NULL, n INTEGER NOT NULL, bad INTEGER NOT NULL, steps TEXT NOT NULL,
      PRIMARY KEY (span, at, door)) WITHOUT ROWID` },
    { name: 'versions', sql: 'CREATE TABLE versions (tag TEXT PRIMARY KEY, first INTEGER NOT NULL, last INTEGER NOT NULL) WITHOUT ROWID' },
    { name: 'objects', sql: `CREATE TABLE objects (span TEXT NOT NULL, at INTEGER NOT NULL, class TEXT NOT NULL, calls INTEGER NOT NULL, read INTEGER NOT NULL, wrote INTEGER NOT NULL,
      PRIMARY KEY (span, at, class)) WITHOUT ROWID` },
    { name: 'nights', sql: `CREATE TABLE nights (day TEXT NOT NULL, list TEXT NOT NULL, place TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, held INTEGER NOT NULL,
      PRIMARY KEY (day, list, place, kind)) WITHOUT ROWID` },
  ];
  protected override jobs(): Readonly<Record<string, Job>> { return { sweep: { seconds: 60, run: () => this.#sweep(Date.now()) } }; }

  /** The listener retries a sum with the same ID after a lost reply. Record that ID and the totals together so the retry counts only once. */
  add(counts: string, id: string, sum: Sum): true | Refusal {
    const no = this.bindTo(counts); if (no) return no;
    const { storage } = this.ctx;
    this.wakeFor('sweep', Date.now() + HOUR);
    return once(storage, id, () => {
      if (storage.kv.get('since') === undefined) storage.kv.put('since', sum.at);
      for (const span of SPANS) {
        const at = startOf(span, sum.at);
        for (const [door, cell] of Object.entries(sum.doors)) this.#addTo(span, at, door, cell);
        for (const [name, { calls, read, wrote }] of Object.entries(sum.objects)) storage.sql.exec(`INSERT INTO objects (span, at, class, calls, read, wrote) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT (span, at, class) DO UPDATE SET calls = calls + excluded.calls, read = read + excluded.read, wrote = wrote + excluded.wrote`, span, at, name, calls, read, wrote);
      }
      // One write an hour is enough to know that a release still answers.
      for (const tag of sum.tags) storage.sql.exec(`INSERT INTO versions (tag, first, last) VALUES (?1, ?2, ?2)
        ON CONFLICT (tag) DO UPDATE SET last = excluded.last WHERE excluded.last > last + ${HOUR}`, tag, sum.at);
      return true as const;
    }).answer;
  }
  #addTo(span: Span, at: number, door: string, cell: Cell): void {
    const { sql } = this.ctx.storage, [had] = sql.exec<Pick<Row, 'steps'>>('SELECT steps FROM doors WHERE span = ? AND at = ? AND door = ?', span, at, door).toArray();
    const steps = JSON.stringify(join({ n: 0, bad: 0, steps: had ? JSON.parse(had.steps) as Cell['steps'] : {} }, cell).steps);
    sql.exec(`INSERT INTO doors (span, at, door, n, bad, steps) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (span, at, door) DO UPDATE SET n = n + excluded.n, bad = bad + excluded.bad, steps = excluded.steps`, span, at, door, cell.n, cell.bad, steps);
  }

  /** The page « Requests »: how many in each column, then each door over the whole range, the busiest first. */
  requests(counts: string, range: TelemetryRange): TelemetryRequests | Refusal {
    const no = this.bindTo(counts); if (no) return no;
    const { sql, kv } = this.ctx.storage, frame = frameOf(range, kv.get<number>('since') ?? null, Date.now()), [first = 0] = frame.columns, place = new Map(frame.columns.map((at, i) => [at, i]));
    const n = frame.columns.map((_, i): number | null => (counted(frame, i) ? 0 : null)), bad = [...n], all = blank(), doors = new Map<string, Cell>();
    for (const row of sql.exec<Row>('SELECT at, door, n, bad, steps FROM doors WHERE span = ? AND at >= ?', SPAN[range], first)) {
      const i = place.get(row.at), cell: Cell = { n: row.n, bad: row.bad, steps: JSON.parse(row.steps) as Cell['steps'] };
      if (i === undefined) continue;
      n[i] = (n[i] ?? 0) + row.n;
      bad[i] = (bad[i] ?? 0) + row.bad;
      join(all, cell);
      doors.set(row.door, join(doors.get(row.door) ?? blank(), cell));
    }
    // The first release still on record serves as the starting point. Only later releases get a mark on the graph.
    const releases = sql.exec<{ at: number; tag: string }>('SELECT first AS at, tag FROM versions ORDER BY first, tag').toArray().slice(1).filter(({ at }) => at >= first);
    return { page: 'requests', frame, n, bad, total: shown('all', all), releases,
      doors: [...doors].map(([door, cell]) => shown(door, cell)).sort((a, b) => b.n - a.n || (a.door < b.door ? -1 : 1)) };
  }

  /** The totals of one night, already checked by the door. The same night again takes the place of the first. */
  night(counts: string, day: string, rows: readonly TelemetryNight[]): true | Refusal {
    const no = this.bindTo(counts); if (no) return no;
    const { storage } = this.ctx;
    this.wakeFor('sweep', Date.now() + HOUR);
    storage.transactionSync(() => {
      storage.sql.exec('DELETE FROM nights WHERE day = ?', day);
      for (const { list, place, kind, n, held } of rows) storage.sql.exec(`INSERT INTO nights (day, list, place, kind, n, held) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (day, list, place, kind) DO UPDATE SET n = n + excluded.n, held = held + excluded.held`, day, list, place, kind, n, held);
    });
    return true;
  }
  #lastNight(): NightRow[] { return this.ctx.storage.sql.exec<Flat<NightRow>>('SELECT * FROM nights WHERE day = (SELECT MAX(day) FROM nights)').toArray(); }

  /** The page « Objects »: what each class did in the range, and how many there were in the last night. */
  objects(counts: string, range: TelemetryRange): TelemetryObjects | Refusal {
    const no = this.bindTo(counts); if (no) return no;
    const { sql, kv } = this.ctx.storage, frame = frameOf(range, kv.get<number>('since') ?? null, Date.now()), [first = 0] = frame.columns, night = this.#lastNight();
    const did = sql.exec<Flat<Work & { name: string }>>(`SELECT class AS name, SUM(calls) AS calls, SUM(read) AS read, SUM(wrote) AS wrote FROM objects
      WHERE span = ? AND at >= ? GROUP BY class`, SPAN[range], first);
    return { page: 'objects', frame, night: night[0]?.day ?? null, classes: classesOf(did.toArray(), night) };
  }
  /** The page « Files »: the last night, and each night before it. */
  files(counts: string): TelemetryFiles | Refusal {
    const no = this.bindTo(counts); if (no) return no;
    return filesOf(this.#lastNight(), this.ctx.storage.sql.exec<Flat<Omit<NightRow, 'place' | 'kind'>>>(
      "SELECT day, list, SUM(n) AS n, SUM(held) AS held FROM nights WHERE list <> 'objects' GROUP BY day, list ORDER BY day").toArray());
  }

  /** The hourly sweep keeps minutes for two hours, quarters for two days, days and nights for 90 days and releases for 180 days.
   * The log shows activity without opening the window. It sums requests from the start of the minute an hour ago through the current minute. */
  #sweep(now: number): number | null {
    const { sql } = this.ctx.storage, [oldest = 0] = frameOf('days', null, now).columns;
    const { count } = sql.exec<{ count: number }>("SELECT COALESCE(SUM(n), 0) AS count FROM doors WHERE span = 'm' AND at >= ?", startOf('m', now - HOUR)).one();
    log('job', { job: 'sweep', count });
    for (const [span, before] of [['m', now - 2 * HOUR], ['q', now - 2 * DAY], ['d', oldest]] as const)
      for (const table of ['doors', 'objects']) sql.exec(`DELETE FROM ${table} WHERE span = ? AND at < ?`, span, before);
    sql.exec('DELETE FROM versions WHERE last < ?', now - 2 * KEPT); // twice as long, so the release before the first mark is still known
    sql.exec('DELETE FROM nights WHERE day < ?', dayOf(oldest));
    while (forgetOnce(sql, now - HOUR));
    return ['doors', 'objects', 'nights', 'versions'].some((table) => sql.exec(`SELECT 1 FROM ${table} LIMIT 1`).toArray().length) ? now + HOUR : null;
  }
}
