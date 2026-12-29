// follows: proof, owner, need
// What the desk says and does when something was decided before: a call that waits, a bar, an item that was sealed with another case, an item that is removed.
import { describe, expect, it, vi } from 'vitest';
import { deskAt, personAt } from '../../workers/bbs/src/ask';
import { env, letters } from '../kit';
import { caseOf, conference, inDesk, joined, judge, logOf, operator, post, reported, settle, whole, word } from './help';

describe('an item or a member that the desk knows already', { timeout: 120_000 }, () => {
  it('the call about a child leaves at once when the call of a first report about the same item waits for the next hour', async () => {
    const [a, b, c, d] = [await operator(), await joined('Basil'), await joined('Cleo'), await joined('Dana')], it = await post(d, await conference(a), 'Rude', word());
    await settle();
    await inDesk((_, { storage }) => { storage.kv.put('calls', Array.from({ length: 5 }, () => Date.now() - 1000)); });
    const slip = await reported(b, it), found = await caseOf(a, slip), about = async () => (await letters()).filter((one) => one.subject.includes(slip.number)).length;
    await settle();
    const [waits] = await inDesk((_, { storage }) => storage.sql.exec<{ next: number }>("SELECT next FROM owed WHERE kind = 'ops:call' AND target = ?", found.id).toArray());
    expect([await about(), waits!.next > Date.now() + 3_000_000]).toEqual([0, true]);
    await reported(c, it, 'child');
    await vi.waitFor(async () => { await settle(); expect(await about()).toBe(1); }, { timeout: 10_000 });
    await inDesk((_, { storage }) => { storage.kv.delete('calls'); });
  });
  it('a suspension never takes the place of a bar, from the list of members and from a case', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], act = async (what: 'suspend' | 'ban') =>
      (await a.ask('POST /api/ops/members/:id', { id: b.num }, { act: what, why: `Decided: ${what}`, ...(what === 'suspend' && { days: 7 }) })).body;
    const slip = await reported(c, await post(b, await conference(a), 'Rude', word())), found = await caseOf(a, slip);
    expect((await act('ban')).standing).toBe('barred');
    expect(await act('suspend')).toMatchObject({ error: 'CHANGED', why: 'barred' });
    expect((await judge(a, found.id, { verdict: 'suspend', why: 'Seven days', days: 7 })).body).toMatchObject({ error: 'CHANGED', why: 'barred' });
    const stands = await inDesk((_, { storage }) => storage.sql.exec<{ act: string }>('SELECT act FROM stands WHERE num = ?', b.num).one().act);
    expect([(await caseOf(a, slip)).state, stands]).toEqual(['open', 'ban']);
    expect((await judge(a, found.id, { verdict: 'nothing', why: 'Dealt with' })).status).toBe(200);
  });
  it('who reported an item that was sealed with another case reads that it is closed, and never that it was left in place', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], [one, two] = [await conference(a), await conference(a)], text = word();
    const first = await post(b, one, text, text), second = await post(b, two, text, text), slip = await reported(c, second, 'spam'), found = await caseOf(a, slip);
    await reported(c, first, 'child');
    await settle(b, c);
    expect((await judge(a, found.id, { verdict: 'nothing', why: 'Closed with the other one' })).status).toBe(200);
    await settle(c);
    const said = (await c.ask('GET /api/reports')).body.rows.find((row) => row.number === slip.number)!.answer, kept = await whole(personAt(env, c.num));
    expect([said, kept.includes('left it in place')]).toEqual(['This item is closed for everybody. Thank you for telling us.', false]);
  });
  it('a line about a shared date says that it is a date, a line about a post says which one, and a word like a number stays a word', async () => {
    const a = await operator(), at = Date.now() - 700_000, gone = `c-${'0'.repeat(20)}`;
    for (const [i, on] of [`meet.${gone}`, `12.${gone}`, 'a c-note'].entries()) await deskAt(env).note('desk', { who: a.num, act: 'date removed', on, why: `Line ${at}`, at: at + i });
    expect((await logOf(a)).filter((line) => line.why === `Line ${at}`).map((line) => line.on)).toEqual(['a c-note', 'post 12 in a closed conference', 'a date in a closed conference']);
  });
  it('the case of an item that the operator removed says so, until the item is open again', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], slip = await reported(c, await post(b, await conference(a), 'Rude', word())), { id } = await caseOf(a, slip);
    expect((await judge(a, id, { verdict: 'remove', why: 'Rude' })).body).toMatchObject({ removed: true });
    const back = (await judge(a, id, { verdict: 'restore', why: 'Read again' })).body;
    expect([back.removed, back.folded]).toEqual([undefined, undefined]);
    expect(await deskAt(env).forget('desk', c.num, c.name)).toMatchObject({ more: false });
  });
});
