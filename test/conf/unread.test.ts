// follows: proof
// What the count of the unread rests on. A list names the numbers that nobody can open any more, and the page marks them as read. A message that a reader will open later is never one of them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isRead, NONE } from '../../workers/bbs/app/kit/marks';
import { conferenceAt } from '../../workers/bbs/src/ask';
import type { Posts } from '../../workers/bbs/src/shapes/conf';
import { DAY, env, member, type Member } from '../kit';
import { inConf, make, play, post, settle } from './kit';

let a: Member, b: Member, c: Member, id: string;
beforeEach(async () => {
  play();
  [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]);
  ({ id } = await make(a, 'Radio', { supervised: true }));
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const list = async (who: Member, ask: object = {}): Promise<Posts> => {
  const { status, body } = await who.ask('GET /api/conferences/:id/posts', { id }, ask as never);
  expect(status).toBe(200);
  return body;
};
const decide = async (n: number, yes: boolean): Promise<void> => {
  expect((await a.ask('POST /api/conferences/:id/decide', { id }, { n, yes, ...(!yes && { why: 'Off the subject' }) })).status).toBe(200);
};
const remove = async (who: Member, n: number): Promise<void> => {
  expect((await who.ask('POST /api/conferences/:id/remove', { id }, { n, why: 'Off the subject' })).status).toBe(200);
};
/** What the page does for somebody who opens the conference, and then these messages: it marks them as read, with every number that the list gives as gone. */
const opens = async (who: Member, ...messages: number[]): Promise<void> => {
  expect((await who.ask('POST /api/desk/marks', {}, { conference: id, read: [...messages, ...(await list(who)).gone!] })).status).toBe(200);
};
/** The messages that this person can open and has not read, as the page counts them. */
const fresh = async (who: Member): Promise<number[]> => {
  const mark = (await who.ask('GET /api/desk')).body.marks.find((m) => m.conference === id) ?? NONE(id);
  return (await list(who)).rows.filter((r) => r.state === 'live' && !isRead(mark, r.n)).map((r) => r.n);
};

describe('the numbers that a list gives as gone', () => {
  it('never hold a message that waits, which is new once it is approved, also for a reader who opened the conference before', async () => {
    await post(id, a, 'Rules');
    expect(await post(id, b, 'Aerials')).toEqual({ n: 2, state: 'pending' });
    for (const who of [a, b, c]) expect((await list(who)).gone, who.name).toEqual([]);
    expect(await fresh(c)).toEqual([1]);
    await opens(c, 1);
    expect(await fresh(c)).toEqual([]);
    await decide(2, true);
    expect(await fresh(c)).toEqual([2]);
    await opens(c, 2);
    expect(await fresh(c)).toEqual([]);
  });
  it('never hold a message that is folded, which is new once the operator opens it again, also for a reader who came meanwhile', async () => {
    const at = conferenceAt(env, id);
    await post(id, a, 'Rules');
    const { n } = await post(id, b, 'Aerials');
    await decide(n, true);
    expect(await at.shut(id, n, 'fold', 'a report')).toBe(true);
    for (const who of [a, b, c]) expect((await list(who)).gone, who.name).toEqual([]);
    await opens(c, 1);
    expect(await fresh(c)).toEqual([]);
    expect(await at.shut(id, n, 'open', '')).toBe(true);
    expect(await fresh(c)).toEqual([n]);
  });
  it('hold each one that was refused, removed or sealed, for every reader, and still do when its row has left', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const at = conferenceAt(env, id), live = async (title: string) => { const { n } = await post(id, b, title); await decide(n, true); return n; };
    await post(id, a, 'Rules');
    const waits = (await post(id, b, 'It waits')).n, refused = (await post(id, b, 'Refused')).n;
    await decide(refused, false);
    const own = await live('Removed by its author'), other = await live('Removed by a moderator'), operators = await live('Removed by the operator'), sealed = await live('Sealed');
    await remove(b, own); await remove(a, other);
    expect(await at.shut(id, operators, 'remove', 'Against the rules')).toBe(true);
    expect(await at.shut(id, sealed, 'seal', 'the law')).toBe(true);
    // One that has an answer keeps its place in the list. Its text is gone all the same.
    const answered = await live('Answered'), { n: answer } = await post(id, a, '', { parent: answered });
    await remove(b, answered);
    const gone = [refused, own, other, operators, sealed, answered];
    const rows = () => inConf(id, (_, { storage }) => storage.sql.exec<{ n: number }>('SELECT n FROM posts ORDER BY n').toArray().map((r) => r.n));
    expect(await rows()).toEqual([1, waits, ...gone, answer]);
    for (const who of [a, b, c]) expect((await list(who)).gone, who.name).toEqual(gone);
    vi.setSystemTime(Date.now() + 31 * DAY); await settle(id); await settle(id);
    expect(await rows()).toEqual([1, waits, answered, answer]);
    for (const who of [a, b, c]) expect((await list(who)).gone, who.name).toEqual(gone);
  });
  it('come with the newest page by number and with no other, and go back over five hundred numbers', async () => {
    for (const title of ['Rules', 'Valves', 'Masts']) await post(id, a, title);
    await remove(a, 2);
    expect((await list(c)).gone).toEqual([2]);
    for (const ask of [{ before: 3 }, { after: 0 }, { thread: 1 }, { sort: 'at' }, { sort: 'at', down: true }]) expect(await list(c, ask), JSON.stringify(ask)).not.toHaveProperty('gone');
    // An older copy came back, and the numbers that were given since are not given twice.
    await inConf(id, (conference) => { (conference as unknown as { opening(after: object): void }).opening({ sent: [], erased: [], highest: 1200 }); });
    expect((await post(id, a, 'Next')).n).toBe(1201);
    expect((await list(c)).gone).toEqual(Array.from({ length: 499 }, (_, i) => 702 + i));
  });
});
