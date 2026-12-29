// follows: binding, quiet, need
// Hears the runs of the board once they are over, and adds them up. The board waits for nothing. No address on the web reaches this Worker.
import { WorkerEntrypoint } from 'cloudflare:workers';
import { gate, type Callers } from '#hub-core/door/caller';
import { Fields } from '#hub-core/door/input';
import { closed, type Answer } from '#hub-core/door/private';
import { unwrap } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import { failed } from '#hub-core/log';
import { PAGES_OF, RANGES, type Telemetry, type TelemetryNight, type TelemetryPage, type TelemetryRange } from '../../bbs/src/shapes/ops';
import { COUNTS, type Env } from './counts';
import { heard, type Sum } from './hear';
import { rowIn } from './nights';

export { Counts } from './counts';

const at = (env: Env) => env.COUNTS.getByName(COUNTS);
/** The wait before each try, in milliseconds, and the seconds that one try may take. */
const WAITS = [0, 1000, 4000], SECONDS = 5;

/** Retries share one ID so a lost reply cannot double the count. A missing sum can lower the total without leaving a visible gap in the graph. */
async function send(env: Env, sum: Sum): Promise<void> {
  const id = crypto.randomUUID();
  let why: unknown;
  for (const wait of WAITS) {
    if (wait) await scheduler.wait(wait);
    try { unwrap(await within(SECONDS, async () => at(env).add(COUNTS, id, sum))); return; } catch (e) { why = e; }
  }
  failed('STORE_FAILED', why, { object: 'Counts', tries: WAITS.length });
}

export default {
  ...closed,
  tail(runs, env, ctx) {
    const sum = heard(runs, Date.now());
    if (sum) ctx.waitUntil(send(env, sum));
  },
} satisfies ExportedHandler<Env>;

export interface DeskDoor {
  /** One page of the window, over one range of time. */
  view(page: TelemetryPage, range: TelemetryRange, number?: string): Answer<Telemetry>;
  /** The census of one night, whole. The same night again takes the place of the first. */
  night(day: string, rows: readonly TelemetryNight[], number?: string): Answer<true>;
}
/** The board alone: its operator reads, and its watch tells the night. */
export const CALLERS = { 'll-bbs': { may: ['view', 'night'] } } as const satisfies Callers<DeskDoor>;
const asked = gate('Desk', CALLERS);
/** The private Desk checks the board's requests before it reads a graph or replaces a night in Counts. */
export class Desk extends WorkerEntrypoint<Env> implements DeskDoor {
  view(page: TelemetryPage, range: TelemetryRange, number?: string): Answer<Telemetry> {
    return asked(this.ctx.props, 'view', number, async () => {
      const f = new Fields({ page, range }), asks = f.oneOf('page', PAGES_OF), over = f.oneOf('range', RANGES), counts = at(this.env);
      switch (asks) {
        case 'requests': return unwrap(await counts.requests(COUNTS, over));
        case 'objects': return unwrap(await counts.objects(COUNTS, over));
        case 'files': return unwrap(await counts.files(COUNTS));
      }
    });
  }
  night(day: string, rows: readonly TelemetryNight[], number?: string): Answer<true> {
    return asked(this.ctx.props, 'night', number, async () => {
      const f = new Fields({ day, rows });
      return unwrap(await at(this.env).night(COUNTS, f.day('day'), f.each('rows', (list, i) => rowIn(list.inside(i)))));
    });
  }
}
