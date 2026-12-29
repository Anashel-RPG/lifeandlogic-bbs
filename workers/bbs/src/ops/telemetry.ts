// follows: door, binding, quiet
// What the listener counted, for the operator's page « Telemetry ». The history stays in the listener. On the board, Watch keeps only the last night that it told and the walk of the census under way.
import { queryOf } from '#hub-core/door/input';
import type { Line } from '#hub-core/door/list';
import { ask } from '#hub-core/door/private';
import { Refused } from '#hub-core/door/refusal';
import { number } from '#hub-core/log';
import { patient } from '../ask';
import { json } from '../json';
import { PAGES_OF, RANGES } from '../shapes/ops';

type Env = Cloudflare.Env;

/** Without its binding the door is closed. The listener checks both words again. */
export const telemetry: Line<Env> = json('GET /api/ops/telemetry', { class: 'staff', right: 'operate' }, async ({ url, env }) => {
  const f = queryOf(url), page = f.oneOf('page', PAGES_OF), range = f.given('range') ? f.oneOf('range', RANGES) : 'hour', { TELEMETRY: listener } = env;
  if (!listener) throw new Refused('CLOSED');
  return ask(async () => listener.view(page, range, number()), patient(5), 'telemetry');
});
