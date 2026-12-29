// follows: proof, door, owner
// The line of a conference ends with the session that opened it, and the page of another site opens none in the name of a member.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { refuse } from '#hub-core/door/refusal';
import type { Sessions } from '#hub-core/session/person';
import { conferenceAt, personAt } from '../../workers/bbs/src/ask';
import { session } from '../../workers/bbs/src/gates';
import { Person } from '../../workers/bbs/src/index';
import { call, caller, env, HOST, member, ring, type Member } from '../kit';
import { give, inConf, knock, listen, make, operators, play, post } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
const SOON = { timeout: 20_000 };
let a: Member, b: Member, c: Member;
beforeEach(async () => { play(); [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
/** The same member on a second device, and the number of that session. */
async function phone(of: Member): Promise<{ who: Member; id: string }> {
  const { token, id } = await session.mint(env, of.num);
  await runInDurableObject(personAt(env, of.num), (object) => { (object as unknown as { sessions: Sessions }).sessions.open(id, 'A phone'); });
  return { who: caller({ cookie: `__Host-session=${token}` }, of.num, of.name), id };
}
const openLines = (id: string): Promise<number> => inConf(id, (_, state) => state.getWebSockets().filter((line) => line.readyState === 1).length);

describe('the line of a conference', () => {
  it('ends with a sign-out, in an open conference and in a private one, and the other device goes on', async () => {
    const radio = (await make(a, 'Radio')).id, family = (await make(a, 'Family', { hidden: true })).id, both = [radio, family];
    expect((await give(a, family, b.num, 'reader')).status).toBe(200);
    const { who: second } = await phone(b);
    const mine = await Promise.all(both.map((id) => listen(b, id))), others = [...await Promise.all(both.map((id) => listen(second, id))), await listen(c, radio)];
    expect((await b.ask('POST /api/sign-out')).status).toBe(200);
    await ring(personAt(env, b.num));
    await vi.waitFor(() => { expect(mine.map((one) => one.closed)).toEqual([[4401], [4401]]); }, SOON);
    for (const id of both) await post(id, a, 'After the sign-out');
    await vi.waitFor(() => { for (const one of others) expect(one.words().some((word) => word.say === 'posts')).toBe(true); }, SOON);
    expect(others.map((one) => one.closed)).toEqual([[], [], []]);
    expect(mine.flatMap((one) => one.words())).toEqual([]);
  });
  it('ends with one session that its member ends from another device', async () => {
    const { id } = await make(a, 'Radio'), { who: second, id: own } = await phone(b), line = await listen(second, id), here = await listen(b, id);
    // Another member who gives the number of that session closes nothing.
    expect(await conferenceAt(env, id).close(id, c.num, own)).toBe(true);
    expect((await b.ask('POST /api/sessions/end', {}, { id: 'others' })).status).toBe(200);
    await ring(personAt(env, b.num));
    await vi.waitFor(() => { expect(line.closed).toEqual([4401]); }, SOON);
    expect(here.closed).toEqual([]);
  });
  it('of another member stays when a session is named that is not theirs', async () => {
    const { id } = await make(a, 'Radio'), { who: second, id: own } = await phone(b);
    await listen(second, id);
    expect(await conferenceAt(env, id).close(id, c.num, own)).toBe(true);
    expect(await openLines(id)).toBe(1);
    expect(await conferenceAt(env, id).close(id, b.num, own)).toBe(true);
    expect(await openLines(id)).toBe(0);
  });
  it('ends with a suspension, on every device', async () => {
    const { id } = await make(a, 'Radio'), { who: second } = await phone(b), lines = [await listen(b, id), await listen(second, id)], other = await listen(c, id);
    expect(await personAt(env, b.num).standing(b.num, 'suspended', 'A rest')).toBe('suspended');
    await ring(personAt(env, b.num));
    await vi.waitFor(() => { expect(lines.map((one) => one.closed)).toEqual([[4401], [4401]]); }, SOON);
    expect(other.closed).toEqual([]);
  });
  it('ends with the account, where the member only read, and when the end follows a suspension at once', async () => {
    const { id } = await make(a, 'Radio'), left = await listen(b, id), ended = await listen(c, id), other = await listen(a, id);
    expect((await b.ask('POST /api/leave', {}, { sure: b.name })).status).toBe(200);
    // In one moment: what the suspension owes to the conference has not left yet, and the end stops it.
    const began = await runInDurableObject(personAt(env, c.num), (person) => { person.standing(c.num, 'suspended', 'A rest'); return person.endSuspended(c.num); });
    expect(began).toHaveProperty('number');
    await ring(personAt(env, b.num), personAt(env, c.num));
    await vi.waitFor(() => { expect([left.closed, ended.closed]).toEqual([[4401], [4401]]); }, SOON);
    expect(other.closed).toEqual([]);
  });
  it('has no longer to live than its session', async () => {
    const { id } = await make(a, 'Radio'), ends = Date.now() + 3 * 60_000;
    await runInDurableObject(personAt(env, b.num), (_, { storage }) => { storage.sql.exec('UPDATE sessions SET ends = ?', ends); });
    await listen(b, id);
    expect(await inConf(id, (_, state) => state.getWebSockets().map((line) => (line.deserializeAttachment() as { until: number }).until))).toEqual([ends]);
  });
  it('is closed when its session ended while it opened, and the page has to sign in', async () => {
    const { id } = await make(a, 'Radio');
    vi.spyOn(Person.prototype, 'listens').mockImplementationOnce(() => refuse('SIGN_IN'));
    expect((await knock(b, id)).status).toBe(401);
    expect(await openLines(id)).toBe(0);
  });
});

describe('the door of that line', () => {
  it('opens with a cookie for a page of the board alone, and without one for any page', async () => {
    const { id } = await make(a, 'Radio'), other = 'https://elsewhere.example.com';
    type Headers = Record<string, string>;
    operators.add(c.cookie);
    expect((await c.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' })).status).toBe(200);
    const from = async (headers: Headers): Promise<number> => {
      const answer = await call(new Request(`${HOST}/api/conferences/${id}/line`, { headers: { upgrade: 'websocket', ...headers } }));
      answer.webSocket?.accept();
      return answer.status;
    };
    const elsewhere: Headers[] = [{}, { origin: other }, { origin: 'null' }, { origin: other, 'sec-fetch-site': 'cross-site' }];
    const ours: Headers[] = [{ origin: HOST }, { 'sec-fetch-site': 'same-origin' }], none: Headers[] = [{}, { origin: other }];
    for (const headers of elsewhere) expect([headers, await from({ ...headers, cookie: b.cookie })]).toEqual([headers, 403]);
    for (const headers of ours) expect([headers, await from({ ...headers, cookie: b.cookie })]).toEqual([headers, 101]);
    for (const headers of none) expect([headers, await from(headers)]).toEqual([headers, 101]);
  });
});
