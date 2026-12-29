// follows: proof, door
// A person with three devices ends one session, then all the others.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import { arrive, browser, linkFor, MINUTE, neighbours, type Browser } from './help';

vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => { holdClock(); neighbours(); for (const how of ['log', 'error', 'warn'] as const) vi.spyOn(console, how).mockImplementation(() => undefined); });
afterEach(letGo);
interface Row { readonly id: string; readonly device: string; readonly here: boolean }
const rows = async (who: Browser): Promise<Row[]> => (await (await who.go('/api/sessions')).json<{ rows: Row[] }>()).rows;
const lives = (all: readonly Browser[]): Promise<boolean[]> => Promise.all(all.map(async (who) => (await who.go('/api/sessions')).status === 200));

it('ends one session and leaves the others, then ends all the others and leaves this one', async () => {
  const { who: computer, address } = await arrive('Ida Plover'), phone = browser(undefined, 'Mozilla/5.0 (Linux; Mobile)'), other = browser(), all = [computer, phone, other];
  for (const who of [phone, other]) { vi.setSystemTime(Date.now() + 2 * MINUTE); await who.click(await linkFor(who, address)); }
  expect([(await rows(computer)).length, await lives(all)]).toEqual([3, [true, true, true]]);
  const far = (await rows(computer)).find((one) => one.device === 'A phone')!;
  await computer.go('/api/sessions/end', { id: far.id });
  expect([(await rows(computer)).length, await lives(all)]).toEqual([2, [true, false, true]]);
  await computer.go('/api/sessions/end', { id: 'others' });
  expect([(await rows(computer)).map((one) => one.here), await lives(all)]).toEqual([[true], [true, false, false]]);
});
