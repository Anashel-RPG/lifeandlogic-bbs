// follows: proof
// Somebody leaves, and their words go out of the posts that quoted them. The copy that each author kept hears of it, and so does the one of a report.
import { afterEach, expect, it, vi } from 'vitest';
import { conferenceAt } from '../../workers/bbs/src/ask';
import { Desk, Person } from '../../workers/bbs/src/index';
import { env, member } from '../kit';
import { make, play, post, settle } from './kit';

afterEach(() => { vi.restoreAllMocks(); });
it('a post that lost a quote is told to its author and to the desk, a folded one too, and a post that quoted nobody is not', async () => {
  play();
  const [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]), { id } = await make(a, 'Radio'), at = conferenceAt(env, id);
  const author = vi.spyOn(Person.prototype, 'reworded'), desk = vi.spyOn(Desk.prototype, 'reworded');
  await post(id, b, 'Harbour', { body: 'The harbour opens at noon.' });
  await post(id, a, '', { parent: 1, body: '> The harbour opens at noon.\n\nI will come.' });
  await post(id, c, '', { parent: 2, body: '>> The harbour opens at noon.\n\nSo will I.' });
  await post(id, c, '', { parent: 1, body: 'Which harbour?' });
  expect(await at.shut(id, 3, 'fold', '')).toBe(true);
  await settle(id);
  expect([author, desk].map((one) => one.mock.calls.length)).toEqual([0, 0]);
  await at.forget(id, b.num); await settle(id);
  const now = [{ conference: id, n: 2, body: '> …\n\nI will come.' }, { conference: id, n: 3, body: '> …\n\nSo will I.' }];
  expect(author.mock.calls.sort((x, y) => x[1].n - y[1].n)).toEqual([[a.num, now[0]], [c.num, now[1]]]);
  expect(desk.mock.calls.sort((x, y) => x[1].n - y[1].n)).toEqual(now.map((one) => ['desk', one]));
});
