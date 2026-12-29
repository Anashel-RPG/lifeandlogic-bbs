// follows: ceiling, setting, simple
import type { Ceiling } from '#hub-core/check/card';
import { words } from '#hub-core/log';
import type { Job } from '#hub-core/object/base';
import { quoted, tablesIn } from '#hub-core/object/tables';

const PARTS = ['rows', 'bytes', 'calls', 'lines'] as const;
/** What one object bears: rows in all its tables, bytes on its disk, calls in one second, open lines. The card holds the same figures with their proof. */
export type Figures = Pick<Ceiling, (typeof PARTS)[number]>;
/** The setting `CEILINGS`: the figures of each class that many share. */
export type Ceilings = Readonly<Record<string, Figures>>;

const { log, failed } = words({ events: ['use'], codes: ['CEILING_NEAR'], fields: PARTS });
const PEAK = 'ceiling/peak', SAID = 'ceiling/said', DAY = 86_400_000, HOUR = 8 * 3_600_000;

/** The next night, at 08:00 in universal time. The constructor of the class asks for it: `this.wakeFor('ceiling', nightAfter());` */
export const nightAfter = (now = Date.now()): number => Math.floor((now - HOUR) / DAY + 1) * DAY + HOUR;

/** Knows how full one shared object is, and says it each night. */
export class Gauge {
  readonly #storage: DurableObjectStorage;
  readonly #lines: () => number;
  readonly #name: string;
  readonly #top: Figures | undefined;
  #second = 0;
  #count = 0;
  #peak: number;

  /** `lines` counts the open lines that are not WebSockets of the platform, for a class that keeps its own. */
  constructor(ctx: DurableObjectState, name: string, ceilings: Ceilings | undefined, lines: () => number = () => ctx.getWebSockets().length) {
    this.#storage = ctx.storage;
    this.#lines = lines;
    this.#name = name;
    this.#top = ceilings?.[name];
    this.#peak = ctx.storage.kv.get<number>(PEAK) ?? 0;
  }

  /** Counts one call, first thing in each public method. It measures and never refuses: nobody is turned away by a figure of ours. */
  call(now = Date.now()): void {
    const second = Math.floor(now / 1000);
    if (second !== this.#second) [this.#second, this.#count] = [second, 0];
    this.#count++;
    // The busiest second of the day is kept to a tenth, so that a busy object writes it a few times and not at each call.
    if (this.#count > this.#peak * 1.1) this.#storage.kv.put(PEAK, (this.#peak = this.#count));
  }

  /** What the object really holds now. It walks every row, so it is asked once a night and never by a page. */
  use(): Required<Figures> {
    const { sql } = this.#storage;
    const rows = tablesIn(sql).reduce((sum, { name }) => sum + sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quoted(name)}`).one().n, 0);
    return { rows, bytes: sql.databaseSize, calls: this.#peak, lines: this.#lines() };
  }

  /** The job of the night: `jobs() { return { ceiling: this.#gauge.job }; }` */
  readonly job: Job = { seconds: 30, run: () => this.#night(Date.now()) };

  #night(now: number): number {
    const { kv } = this.#storage, use = this.use(), top = this.#top, day = new Date(now).toISOString().slice(0, 10);
    log('use', { object: this.#name, ...use });
    if (!top) failed('SETTING_MISSING', new Error('this class has no ceiling in the settings'), { object: this.#name });
    const near = PARTS.filter((part) => use[part] >= (top?.[part] ?? Infinity) / 2);
    if (near.length && kv.get(SAID) !== day) {
      for (const part of near) failed('CEILING_NEAR', new RangeError('half of a ceiling is reached'), { object: this.#name, kind: part, count: use[part], size: top?.[part] });
      kv.put(SAID, day);
    }
    kv.put(PEAK, (this.#peak = 0));
    return nightAfter(now);
  }
}
