// follows: proof, door, vault
// With a secret missing or empty, every door of the board is closed: the public pages, /health, and what a member had the right to a minute before.
import { createExecutionContext } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { door } from '../../workers/bbs/src/index';
import { call, env, HOST, member, type Env } from '../kit';

interface Way { method: string; path: string; gated: boolean }
/** No vendor delivers at a door of this table. One that did would have to store what it receives with a secret missing too, so it would not be closed like these. */
const DOORS = door.table.flatMap((line): Way[] => (line.class === 'private' || line.class === 'intake' ? []
  : [{ method: line.method, path: line.path, gated: line.class === 'person' || line.class === 'staff' }]));
const GATED = DOORS.filter((line) => line.gated), REQUIRED = ['SESSION_SECRET_1', 'OPERATORS'];
const without = (name: string, value: string | undefined): Env => ({ ...env, [name]: value }) as Env;
/** The call that a page makes. A visitor has no cookie. */
const asks = (cookie: string, { method, path }: Omit<Way, 'gated'>) => new Request(HOST + path.replace(/:\w+/g, 'x'), {
  method, headers: { origin: HOST, ...(cookie && { cookie }), ...(method === 'GET' ? {} : { 'content-type': 'application/json' }) }, ...(method === 'GET' ? {} : { body: '{}' }),
});

describe('a secret that is missing', { timeout: 120_000 }, () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it.each([['SESSION_SECRET_1', undefined], ['SESSION_SECRET_1', ''], ['OPERATORS', undefined], ['OPERATORS', ''], ['OPERATORS', ' , ']])(
    'with %s given as %j, each door of the table refuses a visitor and a member, and the log says why', async (name, value) => {
      const { cookie } = await member('Ada Finch'), open: string[] = [], numbers: string[] = [], e = without(name, value);
      for (const [who, path] of [['', '/health'], ['', '/conferences'], [cookie, '/api/drafts']] as const) expect((await call(asks(who, { method: 'GET', path }))).status, path).toBe(200);
      const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      for (const line of DOORS) for (const who of ['', cookie]) {
        const answer = await call(asks(who, line), e), number = /^\{"error":"TRY_AGAIN","number":"([0-9a-f]{12})"\}$/.exec(await answer.text())?.[1];
        if (number && answer.status === 503 && answer.headers.get('cache-control') === 'no-store') numbers.push(number);
        else open.push(`${line.method} ${line.path} to a ${who ? 'member' : 'visitor'}: ${answer.status}`);
      }
      expect(open).toEqual([]);
      expect(DOORS).toHaveLength(door.table.length);
      // One line for each answer, under the number that the answer gave.
      expect(said.mock.calls.map(([line]) => line as { code?: string; number: string }).filter((line) => line.code === 'SECRET_MISSING').map((line) => line.number)).toEqual(numbers);
    });
  // The check that stands before the table is not asked here: the gate of the members refuses by itself.
  it.each([[undefined], ['']])('the one of the sessions, given as %j, closes every door to a member who is signed in', async (value) => {
    const { cookie } = await member('Ada Finch'), open: string[] = [], e = without('SESSION_SECRET_1', value);
    expect((await door.fetch(asks(cookie, { method: 'GET', path: '/api/drafts' }), env, createExecutionContext())).status).toBe(200);
    for (const line of GATED) { const { status } = await door.fetch(asks(cookie, line), e, createExecutionContext()); if (status < 400) open.push(`${line.method} ${line.path} ${status}`); }
    expect(GATED.length).toBeGreaterThan(50);
    expect(open).toEqual([]);
  });
  it('the settings ask for each one of them, so a deploy without it is refused before it ships', async () => {
    const settings = (await import('../../workers/bbs/wrangler.jsonc?raw')).default as string, asked = JSON.parse(/"secrets":\s*(\{[^}]*\})/.exec(settings)![1]!) as { required: string[] };
    expect(asked.required).toEqual(REQUIRED);
  });
});
