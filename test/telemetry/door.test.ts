// follows: proof, door, binding
import { createExecutionContext, env as raw } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { doors } from '#hub-core/door/list';
import { person } from '../../workers/bbs/src/gates';
import { staff } from '../../workers/bbs/src/ops/gate';
import { telemetry } from '../../workers/bbs/src/ops/telemetry';
import type { Desk } from '../../workers/telemetry/src/index';
import { env, HOST, member, visitor, type Env, type Member } from '../kit';
import { operator } from '../ops/help';

const { STRANGER, NAMELESS, LISTENER } = raw as unknown as { STRANGER: Service<Desk>; NAMELESS: Service<Desk>; LISTENER: Fetcher };
const table = doors<Env>([telemetry], { gates: { person, staff }, hosts: (e) => e.HOSTS.split(','), count: async () => true });
const ask = async (who: Member, query: string, e: Env = env) => {
  const answer = await table.fetch(new Request(`${HOST}/api/ops/telemetry${query}`, { headers: { cookie: who.cookie } }) as Request<unknown, IncomingRequestCfProperties>, e, createExecutionContext());
  return { status: answer.status, body: await answer.json<{ error?: string; page?: string; frame?: { range: string } }>().catch(() => ({})) as { error?: string; page?: string; frame?: { range: string } } };
};

it('answers the operator alone, and says nothing to a member or a guest', async () => {
  const op = await operator(), somebody = await member('Somebody');
  const yes = await ask(op, '?page=requests&range=day');
  expect([yes.status, yes.body.page, yes.body.frame?.range]).toEqual([200, 'requests', 'day']);
  expect((await ask(op, '?page=requests')).body.frame?.range).toBe('hour');
  for (const who of [somebody, visitor]) {
    const no = await ask(who, '?page=requests&range=day');
    expect(no.status, JSON.stringify(no.body)).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(no.body)).not.toMatch(/requests|frame|total/);
  }
});

it('is closed when the listener is not bound', async () => {
  const op = await operator(), { TELEMETRY: _, ...without } = env;
  const no = await ask(op, '?page=requests&range=hour', without as Env);
  expect([no.status, no.body.error]).toEqual([403, 'CLOSED']);
});

it('refuses a page or a range that is not in our lists', async () => {
  const op = await operator();
  for (const query of ['', '?page=people', '?page=requests&range=year', '?page=__proto__'])
    expect([query, (await ask(op, query)).status]).toEqual([query, 400]);
});

it('gives nothing to a Worker that is not the board, and has no page on the web', async () => {
  for (const desk of [STRANGER, NAMELESS]) expect(await desk.view('requests', 'hour')).toMatchObject({ refused: 'CLOSED' });
  expect(await env.TELEMETRY!.view('requests', 'year' as never)).toMatchObject({ refused: 'BAD_REQUEST' });
  expect((await LISTENER.fetch(HOST)).status).toBe(404);
});
