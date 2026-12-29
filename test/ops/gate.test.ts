// follows: proof, door
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { accessAt, BOARD, personAt } from '../../workers/bbs/src/ask';
import { door } from '../../workers/bbs/src/index';
import { holdFor, marksFor, operator as isOperator, operatorNow, staff } from '../../workers/bbs/src/ops/gate';
import type { Facts } from '../../workers/bbs/src/sign/person';
import { call, caller, env, HOST, member, visitor, type Env, type Member } from '../kit';
import { joined, operator, OPERATOR } from './help';

const DOORS = door.table.filter((line) => line.class === 'staff');
const ask = (who: Member, e: Env = env) => call(new Request(`${HOST}/api/ops`, { headers: { cookie: who.cookie } }), e);
const seat = (who: Member, e: Env = env) => staff(new Request(HOST, { headers: { cookie: who.cookie } }), e);

describe('the operator\'s door', { timeout: 60_000 }, () => {
  it('every address of the console is for the staff, there are at least ten, and each one is closed to a visitor, to a member and to a forged session', async () => {
    const b = await member('Basil Moss'), forged = caller({ cookie: `${b.cookie}x` });
    expect(DOORS.filter((line) => line.path.startsWith('/api/ops')).length).toBeGreaterThanOrEqual(10);
    expect(door.table.filter((line) => line.path.startsWith('/api/ops') && line.class !== 'staff')).toEqual([]);
    for (const line of DOORS) for (const [who, status] of [[visitor, 401], [forged, 401], [b, 401]] as const) {
      const { path } = line, method = 'method' in line ? line.method : 'GET';
      const answer = await who.fetch(path.replace(/:\w+/g, 'x'), { method, ...(method !== 'GET' && { body: '{"why":"mine"}', headers: { 'content-type': 'application/json' } }) });
      expect([method, path, answer.status]).toEqual([method, path, status]);
    }
  });
  it('opens for an address that the secret names and that the list knows, and for nobody when the secret is missing, empty or names somebody else', async () => {
    const a = await operator();
    expect((await ask(a)).status).toBe(200);
    // With no address in the list, the whole board is closed. With the address of somebody else, the console alone is closed.
    for (const [OPERATORS, status] of [[undefined, 503], ['', 503], [' , ', 503], ['other@example.com', 401], ['not an address', 401]] as const) {
      const e = { ...env, OPERATORS } as Env;
      expect(await seat(a, e)).toBeNull();
      expect((await ask(a, e)).status).toBe(status);
      expect(await marksFor(e, OPERATOR)).toBeNull();
    }
    expect((await seat(a, { ...env, OPERATORS: `other@example.com, ${OPERATOR.toUpperCase()} ` } as Env))?.rights).toEqual(['operate']);
  });
  it('closes at the next request when the place is taken away, and a new sign-in does not give it back', async () => {
    const a = await operator(), marks = (await marksFor(env, OPERATOR))!, list = accessAt(env);
    const hold = (await holdFor(env, marks))!, other = (await marksFor({ ...env, OPERATORS: 'second@example.com' } as Env, 'second@example.com'))!;
    await holdFor({ ...env, OPERATORS: 'second@example.com' } as Env, other); // a second operator, who may take the place of the first one
    const second = { person: 'second', hold: (await holdFor({ ...env, OPERATORS: 'second@example.com' } as Env, other))! };
    const entries = await list.list(BOARD, second) as { id: string; label: string }[], mine = entries.find((one) => one.label === 'Operator 1')!;
    expect(await seat(a)).not.toBeNull();
    expect(await list.take(BOARD, second, mine.id)).toBe(true);
    expect(await seat(a)).toBeNull();
    expect((await ask(a)).status).toBe(401);
    expect(await holdFor(env, marks)).toBeNull();
    expect(await list.read(BOARD, hold)).toBeNull();
    expect(await list.give(BOARD, second, { person: marks.person }, { label: 'Operator 1', roles: ['operator'] })).toMatchObject({ roles: ['operator'] });
  });
  it('closes when the list is silent, and for an operator who is suspended', async () => {
    const a = await operator();
    const silent = { ...env, ACCESSES: { getByName: () => ({ read: () => Promise.reject(new Error('silent')) }) } } as unknown as Env;
    expect(await isOperator(new Request(HOST, { headers: { cookie: a.cookie } }), silent)).toBe(false);
    expect((await ask(a, silent)).status).toBe(503);
    expect(await isOperator(new Request(HOST, { headers: { cookie: a.cookie } }), env)).toBe(true);
    const b = await operator('Billie');
    await personAt(env, b.num).standing(b.num, 'suspended', 'A rest');
    expect(await seat(b)).toBeNull();
    // A suspended member can sign in again, to read why and to take their copy. That session opens no desk.
    const c = await operator('Cleo');
    expect(await seat(c)).not.toBeNull();
    await runInDurableObject(personAt(env, c.num), (_, { storage }) => { storage.kv.put('facts', { ...storage.kv.get<Facts>('facts')!, standing: 'suspended', why: 'A rest', until: null }); });
    expect(await seat(c)).toBeNull();
  });
  it('asks again for work that is written later, with no request: closed once the secret or the list says no, and tried again when the list is silent', async () => {
    await operator();
    const hold = (await holdFor(env, (await marksFor(env, OPERATOR))!))!;
    expect(await operatorNow(env, hold)).toBe(true);
    expect(await operatorNow(env, null)).toBe(false);
    for (const OPERATORS of [undefined, '', 'other@example.com']) expect(await operatorNow({ ...env, OPERATORS } as Env, hold)).toBe(false);
    expect(await operatorNow(env, { ...hold, marks: { person: [], plain: [], domain: [] } })).toBe(false);
    const silent = { ...env, ACCESSES: { getByName: () => ({ read: () => Promise.reject(new Error('silent')) }) } } as unknown as Env;
    await expect(operatorNow(silent, hold)).rejects.toThrow();
  });
  it('a member who is no operator gets no marks and no hold from another address', async () => {
    const b = await joined('Basil');
    expect(await marksFor(env, 'basil@example.com')).toBeNull();
    expect(await seat(b)).toBeNull();
    expect(await holdFor(env, { person: [], plain: [], domain: [] })).toBeNull();
  });
});
