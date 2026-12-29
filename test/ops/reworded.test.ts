// follows: proof
// Somebody leaves. Their words leave the answer that quoted them, the cases on that answer, and the copy that its author kept. Nothing is played here.
import { expect, it, vi } from 'vitest';
import { conferenceAt, deskAt, from } from '../../workers/bbs/src/ask';
import { env, ring } from '../kit';
import { caseOf, conference, joined, judge, mailbox, operator, post, reported, settle, whole, word } from './help';

vi.setConfig({ testTimeout: 120_000 });
it('the quoted words of a former member leave an open case and a closed one, and every other word stays', async () => {
  const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], where = await conference(a), theirs = `Tide ${word()}`, own = `Lamp ${word()}`;
  const first = await post(b, where, 'First', theirs), answer = await post(c, where, 'Second', `> ${theirs}\n\n${own}`, [], first), cases: string[] = [];
  for (const over of [true, false]) {
    const { id } = await caseOf(a, await reported(a, answer)); cases.push(id);
    if (over) await judge(a, id, { verdict: 'nothing', why: 'Fine' });
  }
  const texts = () => Promise.all(cases.map(async (id) => (await a.ask('GET /api/ops/cases/:id', { id })).body.item?.text));
  expect(new Set(cases).size).toBe(2);
  expect(await texts()).toEqual([`> ${theirs}\n\n${own}`, `> ${theirs}\n\n${own}`]);
  const at = conferenceAt(env, where);
  expect(await from(() => at.forget(where, b.num))).toMatchObject({ more: false });
  await ring(at); await settle(c);
  expect(await texts()).toEqual([`> …\n\n${own}`, `> …\n\n${own}`]);
  expect(await whole(deskAt(env))).not.toContain(theirs);
  const sent = (await mailbox(c)).find((row) => row.subject === 'Second')!;
  expect((await c.ask('GET /api/mail/:id', { id: sent.id })).body.body).toBe(`> …\n\n${own}`);
});
