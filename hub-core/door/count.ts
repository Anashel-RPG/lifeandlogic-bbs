// follows: ceiling, door, setting
import { DurableObject, waitUntil } from 'cloudflare:workers';
import type { Who } from '#hub-core/door/list';
import { ask } from '#hub-core/door/private';
import { failed } from '#hub-core/log';
import { nameOf } from '#hub-core/object/name';
import { Closed, type Ring } from '#hub-core/vault/ring';

/** So many tries in any stretch of so many seconds. It comes from the settings. */
export interface Limit { readonly most: number; readonly seconds: number }
/** A yes gives the number of the try, to give it back. A no says when the next try may come. */
export type Count = { readonly ok: true; readonly id: number } | { readonly ok: false; readonly opens: number };
type Storage = Pick<DurableObjectStorage, 'kv'>;

const PLACE = 'tries/', MOST = 1000, DAYS = 31 * 86_400;
const between = (n: unknown, most: number): boolean => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= most;

/** A limit that is missing or badly written closes the door. */
export function sound(limit: Limit | undefined): Limit {
  if (!limit || !between(limit.most, MOST) || !between(limit.seconds, DAYS)) throw new Closed('a limit is missing or badly written');
  return limit;
}

/**
 * Counts one try, in the object that owns what is protected, before anything is looked at or paid. There is no wait inside, so tries that come together
 * are counted one after the other. The object keeps the time when each try stops counting. A try that is refused is not kept, so the list never passes the limit.
 */
export function count(storage: Storage, key: string, limit: Limit, now = Date.now()): Count {
  const { most, seconds } = sound(limit), ends = now + seconds * 1000;
  const live = (storage.kv.get<number[]>(PLACE + key) ?? []).filter((end) => end > now).sort((a, b) => a - b);
  if (live.length >= most) return { ok: false, opens: live[live.length - most]! };
  storage.kv.put(PLACE + key, [...live, ends]);
  return { ok: true, id: ends };
}

/** Gives a try back: the code was right, or nothing was spent. */
export function giveBack(storage: Storage, key: string, id: number): void {
  const live = storage.kv.get<number[]>(PLACE + key) ?? [], at = live.indexOf(id);
  if (at >= 0) storage.kv.put(PLACE + key, live.toSpliced(at, 1));
}

/** Removes the tries that are over. Says when to come back, or null when nothing is left: it is a job of the object's alarm, as it is. */
export function forget(storage: Storage, now = Date.now()): number | null {
  let last = 0;
  for (const [key, ends] of [...storage.kv.list<number[]>({ prefix: PLACE })]) {
    const live = ends.filter((end) => end > now);
    if (!live.length) storage.kv.delete(key);
    else if (live.length < ends.length) storage.kv.put(key, live);
    last = Math.max(last, ...live);
  }
  return last || null;
}

/** Counts for what has no object of its own: a network, a person at a door, a whole door. It has no table and empties itself, so nothing is left of a visitor. */
export class Tries extends DurableObject {
  /** False after each restart, so an alarm that the platform gave up on is set again by the next try. */
  #armed = false;

  /** `loud` writes one line in our log when the limit is reached, once for each window. */
  count(door: string, limit: Limit, loud: boolean): Count {
    const { storage } = this.ctx, answer = count(storage, door, limit);
    if (!this.#armed) void storage.setAlarm(answer.ok ? answer.id : answer.opens);
    this.#armed = true;
    if (!answer.ok && loud && count(storage, `said/${door}`, { most: 1, seconds: limit.seconds }).ok) failed('COUNT_REACHED', new RangeError('a limit is reached'), { kind: door, object: this.ctx.id.name?.split(':', 1)[0], count: limit.most });
    return answer;
  }

  giveBack(door: string, id: number): void { giveBack(this.ctx.storage, door, id); }

  override async alarm(): Promise<void> {
    this.#armed = false;
    const next = forget(this.ctx.storage);
    await (next === null ? this.ctx.storage.deleteAll() : this.ctx.storage.setAlarm(next));
  }
}

/** An IPv4 address as it is, and the first half of an IPv6 one, which is what one home or one office receives. */
export function networkOf(address: string | null): string {
  const raw = (address ?? '').trim().toLowerCase(), old = /^(?:[0-9a-f:]*:)?((?:\d{1,3}\.){3}\d{1,3})$/.exec(raw)?.[1];
  if (old || !raw.includes(':')) return old ?? 'unknown';
  const [head = '', tail = ''] = raw.split('::'), start = head.split(':').filter(Boolean), end = tail.split(':').filter(Boolean);
  const all = raw.includes('::') ? [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end] : start;
  return `${all.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** The print of a visitor's network. The address itself is never kept, and it never opens a door. */
export const network = async (request: Request, ring: Ring): Promise<string> =>
  (await ring.print('network', networkOf(request.headers.get('cf-connecting-ip')))).replace('.', '-');

/** The limits of one counted line. `stranger` is for one network, `all` for every stranger together, `person` for one account or one person who has a session. */
export interface DoorLimits { readonly stranger?: Limit; readonly all?: Limit; readonly person?: Limit }
export interface Counting<Env> {
  readonly tries: (env: Env) => DurableObjectNamespace<Tries> | undefined;
  readonly limits: (env: Env) => Readonly<Record<string, DoorLimits>> | undefined;
  readonly ring: (env: Env) => Ring;
  /** The lines that spend money for strangers. There, `all` closes the line for them. Everywhere else it only warns us. Never a sign-in, never a room. */
  readonly closesForAll: readonly string[];
}

/** Answers `count` of door/list.ts. A person who is known is counted by who they are, and never by their network. What cannot be counted is closed. */
export function counter<Env>(how: Counting<Env>) {
  return async (door: string, request: Request, env: Env, who: Who): Promise<boolean> => {
    const limits = how.limits(env)?.[door], tries = how.tries(env);
    if (!tries) throw new Closed('nobody counts here');
    const one = (name: string, limit: Limit, loud: boolean): Promise<Count> => ask<Count>(async () => tries.getByName(name).count(door, limit, loud), 5);
    if (who.account) return (await one(nameOf('person', who.account, ...(who.person ? [who.person] : [])), sound(limits?.person), true)).ok;

    const mine = sound(limits?.stranger), all = sound(limits?.all), here = nameOf('network', await network(request, how.ring(env)));
    const own = await one(here, mine, false);
    if (!own.ok) return false;
    const total = one(nameOf('all', door), all, true);
    if (!how.closesForAll.includes(door)) {
      waitUntil(total.catch(() => undefined)); // it only warns: nobody waits for it, and its silence closes nothing
      return true;
    }
    if ((await total).ok) return true;
    waitUntil(ask(() => tries.getByName(here).giveBack(door, own.id), 5).catch(() => undefined));
    return false;
  };
}
