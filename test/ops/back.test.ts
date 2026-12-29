// follows: proof
// An older copy of a room, a mail box or a conference comes back, by the whole way of a copy. What the operator closed or opened since is so again.
// Nothing opens while the desk is silent.
import { runInDurableObject } from 'cloudflare:test';
import { expect, it, vi } from 'vitest';
import type { Refusal } from '#hub-core/door/refusal';
import { wayBack, type CopyState } from '#hub-core/object/copy';
import { conferenceAt, deskAt, personAt, roomAt } from '../../workers/bbs/src/ask';
import { Desk, Person } from '../../workers/bbs/src/index';
import { plant, talk } from '../chat/kit';
import { env, ring } from '../kit';
import { caseOf, conference, joined, judge, letter, operator, post, reported, settle, whole, word } from './help';

vi.setConfig({ testTimeout: 120_000 });
type Copied = ReturnType<Parameters<typeof wayBack>[0]> & DurableObjectStub & { copyNow(): Promise<unknown>; reopen(after: object): Promise<unknown> };

/** The copy at `path` takes the place of what is here. While the desk is silent the object stays closed, and then it opens. */
async function back(at: () => Copied, name: string, path: string, ask: 'closedIn' | 'closedLetters'): Promise<void> {
  let now = await wayBack(at, (o) => o.loadCopy(path, `REPLACE ${name} BY ${path}`) as Promise<Refusal>);
  for (let i = 0; i < 40 && 'state' in now && now.state !== 'loaded'; i++) { await ring(at()); now = await at().copyState(); }
  expect(now).toMatchObject({ state: 'loaded' });
  const sent = (now as CopyState).owed.map(({ kind, target }) => ({ kind, target })), after = { sent, erased: [], highest: 9 };
  const silent = vi.spyOn(Desk.prototype, ask).mockImplementation(() => { throw new Error('silent'); });
  const opens = async (): Promise<unknown> => await at().reopen(after);
  await expect(opens()).rejects.toThrow('TRY_AGAIN');
  expect(await at().copyState()).toMatchObject({ state: 'loaded' });
  silent.mockRestore();
  expect(await opens()).toBeNull();
}

it('a line that was sealed and one that was removed stay closed in a room, and the others are there', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], room = await plant(), [bad, rude, good] = [word(), word(), word()];
  const says = async (text: string) => ({ kind: 'line' as const, room, n: (await talk(b, room, text)).body.n });
  const [one, two] = [await says(bad), await says(rude)]; await says(good);
  const at = () => roomAt(env, room) as unknown as Copied, path = await at().copyNow() as string;
  await reported(c, one, 'child');
  await judge(a, (await caseOf(a, await reported(c, two))).id, { verdict: 'remove', why: 'Rude words' });
  await ring(deskAt(env));
  await back(at, `Room ${room}`, path, 'closedIn');
  const seen = JSON.stringify((await c.ask('GET /api/rooms/:id', { id: room })).body.lines);
  expect([bad, rude, good].map((text) => seen.includes(text))).toEqual([false, false, true]);
});

it('a letter that was sealed is empty and one that was removed is closed in a mail box, and the others are there', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], [bad, rude, good] = [word(), word(), word()];
  const [one, two] = [await letter(b, c, 'One', bad), await letter(b, c, 'Two', rude)]; await letter(b, c, 'Three', good);
  const at = () => personAt(env, c.num) as unknown as Copied, path = await at().copyNow() as string;
  await judge(a, (await caseOf(a, await reported(c, one, 'child'))).id, { verdict: 'seal', why: 'Police told', noticed: Date.now() });
  await judge(a, (await caseOf(a, await reported(c, two))).id, { verdict: 'remove', why: 'Rude words' });
  await settle(b, c);
  await back(at, `Person ${c.num}`, path, 'closedLetters');
  const kept = await whole(at());
  expect([kept.includes(bad), kept.includes(good)]).toEqual([false, true]);
  const boxes = await runInDurableObject(at() as DurableObjectStub, (_, { storage }) =>
    storage.sql.exec("SELECT subject, box, shut FROM letters WHERE subject <> 'Welcome to Life and Logic BBS' ORDER BY at, n").toArray().map((r) => Object.values(r)));
  expect(boxes).toEqual([['', 'shut', 'seal'], ['Two', 'shut', 'remove'], ['Three', 'mailbox', null]]);
});

