// follows: proof, door
// The search on the whole board, with nothing played: the conferences, the letters, the index and the door are the real ones.
import { expect, it, vi } from 'vitest';
import { boardAt, conferenceAt, directoryAt, personAt, wordsAt } from '../../workers/bbs/src/ask';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import type { Addressee } from '../../workers/bbs/src/shapes/base';
import { env, member, ring, visitor, type Member } from '../kit';

vi.setConfig({ testTimeout: 120_000 });
const person = (m: Member): Addressee => ({ kind: 'person', id: m.num, name: m.name }), at = (c: { id: string; name: string }): Addressee => ({ kind: 'conference', id: c.id, name: c.name });

it('each one finds what they may open, sees where it lives, and learns nothing of the rest', async () => {
  const [ada, bo, cy] = await Promise.all([member('Ada'), member('Bo'), member('Cy')]), all = [ada, bo, cy], held: string[] = [];
  for (const m of all) await directoryAt(env).list('directory', m.num, { name: m.name, location: '', chat: true, online: null });
  const settle = async () => { for (let i = 0; i < 3; i++) await ring(...[...all.map((m) => personAt(env, m.num)), ...held.map((id) => conferenceAt(env, id)), boardAt(env),
    wordsAt(env)] as unknown as DurableObjectStub[]); await forgetCopies(); };
  const make = async (by: Member, name: string, more: object = {}) => {
    const { status, body } = await by.ask('POST /api/conferences', {}, { name, about: name, parent: null, hidden: false, supervised: false, ...more });
    expect([status, body.error]).toEqual([200, undefined]);
    held.push(body.id);
    await settle();
    return body;
  };
  const send = async (by: Member, to: Addressee, subject: string) => {
    const id = `draft-${subject}`, one = { id, rev: 0, to: [to], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject, body: `One albatross, ${subject}.`, files: [], parent: null,
      priority: 'normal', at: 0 } as const;
    expect((await by.ask('PUT /api/drafts/:id', { id }, one)).status).toBe(200);
    expect(await by.ask('POST /api/drafts/:id/send', { id }, { rev: 1 })).toMatchObject({ status: 200 });
    await settle();
  };
  const outer = await make(bo, 'Outer'), inner = await make(bo, 'Nested', { parent: outer.id }), closed = await make(bo, 'Closed', { hidden: true }), judged = await make(cy, 'Judged',
    { supervised: true });
  await send(bo, at(inner), 'nested'); await send(bo, at(closed), 'closed'); await send(cy, person(ada), 'mine'); await send(cy, person(bo), 'theirs'); await send(bo, at(judged), 'waiting');

  const find = async (who: Member) => (await who.ask('GET /api/search', {}, { q: 'ALBATROSS', where: 'all' })).body;
  const ofAda = await find(ada);
  expect(ofAda.hits.map((h) => [h.subject, h.place]).sort()).toEqual([['mine', expect.stringMatching(/^MailBox/)], ['nested', 'Conferences › Outer › Nested']]);
  expect(JSON.stringify(ofAda)).not.toMatch(/closed|theirs|waiting|Judged|"more":true|late/i);
  expect((await find(bo)).hits.map((h) => h.subject)).toContain('closed');
  expect(JSON.stringify(await find(cy))).not.toMatch(/closed|waiting/i);
  expect(JSON.stringify(await find(visitor))).not.toMatch(/closed|theirs|waiting|mine/i);

  // Once it is approved, it is found.
  const { rows } = (await cy.ask('GET /api/conferences/:id/posts', { id: judged.id })).body;
  expect((await cy.ask('POST /api/conferences/:id/decide', { id: judged.id }, { n: rows[0]!.n, yes: true })).status).toBe(200);
  await settle();
  expect((await find(ada)).hits.map((h) => h.subject)).toContain('waiting');
  expect((await ada.ask('GET /api/search', {}, { q: 'albatross', where: 'here', conference: closed.id })).body).toEqual({ q: 'albatross', hits: [], more: false });
});
