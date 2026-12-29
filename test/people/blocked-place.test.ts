// follows: proof, owner
// Somebody that I blocked writes no name on my Desktop, by a conference that was open when they gave me a place in it either.
import { expect, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { conferenceAt, personAt } from '../../workers/bbs/src/ask';
import type { ConferenceChange } from '../../workers/bbs/src/shapes/conf';
import { env, ring, type Member } from '../kit';
import { conference, joined } from '../ops/help';

vi.setConfig({ testTimeout: 60_000 }); // on a computer that is busy
const placesOf = async (who: Member): Promise<readonly string[]> => {
  const places = await personAt(env, who.num).places(who.num);
  return isRefusal(places) ? [places.refused] : places.map((one) => one.name);
};
const arrives = async (id: string, ...who: Member[]): Promise<void> => { await ring(conferenceAt(env, id)); await ring(...who.map((one) => personAt(env, one.num))); };

it('a conference that becomes private takes the place that a blocked person gave there, and keeps the others', async () => {
  const [a, b, c] = [await joined('Ann'), await joined('Bob'), await joined('Cat')];
  const change = async (id: string, what: ConferenceChange): Promise<void> => { expect((await a.ask('PUT /api/conferences/:id', { id }, what)).status).toBe(200); await arrives(id, b, c); };
  const give = async (by: Member, id: string, to: Member, role: 'reader' | 'controller'): Promise<void> => {
    expect((await by.ask('PUT /api/conferences/:id/rights', { id }, { person: to.num, role })).status).toBe(200);
    await arrives(id, to);
  };
  expect((await b.ask('POST /api/people/:id/block', { id: a.num })).status).toBe(200);
  const garden = await conference(a), of = await conference(a);
  for (const id of [garden, of]) await give(a, id, c, 'controller');
  await give(a, garden, b, 'reader');
  expect(await placesOf(b)).toHaveLength(1);
  await change(garden, { hidden: true, name: 'I know you read this' });
  expect(await placesOf(b)).toEqual([]);
  expect(await placesOf(c)).toContain('I know you read this');
  // The place that Cat gives in a private conference is a place, whoever else runs it.
  await change(of, { hidden: true, name: 'Of Cat too' });
  await give(c, of, b, 'reader');
  expect(await placesOf(b)).toEqual(['Of Cat too']);
});
