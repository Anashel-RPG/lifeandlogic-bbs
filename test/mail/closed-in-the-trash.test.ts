// follows: proof, need
// A letter that its reader had thrown away before the operator removed it. When the operator opens it again, it is in the trash as before, with its day.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import { personAt } from '../../workers/bbs/src/ask';
import type { Shut } from '../../workers/bbs/src/inside';
import { DAY, env, member, type Member } from '../kit';
import { box, inside, playRooms, settle, to, wireOf, write } from './kit';

let a: Member, b: Member;
beforeEach(async () => { holdClock(); playRooms(); [a, b] = await Promise.all([member('Ada Lark'), member('Bo Finch')]); });
afterEach(letGo);
const later = (days: number) => { vi.setSystemTime(Date.now() + days * DAY); };
/** A letter from Ada in the folder Boats of Bo, and then in their trash. */
async function thrown(): Promise<{ id: string; boats: string; day: number }> {
  const id = wireOf((await write(a, { to: [to(b)] })).id), boats = (await b.ask('POST /api/mail/folders', {}, { name: 'Boats', parent: null })).body.id;
  await settle(a, b);
  expect((await b.ask('POST /api/mail/move', {}, { ids: [id], folder: boats })).status).toBe(200);
  expect((await b.ask('POST /api/mail/delete', {}, { ids: [id] })).status).toBe(200);
  return { id, boats, day: Date.now() };
}
const decides = async (id: string, how: Shut) => { expect(await personAt(env, a.num).shutLetter(a.num, id, how)).toBe(true); await settle(a, b); };
const trash = async () => (await box(b, { folder: 'trash' })).map((row) => [row.id, row.gone]);
const rows = (id: string) => inside(b, (_, { storage }) => storage.sql.exec('SELECT id FROM letters WHERE id = ?', id).toArray().length);

it('goes back to the trash with its day, and its reader takes it out into its folder', async () => {
  const { id, boats, day } = await thrown();
  later(1); await decides(id, 'remove');
  expect(await trash()).toEqual([]);
  later(1); await decides(id, 'open');
  expect(await trash()).toEqual([[id, day]]);
  expect((await b.ask('POST /api/mail/restore', {}, { ids: [id] })).status).toBe(200);
  expect([(await box(b, { folder: boats })).map((row) => row.id), await trash()]).toEqual([[id], []]);
});
it('leaves for good at once when its 30 days ended while it was closed', async () => {
  const { id } = await thrown();
  await decides(id, 'remove');
  later(31); await settle(b);
  expect(await rows(id)).toBe(1); // the operator may still open it
  await decides(id, 'open');
  expect([await trash(), await rows(id)]).toEqual([[], 0]);
});
it('never comes out of the trash when its author took it back while it was closed', async () => {
  const id = wireOf((await write(a, { to: [to(b)] })).id);
  await settle(a, b);
  expect((await b.ask('POST /api/mail/delete', {}, { ids: [id] })).status).toBe(200);
  await decides(id, 'remove');
  expect(await personAt(env, b.num).recall(b.num, id, a.num)).toBe('gone');
  await decides(id, 'open');
  expect([await trash(), await rows(id)]).toEqual([[], 0]);
});
