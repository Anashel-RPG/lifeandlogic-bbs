// follows: proof
// What every test of the server uses: members made without a letter, and calls made as one of them. No deploy holds this file.
import { createExecutionContext, env as raw, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { alarmNow } from '#hub-core/check/cut';
import { BaseObject } from '#hub-core/object/base';
import { CopiedObject } from '#hub-core/object/copy';
import type { Sessions } from '#hub-core/session/person';
import { newPerson } from '#hub-core/vault/person';
import { personAt } from '../workers/bbs/src/ask';
import { session } from '../workers/bbs/src/gates';
import worker from '../workers/bbs/src/index';
import type { DoorName, Doors, In, Out } from '../workers/bbs/src/shapes/doors';
import type { Facts } from '../workers/bbs/src/sign/person';

export type Env = Cloudflare.Env;
export const env: Env = raw, HOST = 'https://bbs.example.com', HOUR = 3_600_000, DAY = 24 * HOUR;
export const call = (request: Request, e: Env = env, ctx: ExecutionContext = createExecutionContext()) => worker.fetch(request as Request<unknown, IncomingRequestCfProperties>, e, ctx);

export interface Heard<T> { readonly status: number; readonly body: T; readonly headers: Headers }
export interface Member {
  readonly num: string; readonly name: string; readonly cookie: string;
  /** `await a.ask('GET /api/mail/:id', { id })`. The answer is JSON: `body` is of the shape, or `{ error, why }` when the status is not 200. */
  ask<K extends DoorName>(door: K, params?: Readonly<Record<string, string>>, input?: In<K>): Promise<Heard<Out<K> & { error?: string; why?: string }>>;
  fetch(path: string, init?: RequestInit): Promise<Response>;
}

/** Somebody with these headers. A read takes its input in the query, a write in the body. */
export function caller(headers: Readonly<Record<string, string>>, num = '', name = ''): Member {
  const go = (path: string, init: RequestInit = {}) => call(new Request(HOST + path, { ...init, headers: { origin: HOST, ...headers, ...(init.headers as Record<string, string>) } }));
  return {
    num, name, cookie: headers.cookie ?? '', fetch: go,
    async ask(door, params = {}, input) {
      const [method = 'GET', path = ''] = (door as string).split(' '), at = path.replace(/:(\w+)/g, (_, key: string) => encodeURIComponent(params[key] ?? 'x'));
      const query = method === 'GET' && input ? `?${new URLSearchParams(Object.entries(input as object).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]))}` : '';
      const answer = await go(at + query, { method, ...(method === 'GET' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(input ?? {}) }) });
      const text = await answer.text();
      return { status: answer.status, headers: answer.headers, body: (text ? JSON.parse(text) : null) as never };
    },
  };
}
export const visitor = caller({});

/** A member who has chosen a name, with one open session. `more` changes the facts, such as `{ standing: 'suspended' }`. */
export async function member(name: string, more: Partial<Facts> = {}): Promise<Member> {
  const num = newPerson(), { token, id } = await session.mint(env, num);
  await runInDurableObject(personAt(env, num), (object, state) => {
    state.storage.kv.put('facts', { name, standing: 'member', lang: 'en', zone: 'America/Toronto', joined: Date.now(), ...more } satisfies Facts);
    (object as unknown as { sessions: Sessions }).sessions.open(id, 'A computer');
  });
  return caller({ cookie: `__Host-session=${token}` }, num, name);
}
/** The rings that an object has not finished yet, whoever rang: a test, or the clock of the runtime. */
const rings = new WeakMap<object, Set<Promise<void>>>();
for (const { prototype } of [BaseObject, CopiedObject]) {
  const { alarm } = prototype;
  prototype.alarm = function (this: BaseObject, info?: AlarmInvocationInfo): Promise<void> {
    const one = alarm.call(this as never, info), all = rings.get(this) ?? new Set(), over = () => void all.delete(one);
    rings.set(this, all.add(one));
    one.then(over, over);
    return one;
  };
}
/** Rings the alarm of an object until nothing more is due now. What one object owes to another then arrives. When the clock of the runtime rang first, no alarm is left to ring, and this waits for the work that it began. */
export async function ring(...objects: readonly DurableObjectStub<never>[] | readonly DurableObjectStub[]): Promise<void> {
  for (let i = 0; i < 6; i++) for (const object of objects) {
    await runDurableObjectAlarm(object as DurableObjectStub).catch(() => false);
    await runInDurableObject(object as DurableObjectStub, (it) => Promise.allSettled(rings.get(it) ?? [])).catch(() => []);
  }
}
/** Rings the clock of an object at once. On a full computer the clock of the runtime may ring first: the work is then over, or it is a moment later. */
export async function ringNow<O extends Parameters<typeof alarmNow>[0]>(object: O): Promise<void> {
  try { await alarmNow(object); } catch (e) {
    if (!/no alarm is set/.test(String(e))) throw e;
    await scheduler.wait(50);
  }
}
/** The letters that the mail service received, the oldest first. */
export const letters = async (): Promise<{ to: string[]; subject: string; html?: string; text?: string }[]> => (await (env as Env & { LETTERS: Fetcher }).LETTERS.fetch('https://mail.invalid/')).json();
export type { Doors };
