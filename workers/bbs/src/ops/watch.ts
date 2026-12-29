// follows: quiet, owner
import type { Refusal } from '#hub-core/door/refusal';
import { within } from '#hub-core/limit';
import { failed } from '#hub-core/log';
import { ALERTS, mail, openNow, raise, settle, type Report, type Settled } from '#hub-core/log/alerts';
import { BaseObject, type Job } from '#hub-core/object/base';
import { newestCopy } from '#hub-core/object/copy';
import { forgetOnce, ONCE } from '#hub-core/object/once';
import type { Step } from '#hub-core/steps';
import { inHtml } from '#hub-core/door/input';
import { BOARD } from '../ask';
import type { At } from '../shapes/base';
import { callOperators } from './call';
import { census } from './census';
import { SIGNS } from './signs';

const PROJECT = 'bbs', MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** A copy is made again every fourteen days even when nothing changes. */
const OLD = 15 * DAY;
/** The objects that the whole board stands on. Each member's own copy is watched by its own object. */
const COPIED = [['Board', BOARD], ['Directory', 'directory'], ['Desk', 'desk']] as const;

/** The signs of life of the board, and the alerts. One letter to the operators for each kind of trouble, then it is quiet until something new. */
export class Watch extends BaseObject {
  static override readonly STEPS: readonly Step[] = [ONCE, ALERTS];
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    if (!ctx.storage.kv.get('began')) { ctx.storage.kv.put('began', Date.now()); this.wakeFor('look', Date.now() + HOUR); }
  }
  protected override jobs(): Readonly<Record<string, Job>> {
    return {
      mail: mail(this.ctx.storage, ({ key, title, text }) => callOperators(this.env, {
        subject: `${this.env.BOARD}: ${title}`, text,
        html: `<!doctype html><html lang="en"><body><pre style="font:16px/1.5 sans-serif;white-space:pre-wrap">${inHtml(text)}</pre></body></html>`, key: `watch/${key}`,
      })),
      look: { seconds: 60, run: (signal) => this.#look(signal) },
    };
  }

  report(watch: string, alert: Report): true | Refusal {
    const no = this.bindTo(watch); if (no) return no;
    const when = raise(this.ctx.storage, PROJECT, alert);
    if (when) this.wakeFor('mail', when);
    return true;
  }
  /** The Worker answered that something failed. They are counted here, and written once a minute at most, so that a bad hour is not one write for each request. */
  fell(watch: string, now = Date.now()): true | Refusal {
    const no = this.bindTo(watch); if (no) return no;
    this.#fell.count++;
    if (now - this.#fell.said < MINUTE) return true;
    const { count } = this.#fell;
    this.#fell = { count: 0, said: now };
    return this.report(watch, { ...SIGNS.BOARD_FAILS, code: 'BOARD_FAILS', subject: 'worker', count, at: now, act: crypto.randomUUID() });
  }
  #fell = { count: 0, said: 0 };
  settled(watch: string, end: Settled): true | Refusal {
    const no = this.bindTo(watch); if (no) return no;
    const when = settle(this.ctx.storage.sql, PROJECT, end);
    if (when) this.wakeFor('mail', when);
    return true;
  }
  /** What is open now, for the first window of the console. When the letters do not leave, it is the first line. */
  now(watch: string): { at: At; what: string }[] | Refusal {
    const no = this.bindTo(watch); if (no) return no;
    const { sql } = this.ctx.storage, { alerts, mail: { since, why } } = openNow(sql, 50);
    const says = new Map(sql.exec<{ code: string; says: string }>('SELECT code, MAX(says) AS says FROM alerts GROUP BY code').toArray().map((r) => [r.code, r.says]));
    const rows = alerts.filter((a) => a.settled === null).map((a) => ({ at: a.since, what: `${says.get(a.code) ?? a.code} (${a.subject}, ${a.count === 1 ? 'once' : `${a.count} times`})` }));
    return why && since ? [{ at: since, what: `A letter to the operators has not left: ${why}.` }, ...rows] : rows;
  }

  /** Each hour: the newest copy of what everybody shares. An object that never had one is named once the watch is three days old. */
  async #look(signal: AbortSignal): Promise<number> {
    const { storage } = this.ctx, now = Date.now(), began = storage.kv.get<number>('began') ?? now;
    for (const [kind, name] of COPIED) {
      const path = await newestCopy(this.env.COPIES, kind, name), at = path ? Date.parse(path.slice(path.lastIndexOf('/') + 1)) : null;
      // The desk is copied from its first line on, and a board with no operator at work has none.
      const bad = at === null ? kind !== 'Desk' && now - began > 3 * DAY : !(at > now - OLD);
      const when = bad ? raise(storage, PROJECT, { ...SIGNS.COPY_MISSING, code: 'COPY_MISSING', subject: `copy.${kind}`, at: now, act: `copy-${kind}-${new Date(now).toISOString().slice(0, 10)}` })
        : settle(storage.sql, PROJECT, { code: 'COPY_MISSING', subject: `copy.${kind}`, at: now });
      if (when) this.wakeFor('mail', when);
    }
    storage.sql.exec('DELETE FROM letters WHERE sent < ?', now - 30 * DAY);
    forgetOnce(storage.sql, now - 30 * DAY);
    return (await this.#count(now, signal)) ?? now + HOUR;
  }
  /** The census of the night comes last. It has its own time, and its fault is its own: the look has done its work, and comes back for the rest. */
  async #count(began: number, signal: AbortSignal): Promise<number | null> {
    try { return await within(Math.max(1, 45 - (Date.now() - began) / 1000), (stop) => census(this.env, this.ctx.storage, stop, began + 40_000), signal); } catch (e) {
      failed('JOB_FAILED', e, { job: 'census' });
      return Date.now() + 10 * MINUTE;
    }
  }
}
