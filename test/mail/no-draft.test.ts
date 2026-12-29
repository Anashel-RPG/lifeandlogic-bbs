// follows: proof, vault
// The door that throws a draft away takes no letter: the names in a letter that arrived stay where the end of an account finds them.
import { beforeEach, expect, it } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { personAt } from '../../workers/bbs/src/ask';
import type { Incoming } from '../../workers/bbs/src/inside';
import { env, member, type Member } from '../kit';
import { draft, inside, newId, save, to } from './kit';

let a: Member, b: Member;
beforeEach(async () => { [a, b] = await Promise.all([member('Ada Quillfeather'), member('Bo Finch')]); });

it('the letter of an invitation, of a date and of a member is no draft, and keeps no name after the end of its author', async () => {
  const letter = (id: string, more: Partial<Incoming> = {}): Incoming =>
    ({ id, from: { id: a.num, name: a.name }, to: [to(b)], cc: [], subject: 'For Bo', body: 'Come and see.', files: [], parent: null, priority: 'normal', at: Date.now(), ...more });
  const all = [letter('invited-i-1', { invitation: { kind: 'room', id: 'i-1' } }), letter(crypto.randomUUID(), { invitation: { kind: 'date', id: `tea.${a.num}` } }), letter('l-1')];
  for (const one of all) expect(await personAt(env, b.num).receive(b.num, one)).toBe('kept');
  for (const { id } of all) {
    expect((await b.ask('DELETE /api/drafts/:id', { id })).body).toEqual({ error: 'NOT_FOUND' });
    expect((await b.ask('GET /api/mail/:id', { id })).body.from).toEqual({ id: a.num, name: a.name });
  }
  for (let more = true; more;) {
    const page = await personAt(env, b.num).forget(b.num, a.num);
    if (isRefusal(page)) throw new Error(page.refused);
    more = page.more;
  }
  const kept = await inside(b, (_, { storage }) => ['letters', 'named', 'correspondents', 'traces'].map((name) => storage.sql.exec(`SELECT * FROM ${name}`).toArray()));
  expect(kept[0]).toHaveLength(3);
  expect(JSON.stringify(kept)).not.toMatch(new RegExp(`${a.num}|${a.name}`));
});
it('a draft goes, and so does a number that was never one', async () => {
  const one = draft(newId());
  expect((await save(b, one)).status).toBe(200);
  for (const id of [one.id, one.id, newId()]) expect((await b.ask('DELETE /api/drafts/:id', { id })).body).toEqual({ ok: true });
  expect((await b.ask('GET /api/drafts')).body.rows).toEqual([]);
});
