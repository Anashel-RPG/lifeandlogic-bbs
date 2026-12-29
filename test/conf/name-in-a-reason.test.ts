// follows: proof, owner
// The reason of a moderator stays in the log, so the name of the author leaves it before it goes there. The author reads the reason as it was typed.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { conferenceAt } from '../../workers/bbs/src/ask';
import { env, member } from '../kit';
import { log, make, play, post, settle, told } from './kit';

beforeEach(() => { play(); });
afterEach(() => { vi.restoreAllMocks(); });

it('the log gets the number of the author in place of their name, and the author gets the whole reason', async () => {
  const [a, b] = await Promise.all([member('Ada Lark'), member('Bo Finch')]), { id } = await make(a, 'Radio'), why = 'BO FINCH insulted two members';
  const { n } = await post(id, b, 'Rude');
  expect(await conferenceAt(env, id).remove(id, { id: a.num, name: a.name }, n, why)).toBe(true);
  await settle(id);
  expect(log.filter((line) => line.act === 'post removed').map((line) => line.why)).toEqual([`${b.num} insulted two members`]);
  expect(told.filter((one) => one.to === b.num).map((one) => one.why)).toContain(why);
});
