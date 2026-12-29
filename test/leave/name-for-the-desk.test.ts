// follows: proof, need
// The desk covers a name in the reasons that it keeps, so the end of an account brings it there. The object keeps the name until the desk has answered, and no longer.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import { Conference, Desk, Directory, Index, Person, Room } from '../../workers/bbs/src/index';
import { member } from '../kit';
import { gone, inside, quiet, receiptOf, ringUntil } from './play';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
beforeEach(() => { holdClock(); quiet(); });
afterEach(letGo);

it('the end of an account brings the name to the operator’s desk, and nothing of it is left once the desk has answered', async () => {
  let silent = true;
  const given: unknown[] = [], none = () => ({ gone: 0, more: false });
  for (const cls of [Conference, Room, Directory, Index]) vi.spyOn(cls.prototype as unknown as { forget: typeof none }, 'forget').mockImplementation(none);
  vi.spyOn(Desk.prototype, 'forget').mockImplementation((_desk, _who, name) => { given.push(name); return silent ? { refused: 'TRY_AGAIN' } : none(); });
  vi.spyOn(Person.prototype as unknown as { letter: () => Promise<'sent'> }, 'letter').mockResolvedValue('sent');
  const a = await member('Ada Harbour'), kept = () => inside(a.num, (storage) => JSON.stringify([...storage.kv.list()]));
  const { body } = await a.ask('POST /api/leave', {}, { sure: a.name });
  await ringUntil(a.num, () => Promise.resolve(given.length > 1));
  expect([...new Set(given)]).toEqual([a.name]);
  expect(await kept()).toContain(a.name);
  silent = false;
  await ringUntil(a.num, async () => (await receiptOf(body.number))?.ended != null);
  expect(given.at(-1)).toBe(a.name);
  expect(await kept()).not.toContain(a.name);
  const first = given.length;
  await gone(a, body.number);
  expect(given.slice(first)).toEqual(['']);
});
