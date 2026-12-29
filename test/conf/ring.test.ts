// follows: proof
import { expect, it, vi } from 'vitest';
import { conferenceAt } from '../../workers/bbs/src/ask';
import { Index } from '../../workers/bbs/src/index';
import { env, member, ring } from '../kit';
import { make, play, post } from './kit';

it('a ring waits for the work that the clock of the runtime has begun', async () => {
  play();
  const a = await member('Ada Lark'), { id } = await make(a, 'Charts');
  let begun = false, over = false;
  vi.spyOn(Index.prototype, 'learn').mockImplementation((async () => { begun = true; await scheduler.wait(400); over = true; return true; }) as never);
  await post(id, a, 'The chart');
  // Nobody rings here: the runtime does, as on a full computer, and the words are on their way.
  await vi.waitFor(() => { expect(begun).toBe(true); }, { timeout: 30_000, interval: 5 });
  expect(over).toBe(false);
  await ring(conferenceAt(env, id));
  expect(over).toBe(true);
  vi.restoreAllMocks();
});
