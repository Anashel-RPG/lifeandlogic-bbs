// follows: proof
// An older copy of a mail box comes back, by the whole way of a copy. What left for good since then is there again, and it holds its file again.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdClock, letGo } from '#hub-core/check/cut';
import type { Refusal } from '#hub-core/door/refusal';
import { wayBack, type CopyState } from '#hub-core/object/copy';
import { personAt } from '../../workers/bbs/src/ask';
import { DAY, env, member, ring } from '../kit';
import { drafts, file, got, inside, marks, playRooms, settle, to } from './kit';

beforeEach(() => { holdClock(); playRooms(); });
afterEach(letGo);
type Copied = ReturnType<Parameters<typeof wayBack>[0]> & DurableObjectStub & { copyNow(): Promise<unknown>; reopen(after: object): Promise<unknown> };

it('a letter that left the trash for good holds its file again after a way back, and so does a draft that sent it on', async () => {
  const [a, b] = [await member('Ada Lark'), await member('Bo Finch')], map = file('map'), id = `l-${crypto.randomUUID()}`, at = () => personAt(env, b.num) as unknown as Copied;
  await env.FILES.put(map.key, 'high at noon');
  for (const holder of [`${a.num}.s-1`, `${b.num}.${id}`]) await env.FILES.put(`holds/${map.key}/${holder}`, '');
  await personAt(env, b.num).receive(b.num, { id, from: { id: a.num, name: a.name }, to: [to(b)], cc: [], subject: 'The map', body: 'High water is at noon.', files: [map],
    parent: null, priority: 'normal', at: Date.now() });
  const { body: on } = await b.ask('POST /api/drafts/answer', {}, { parent: { kind: 'letter', id }, to: 'forward', quote: false });
  await settle(b);
  const all = [`${a.num}.s-1`, `${b.num}.${id}`, `${b.num}.${on.id}`].sort();
  expect((await marks(map)).sort()).toEqual(all);
  const path = await at().copyNow() as string;

  expect((await b.ask('POST /api/mail/delete', {}, { ids: [id, on.id] })).status).toBe(200);
  vi.setSystemTime(Date.now() + 30 * DAY); await settle(b);
  expect([(await got(b)).length, (await drafts(b)).length, await marks(map)]).toEqual([0, 0, [`${a.num}.s-1`]]);

  vi.setSystemTime(Date.now() + 1000); // the clock stands still here, and a copy has its time in its name
  let now = await wayBack(at, (o) => o.loadCopy(path, `REPLACE Person ${b.num} BY ${path}`) as Promise<Refusal>);
  for (let i = 0; i < 40 && 'state' in now && now.state !== 'loaded'; i++) { await ring(at()); now = await at().copyState(); }
  expect(now).toMatchObject({ state: 'loaded' });
  expect(await at().reopen({ sent: (now as CopyState).owed.map(({ kind, target }) => ({ kind, target })), erased: [], highest: 9 })).toBeNull();
  await settle(b);
  // No copy holds a session, so the rows are read where they are.
  const here = await inside(b, (_, { storage }) => storage.sql.exec('SELECT id FROM letters WHERE id IN (?, ?)', id, on.id).toArray().length);
  expect([here, (await marks(map)).sort()]).toEqual([2, all]);
});
