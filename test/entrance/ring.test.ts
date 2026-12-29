// follows: proof, home
// The only alarm of an object, when it rings in the very millisecond it was asked for, and the seat of a line, which travels in a header.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BaseObject, type Job } from '#hub-core/object/base';
import { openLine } from '#hub-core/object/lines';
import { nameOf } from '#hub-core/object/name';
import { env, HOUR } from '../kit';

/** Two jobs, and the first one asks for the second one at once, as a letter asks for its sending. */
class Bell extends BaseObject<Cloudflare.Env> {
  readonly rung: string[] = [];
  askFirst(at: number): void { this.wakeFor('first', at); }
  protected override jobs(): Readonly<Record<string, Job>> {
    const job = (name: string, then?: string): Job => ({ seconds: 5, run: () => { this.rung.push(name); if (then) this.wakeFor(then); return null; } });
    return { first: job('first', 'second'), second: job('second') };
  }
}
const ring = (scheduledTime: number): AlarmInvocationInfo => ({ scheduledTime, isRetry: false, retryCount: 0 });

describe('the alarm of an object', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('that rings in its own millisecond keeps what its job asks for now', async () => {
    await runInDurableObject(env.TRIES.getByName(nameOf('person', 'bell-one')), async (_, state) => {
      const at = Date.now() + HOUR, bell = new Bell(state, env as Cloudflare.Env);
      bell.askFirst(at);
      vi.setSystemTime(at);
      await bell.alarm(ring(at));
      // The platform would throw away an alarm at the time of the one that has just rung, so the next one has a time of its own.
      expect([bell.rung, await state.storage.getAlarm()]).toEqual([['first'], at + 1]);
      vi.setSystemTime(at + 1);
      await bell.alarm(ring(at + 1));
      expect([bell.rung, await state.storage.getAlarm()]).toEqual([['first', 'second'], null]);
    });
  });
  it('that the platform has lost is asked for again when the object wakes', async () => {
    await runInDurableObject(env.TRIES.getByName(nameOf('person', 'bell-two')), async (_, state) => {
      const at = Date.now() + HOUR, set = vi.spyOn(state.storage, 'setAlarm').mockResolvedValue(undefined);
      vi.spyOn(state.storage, 'getAlarm').mockResolvedValue(at);
      state.storage.kv.put('due', { second: { at, retry: null, tries: 0, since: 0 } });
      vi.setSystemTime(at + 1000);
      new Bell(state, env as Cloudflare.Env);
      await scheduler.wait(20);
      expect(set).not.toHaveBeenCalled(); // one second late is no loss
      vi.setSystemTime(at + 60_000);
      new Bell(state, env as Cloudflare.Env);
      await scheduler.wait(20);
      expect(set).toHaveBeenCalledWith(at + 1); // the platform hears nothing when the time is the one that it keeps
      state.storage.kv.delete('due');
    });
  });
});

describe('the seat of a line', () => {
  it('travels in plain letters, whatever the name of the member', async () => {
    const seen: string[] = [], object = { fetch: async (_: string, init: RequestInit) => { seen.push(new Headers(init.headers).get('x-seat')!); return new Response(null); } };
    const seat = { account: 'r-one', person: 'p_one', rights: [], until: 1, name: 'Zoé 김 😀' };
    await openLine(object, new Request('https://bbs.example.com/line', { headers: { upgrade: 'websocket' } }), seat);
    expect(seen[0]).toMatch(/^[\x20-\x7e]+$/);
    expect(JSON.parse(seen[0]!)).toEqual(seat);
  });
});
