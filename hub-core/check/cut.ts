// follows: proof, place, simple
// What a test needs inside the runtime. Only tests import this file.
import { abortAllDurableObjects, evictDurableObject, runInDurableObject } from 'cloudflare:test';
import type { DurableObject } from 'cloudflare:workers';
import { vi } from 'vitest';

/** How a test names an object: a function that asks for it again, because a cut kills every stub that was open. */
export type Ask<O extends DurableObject> = () => DurableObjectStub<O>;

/** What the vendor received. The body is already read, because one request cannot read the body of another. */
export interface Call { method: string; url: string; headers: Record<string, string>; body: string }
export interface Hold { hold(): void; release(): void; holding(): boolean }
export interface Vendor extends Hold { readonly calls: Call[] }

const YEAR = 31_536_000_000;
const pause = () => new Promise<void>((done) => setTimeout(done, 2));

/** Each hold counts its own calls: one that was cut never says that it left. */
function holds(): Hold & { wait(signal: AbortSignal | null): Promise<void> } {
  let held: { waiting: number } | null = null;
  return {
    hold: () => { held = { waiting: 0 }; }, release: () => { held = null; }, holding: () => (held?.waiting ?? 0) > 0,
    async wait(signal) {
      const mine = held;
      if (!mine) return;
      mine.waiting++;
      try { while (held === mine) { signal?.throwIfAborted(); await pause(); } } finally { mine.waiting--; }
    },
  };
}

/** `beforeEach(holdClock)`. The runtime rings an alarm by the real clock. A year ahead, no alarm rings before the test asks for it. */
export function holdClock(): void { vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + YEAR }); }

/** `afterEach(letGo)`. The real clock and the closed outside come back. */
export function letGo(): void { vi.useRealTimers(); vi.restoreAllMocks(); }

/**
 * Stands in for the vendors of one test. While it holds, the vendor has done its work and its answer stays on the way:
 * that is the worst moment to be cut. The caller's own time limit still ends the wait.
 */
export function standIn(answer: (call: Call) => Response | Promise<Response>): Vendor {
  const calls: Call[] = [], gate = holds();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const call = { method: request.method, url: request.url, headers: Object.fromEntries(request.headers), body: await request.text() };
    calls.push(call);
    const said = await answer(call);
    await gate.wait(init?.signal ?? (input instanceof Request ? input.signal : null));
    return said;
  });
  return { calls, hold: gate.hold, release: gate.release, holding: gate.holding };
}

/**
 * The same hold for a binding: `holdAfter(env.FILES, 'put')`. The file is written, and its answer stays on the way until `release`.
 * It is the place to cut an object that writes a file, then its row.
 */
export function holdAfter<T extends object>(binding: T, method: keyof T & string): Hold {
  const real = (binding[method] as (...given: unknown[]) => unknown).bind(binding), gate = holds();
  vi.spyOn(binding as Record<string, (...given: unknown[]) => unknown>, method).mockImplementation(async (...given) => {
    const said = await real(...given);
    await gate.wait(null);
    return said;
  });
  gate.hold();
  return { hold: gate.hold, release: gate.release, holding: gate.holding };
}

/**
 * Stops every object at once, in the middle of `work`, as soon as `place` says yes. It refuses work that ended before that place.
 * It asks again and again: a promise kept by the object would wake the test inside the object, and the runtime falls.
 */
export async function cut(work: Promise<unknown>, place: () => boolean): Promise<void> {
  let ended = false;
  const end = work.then(() => { ended = true; }, () => { ended = true; });
  while (!ended && !place()) await pause();
  if (ended) throw new Error('the work ended before the place of the cut, so this test proves nothing');
  await abortAllDurableObjects();
  await end;
}

/** A gentle rest: the work in hand ends, the memory goes, the tables stay. It never shows a stop between two writes. */
export const rest = <O extends DurableObject>(object: Ask<O>): Promise<void> => evictDurableObject(object());

/**
 * Moves the clock to the alarm's time and runs it, with what the platform tells it on its try number `retry`. Returns that time.
 * It refuses an object with no alarm. After a failure or a cut, the alarm is there again, as it is in production.
 */
export async function alarmNow<O extends DurableObject>(object: Ask<O>, retry = 0): Promise<number> {
  const due = await runInDurableObject(object(), (_, { storage }) => storage.getAlarm());
  if (due === null) throw new Error('no alarm is set on this object: in production, nothing would run');
  if (due > Date.now()) vi.setSystemTime(due);
  try {
    await runInDurableObject(object(), async (it, { storage }) => {
      await storage.deleteAlarm();
      await it.alarm?.({ retryCount: retry, isRetry: retry > 0, scheduledTime: due });
    });
  } catch (e) {
    await runInDurableObject(object(), async (_, { storage }) => { if (await storage.getAlarm() === null) await storage.setAlarm(due); });
    throw e;
  }
  return due;
}

/** The same thing again, once the first is finished: a message delivered twice, a button pressed twice. */
export const twice = async <T>(act: () => Promise<T>): Promise<[T, T]> => [await act(), await act()];

/** Several callers in the same moment. */
export const together = <T>(count: number, act: (n: number) => Promise<T>): Promise<T[]> => Promise.all(Array.from({ length: count }, (_, n) => act(n)));
