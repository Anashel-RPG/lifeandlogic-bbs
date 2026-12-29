// follows: proof, edge
// Many people who read the same conference in the same instant make a few questions to it, and each of them gets the answer.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { refuse } from '#hub-core/door/refusal';
import { Conference } from '../../workers/bbs/src/index';
import { make, newPost, play, send, settle } from '../conf/kit';
import { member, type Member } from '../kit';

beforeEach(play);
afterEach(() => vi.restoreAllMocks());
const READERS = 30;
/** A conference with one post, and three members who read it from many windows. */
async function harbour() {
  const people = await Promise.all(['Ada Lark', 'Bo Finch', 'Cy Wren'].map((name) => member(name))), { id } = await make(people[0]!, 'The harbour');
  await send(id, newPost(people[0]!, 'Tides'));
  await settle(id);
  return { id, people };
}
const reader = async (who: Member, id: string) => { const { status, body } = await who.ask('GET /api/conferences/:id', { id }); return [status, body.last]; };
const readers = ({ id, people }: { readonly id: string; readonly people: readonly Member[] }) => Promise.all(Array.from({ length: READERS }, (_, i) => reader(people[i % people.length]!, id)));

it('thirty readers of a conference make a few questions to it, and no more', async () => {
  const at = await harbour(), asked = vi.spyOn(Conference.prototype, 'face');
  expect(await readers(at)).toEqual(Array.from({ length: READERS }, () => [200, 1]));
  expect(asked.mock.calls.length).toBeLessThan(6);
});
it('when the conference refuses one of them, the next one asks', async () => {
  const at = await harbour(), real = Conference.prototype.face, asked = vi.spyOn(Conference.prototype, 'face');
  asked.mockImplementationOnce(() => refuse('TRY_AGAIN')).mockImplementation(function face(this: Conference, ...given) { return real.apply(this, given); });
  const all = await readers(at);
  expect(all.filter(([status]) => status !== 200).length).toBeLessThanOrEqual(1);
  expect(all.filter(([status, last]) => status === 200 && last === 1).length).toBeGreaterThanOrEqual(READERS - 1);
});
