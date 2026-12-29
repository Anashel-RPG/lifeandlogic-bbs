// follows: quiet, simple
// What the board says when something of its own goes wrong. The Watch gathers it and writes one letter to the operators, then it is quiet.
import { ask } from '#hub-core/door/private';
import { failed } from '#hub-core/log';
import type { Sentence } from '#hub-core/log/alerts';
import type { Job } from '#hub-core/object/base';
import { owedNow } from '#hub-core/outbox';
import { patient, watchAt } from '../ask';

type Env = Cloudflare.Env;
export const SIGNS = {
  BOARD_FAILS: { says: 'The board could not answer some requests. The people who asked were told to try again.',
    repair: 'Read the log of the Worker at this time. When it began with a release, put the one before it back.' },
  WORK_LATE: { says: 'Work that one part of the board owes to another has waited for more than an hour.',
    repair: 'Read the log of the Worker for the lines OWED_LATE and JOB_FAILED. The work is still there, and it is tried again by itself.' },
  COPY_FAILED: { says: 'The copy of the night failed for one object of this kind.',
    repair: 'Look at the bucket of the copies and at the log of the Worker. The copy is tried again each hour.' },
  COPY_TOO_BIG: { says: 'An object of this kind is too big for the copy of the night, and it has no new copy.',
    repair: 'When it is a conference, open a second one for what comes next, as docs/capacity.md says. The copy is tried again each night.' },
  COPY_MISSING: { says: 'No copy of this object is recent enough. A copy is made during the night that follows a change, and again every fourteen days.',
    repair: 'Look at the bucket of the copies and at the log of the Worker, then ask for a copy now.' },
} as const satisfies Readonly<Record<string, Sentence>>;
export type Sign = keyof typeof SIGNS;

/** One try, five seconds. It never throws: what failed is not made worse by the call. */
export async function sign(env: Env, code: Sign, subject: string, count = 1): Promise<void> {
  const it = { ...SIGNS[code], code, subject, count, at: Date.now(), act: crypto.randomUUID() };
  try { await ask(async () => watchAt(env).report('watch', it), patient(5), 'watch'); } catch (e) { failed('NEIGHBOUR_SILENT', e, { kind: code }); }
}
export async function mended(env: Env, code: Sign, subject: string): Promise<void> {
  try { await ask(async () => watchAt(env).settled('watch', { code, subject, at: Date.now() }), patient(5), 'watch'); } catch (e) { failed('NEIGHBOUR_SILENT', e, { kind: code }); }
}

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** After an answer of the Worker: `ctx.waitUntil(unwell(env, answer.status))`. The Watch counts them and speaks once a minute. */
export async function unwell(env: Env, status: number): Promise<void> {
  if (status < 500) return;
  try { await ask(async () => watchAt(env).fell('watch'), patient(5), 'watch'); } catch (e) { failed('NEIGHBOUR_SILENT', e, { kind: 'BOARD_FAILS' }); }
}

/** The jobs of an object, watched: a copy that fails and work that is late call the Watch once, and it hears when they are well again. `kind` is the name of the class. */
export function watched(ctx: DurableObjectState, env: Env, kind: string, jobs: Readonly<Record<string, Job>>): Readonly<Record<string, Job>> {
  const { sql, kv } = ctx.storage;
  const say = async (code: Sign, bad: boolean): Promise<void> => {
    const flag = `sign/${code}`;
    if (bad === Boolean(kv.get(flag))) return;
    if (bad) kv.put(flag, true); else kv.delete(flag);
    await (bad ? sign(env, code, kind) : mended(env, code, kind));
  };
  const { copy, outbox } = jobs, all: Record<string, Job> = { ...jobs };
  if (copy) all.copy = { seconds: copy.seconds + 6, run: async (signal) => {
    try {
      const next = await copy.run(signal);
      await say('COPY_FAILED', false);
      await say('COPY_TOO_BIG', false);
      return next;
    } catch (e) {
      const big = e instanceof RangeError;
      await say(big ? 'COPY_TOO_BIG' : 'COPY_FAILED', true);
      if (!big) throw e;
      // The object is closed during a copy. In an hour it would fail the same way, and everybody would wait for it again.
      failed('JOB_FAILED', e, { job: 'copy', object: kind });
      return Date.now() + DAY;
    }
  } };
  if (outbox) all.outbox = { seconds: outbox.seconds + 6, run: async (signal) => {
    const next = await outbox.run(signal), { since: first, waiting } = owedNow(sql);
    await say('WORK_LATE', waiting > 0 || (first !== null && first < Date.now() - HOUR));
    return next;
  } };
  return all;
}
