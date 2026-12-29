// follows: proof, view
// What a member with many letters asks for is found without reading them all, and stands at its place.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { personAt } from '../../workers/bbs/src/ask';
import type { Incoming } from '../../workers/bbs/src/inside';
import type { Hit } from '../../workers/bbs/src/shapes/search';
import type { Person } from '../../workers/bbs/src/index';
import { env, member, type Member } from '../kit';
import { draft, inside, newId, playRooms, to } from '../mail/kit';
import { measured, rows } from './kit';

let a: Member, b: Member;
beforeEach(async () => { playRooms(); [a, b] = await Promise.all([member('Ada Lark'), member('Bo Finch')]); });
afterEach(() => vi.restoreAllMocks());
const letter = (subject: string, at: number): Incoming =>
  ({ id: `l-${crypto.randomUUID()}`, from: { id: a.num, name: a.name }, to: [to(b)], cc: [], subject, body: 'The lighthouse is on.', files: [], parent: null, priority: 'normal', at });

describe('the search among many letters', () => {
  it('a letter that waited stands at its hour, whether it came late or left late', async () => {
    const minute = (n: number) => 1e12 + n * 60_000;
    // The first one was written before all the others and left after them. The last one came today, and its author sent it long before.
    const all = [letter('left last', minute(99)), ...Array.from({ length: 30 }, (_, i) => letter(`minute ${i}`, minute(i))), letter('came last', minute(27) + 1)];
    await inside(b, (object, { storage }) => storage.transactionSync(() => { for (const one of all) object.receive!(b.num, one); }));
    const found = await personAt(env, b.num).search(b.num, 'lighthouse', 5) as readonly Hit[];
    expect(found.map((h) => h.subject)).toEqual(['left last', 'minute 29', 'minute 28', 'came last', 'minute 27']);
  });
});

describe('a draft of a member with many letters', () => {
  it('is saved without reading the names of the other letters', async () => {
    const id = newId(), one = draft(id, { to: [to(b)] });
    const [first, again] = await measured('Person', personAt(env, a.num) as unknown as DurableObjectStub<Person>, async ({ ask, state }) => {
      state.storage.transactionSync(() => rows(state.storage.sql, 'INTO named (who, letter)', Array.from({ length: 3_000 }, (_, i) => [`p_${i % 50}`, `l-${i}`])));
      await ask('a draft is saved', (person) => person.saveDraft(a.num, one));
      await ask('a draft is saved again', (person) => person.saveDraft(a.num, { ...one, rev: 1, subject: 'Tides, again' }));
    });
    expect([first!.read < 1_000, again!.read < 1_000], JSON.stringify(again!.most)).toEqual([true, true]);
  });
});
