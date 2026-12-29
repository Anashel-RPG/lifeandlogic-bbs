// follows: proof, owner
// What is written while a conference is private is for the people in it. When it opens again, visitors have no right until an operator gives it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConferenceChange } from '../../workers/bbs/src/shapes/conf';
import { member, visitor, type Member } from '../kit';
import { give, inConf, make, operators, play, post, settle } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let a: Member, b: Member, op: Member;
beforeEach(async () => { play(); [a, b, op] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]); operators.add(op.cookie); });
afterEach(() => { vi.restoreAllMocks(); });
const change = (who: Member, id: string, what: ConferenceChange) => who.ask('PUT /api/conferences/:id', { id }, what);
/** What a visitor gets for the conference and for one of its posts. */
const seen = async (id: string, n: number): Promise<number[]> =>
  [(await visitor.ask('GET /api/conferences/:id', { id })).status, (await visitor.ask('GET /api/conferences/:id/posts/:n', { id, n: String(n) })).status];

describe('a conference that visitors could read', () => {
  it('takes their right away when it becomes private, and an operator alone gives it again', async () => {
    const { id } = await make(a, 'Radio'), { n: before } = await post(id, a, 'For everybody');
    expect((await change(op, id, { visitors: 'reader' })).status).toBe(200);
    expect(await seen(id, before)).toEqual([200, 200]);
    expect((await change(a, id, { hidden: true })).body).toMatchObject({ hidden: true, visitors: 'none' });
    const { n } = await post(id, a, 'Among us');
    expect((await change(a, id, { hidden: false })).body).toMatchObject({ hidden: false, visitors: 'none' });
    for (const one of [before, n]) expect(await seen(id, one)).toEqual([404, 404]);
    // The members of the board read what everybody may read: the controller has opened it to them.
    expect((await b.ask('GET /api/conferences/:id/posts/:n', { id, n: String(n) })).status).toBe(200);
    expect((await change(a, id, { visitors: 'reader' })).body.error).toBe('CLOSED');
    expect((await change(op, id, { visitors: 'reader' })).body.visitors).toBe('reader');
    expect(await seen(id, n)).toEqual([200, 200]);
  });
  it('inside one that becomes private, does the same', async () => {
    const outer = (await make(a, 'House')).id, inner = (await make(a, 'Kitchen', { parent: outer })).id;
    for (const id of [outer, inner]) expect((await change(op, id, { visitors: 'reader' })).status).toBe(200);
    await change(a, outer, { hidden: true });
    await settle(outer, inner);
    const { n } = await post(inner, a, 'Among us');
    await change(a, outer, { hidden: false });
    await settle(outer, inner);
    expect((await b.ask('GET /api/conferences/:id/posts/:n', { id: inner, n: String(n) })).status).toBe(200);
    expect(await seen(inner, n)).toEqual([404, 404]);
  });
  it('gives nothing back either when it was private before this rule, unless an operator who runs it says so in the same act', async () => {
    const before = async (name: string): Promise<{ id: string; n: number }> => {
      const { id } = await make(a, name, { hidden: true }), { n } = await post(id, a, 'Among us');
      expect((await give(a, id, op.num, 'controller')).status).toBe(200);
      await inConf(id, (_, { storage }) => { storage.kv.put('about', { ...storage.kv.get<object>('about'), visitors: 'reader' }); });
      return { id, n };
    };
    const one = await before('Radio'), two = await before('Tubes');
    expect((await change(a, one.id, { hidden: false })).body.visitors).toBe('none');
    expect(await seen(one.id, one.n)).toEqual([404, 404]);
    await change(op, two.id, { name: 'Tubes and valves' });
    expect((await change(op, two.id, { hidden: false, visitors: 'reader' })).body.visitors).toBe('reader');
    expect(await seen(two.id, two.n)).toEqual([200, 200]);
  });
});
