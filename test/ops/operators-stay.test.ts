// follows: proof, door
// One operator closes the account of no other: the address of that member leaves the list of the operators first.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { personAt } from '../../workers/bbs/src/ask';
import { Person } from '../../workers/bbs/src/index';
import { env, type Member } from '../kit';
import { caseOf, conference, inDesk, joined, judge, operator, post, reported, word } from './help';

afterEach(() => { vi.restoreAllMocks(); });
const act = async (by: Member, who: Member, what: 'suspend' | 'ban') => (await by.ask('POST /api/ops/members/:id', { id: who.num }, { act: what, why: 'Look at this' })).body;
const written = (who: Member) => inDesk((_, { storage }) => storage.sql.exec('SELECT 1 FROM stands WHERE num = ?', who.num).toArray().length);
const standing = async (who: Member) => (await personAt(env, who.num).card(who.num) as { standing: string }).standing;

describe('a member who is an operator now', { timeout: 120_000 }, () => {
  it('is neither suspended nor barred, from the list of members and from a case, until their place is taken away', async () => {
    const [a, b, c] = [await operator(), await operator('Billie'), await joined('Cleo')];
    for (const what of ['suspend', 'ban'] as const) expect(await act(a, b, what)).toMatchObject({ error: 'CHANGED', why: 'kept' });
    const it = await post(b, await conference(a), 'Rude', word()), slip = await reported(c, it), found = await caseOf(a, slip);
    for (const verdict of ['suspend', 'ban'] as const) expect((await judge(a, found.id, { verdict, why: 'Look at this' })).body).toMatchObject({ error: 'CHANGED', why: 'kept' });
    expect([(await caseOf(a, slip)).state, await written(b), await standing(b)]).toEqual(['open', 0, 'member']);
    // What they wrote is judged like anything else, and oneself has its own answer.
    expect((await judge(a, found.id, { verdict: 'remove', why: 'Rude' })).status).toBe(200);
    expect(await act(a, a, 'suspend')).toMatchObject({ error: 'CHANGED', why: 'self' });
    expect(await personAt(env, b.num).holds(b.num, null)).toBe(true);
    expect((await act(a, b, 'suspend')).standing).toBe('suspended');
  });
  it('stays too while the list of the operators is silent: the desk says that it does not know', async () => {
    const [a, b] = [await operator(), await joined('Basil')];
    vi.spyOn(Person.prototype, 'operates').mockImplementation(() => Promise.reject(new Error('no answer')));
    expect(await act(a, b, 'suspend')).toMatchObject({ error: 'TRY_AGAIN' });
    expect([await written(b), await standing(b)]).toEqual([0, 'member']);
  });
});