it('a line that the operator opened again after the copy is open in the room that comes back', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], room = await plant(), text = word(), at = () => roomAt(env, room) as unknown as Copied;
  const { id } = await caseOf(a, await reported(c, { kind: 'line', room, n: (await talk(b, room, text)).body.n }));
  const seen = async () => JSON.stringify((await c.ask('GET /api/rooms/:id', { id: room })).body.lines).includes(text);
  await judge(a, id, { verdict: 'remove', why: 'Rude words' });
  const path = await at().copyNow() as string;
  expect(await seen()).toBe(false);
  await judge(a, id, { verdict: 'restore', why: 'Read again' });
  await settle();
  await back(at, `Room ${room}`, path, 'closedIn');
  expect(await seen()).toBe(true);
});

it('a letter that the operator opened again after the copy is in its folder in the mail box that comes back', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], one = await letter(b, c, 'One', word()), at = () => personAt(env, c.num) as unknown as Copied;
  const { id } = await caseOf(a, await reported(c, one)), rows = () => runInDurableObject(at() as DurableObjectStub, (_, { storage }) =>
    storage.sql.exec('SELECT box, shut FROM letters WHERE id = ?', one.id).toArray());
  await judge(a, id, { verdict: 'remove', why: 'Rude words' });
  await settle(b, c);
  const path = await at().copyNow() as string;
  expect(await rows()).toEqual([{ box: 'shut', shut: 'remove' }]);
  await judge(a, id, { verdict: 'restore', why: 'Read again' });
  await settle(b, c);
  await back(at, `Person ${c.num}`, path, 'closedLetters');
  expect(await rows()).toEqual([{ box: 'mailbox', shut: null }]);
});

it('the posts that the operator opened again after the copy are open in the conference that comes back, and one that a moderator removed stays away', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], id = await conference(a), at = () => conferenceAt(env, id) as unknown as Copied;
  const all = [await post(b, id, 'Folded', word()), await post(b, id, 'Removed', word()), await post(b, id, 'Taken away', word())] as const, cases: string[] = [];
  for (const one of all) cases.push((await caseOf(a, await reported(c, one))).id);
  const [folded, removed, taken] = cases as [string, string, string], states = () => Promise.all(all.map(async ({ n }) => {
    const { status, body } = await c.ask('GET /api/conferences/:id/posts/:n', { id, n: String(n) });
    return status === 200 ? body.state : status;
  }));
  // The desk opened the third one, and then its conference took it away: the last word of the desk is not the last word about it.
  for (const verdict of ['fold', 'restore'] as const) await judge(a, taken, { verdict, why: 'Off the subject' });
  await settle();
  expect((await a.ask('POST /api/conferences/:id/remove', { id }, { n: all[2].n, why: 'Not for here' })).status).toBe(200);
  await judge(a, folded, { verdict: 'fold', why: 'Off the subject' }); await judge(a, removed, { verdict: 'remove', why: 'Rude words' });
  await settle(); await ring(at());
  const path = await at().copyNow() as string;
  expect(await states()).toEqual(['folded', 404, 404]);
  for (const one of [folded, removed]) await judge(a, one, { verdict: 'restore', why: 'Read again' });
  await settle(); await ring(at());
  const told = vi.spyOn(Person.prototype, 'decided');
  await back(at, `Conference ${id}`, path, 'closedIn');
  await ring(at());
  expect([await states(), told.mock.calls.length]).toEqual([['live', 'live', 404], 0]); // the author has heard it already
  told.mockRestore();
});
