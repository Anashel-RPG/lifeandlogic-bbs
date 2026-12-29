// follows: proof, vault, binding
import { createExecutionContext, env as bench } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newPerson } from '#hub-core/vault/person';
import { CALLERS, Seal } from '../../workers/seal/src/index';
import { letters } from '../kit';

// Every value here is invented and opens nothing.
const KEY = 'invented-key-of-the-mail-service', TO = 'ana@example.test', SECRET = 'invented-for-the-names-'.repeat(2),
  LETTER = { subject: 'Your link', text: 'Here is the link.', html: '<p>Here</p>', key: 'link:0001' };
const ENV = { NAMES_SECRET_1: SECRET, MAIL_FROM: 'The board <board@example.com>', RESEND_KEY: { get: async () => KEY } };
type Given = Partial<Record<keyof typeof ENV, unknown>>;
const seal = (more: Given = {}, caller = 'll-bbs') => new Seal(Object.assign(createExecutionContext(), { props: { caller } }) as never, { ...ENV, ...more } as never);
const number = () => `test-${crypto.randomUUID()}`;

let sent: Request[] = [], bodies: string[] = [], service: () => Response | Promise<Response> = () => Response.json({ id: 'one' }), said: string[] = [];
beforeEach(() => {
  sent = []; bodies = []; said = []; service = () => Response.json({ id: 'one' });
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => { const r = new Request(input as string, init as RequestInit); sent.push(r); bodies.push(await r.clone().text());
    return service(); });
  for (const how of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, how).mockImplementation((...all: unknown[]) => { said.push(JSON.stringify(all)); });
});
afterEach(() => { vi.restoreAllMocks(); });

/** One letter to one person, as the board asks for it. */
async function send(more: Given = {}, fields: Record<string, unknown> = LETTER, how: { caller?: string; letter?: string } = {}) {
  const client = 'll-bbs', person = newPerson(), sealed = await seal().seal({ client, person, kind: 'email', value: TO }, number());
  if (typeof sealed !== 'string') throw new Error('no box');
  const box = sealed;
  return seal(more, how.caller).send({ client, person, kind: 'email', box, letter: how.letter ?? 'board', fields } as never, number());
}
const refusal = async (more?: Given, fields?: Record<string, unknown>) => { const r = await send(more, fields) as { refused: string; why?: string }; return [r.refused, r.why]; };

describe('a letter of the board', () => {
  it('leaves once, to the address that only the seal opens, with the key of the vault', async () => {
    expect(await send()).toBe('one');
    expect(sent.map((r) => [r.method, r.url, r.headers.get('authorization')])).toEqual([['POST', 'https://api.resend.com/emails', `Bearer ${KEY}`]]);
    expect(JSON.parse(bodies[0]!)).toEqual({ from: ENV.MAIL_FROM, to: [TO], subject: LETTER.subject, text: LETTER.text, html: LETTER.html });
  });
  it('the same letter tried again takes the same key at the service, and another letter another one', async () => {
    await send(); await send(); await send({}, { ...LETTER, key: 'link:0002' });
    const keys = sent.map((r) => r.headers.get('idempotency-key'));
    expect(keys[0]).toMatch(/^[\w=+/-]{20,256}$/);
    expect([keys[1] === keys[0], keys[2] === keys[0]]).toEqual([true, false]);
  });
  it.each<[string, Record<string, unknown>]>([['no subject', { ...LETTER, subject: ' ' }], ['two lines in its subject', { ...LETTER, subject: 'a\r\nBcc: x' }], ['no text', { ...LETTER, text: '' }],
    ['no key', { subject: 'a', text: 'b' }], ['a short key', { ...LETTER, key: 'a' }]])('with %s is refused, and nothing leaves', async (_, fields) => {
    expect((await refusal({}, fields))[0]).toBe('BAD_REQUEST');
    expect(sent).toHaveLength(0);
  });
});

describe('what the mail service answers', () => {
  it.each([
    [422, { name: 'validation_error', message: `no ${TO}` }, 'BAD_REQUEST', 'validation_error'], [409, { name: 'invalid_idempotent_request' }, 'BAD_REQUEST', 'invalid_idempotent_request'],
    [404, { name: 'a new word' }, 'BAD_REQUEST', 'mail_404'], [429, { name: 'daily_quota_exceeded' }, 'WAIT', 'daily_quota_exceeded'], [429, {}, 'WAIT', 'mail_429'],
    [403, { name: 'invalid_permission' }, 'CLOSED', 'mail_key'], [401, { name: 'missing_api_key' }, 'CLOSED', 'mail_key'],
      [400, { name: 'validation_error', message: 'API key is invalid' }, 'CLOSED', 'mail_key'],
  ] as const)('%i keeps its reason: %o is %s, %s', async (status, body, error, why) => {
    service = () => Response.json(body, { status });
    expect(await refusal()).toEqual([error, why]);
    expect(said.join('')).toContain(why === 'mail_key' ? String(status) : why);
  });
  it.each<[string, () => Response | Promise<Response>]>([['a failure', () => new Response('down', { status: 503 })],
    ['a letter that is leaving already', () => Response.json({ name: 'concurrent_idempotent_requests' }, { status: 409 })],
    ['no answer', () => Promise.reject(new TypeError('network'))]])('%s is tried again later', async (_, how) => {
    service = how;
    expect((await refusal())[0]).toBe('TRY_AGAIN');
  });
  it('the log says whether the header of the free plan is there', async () => {
    await send();
    service = () => Response.json({ id: 'two' }, { headers: { 'x-resend-daily-quota': '4' } });
    await send();
    expect(said.filter((l) => l.includes('"letter"')).map((l) => /"quota":(true|false)/.exec(l)?.[1])).toEqual(['false', 'true']);
  });
  it('no address, no text, no title and no key enters an answer or the log', async () => {
    const answers = [JSON.stringify(await send())];
    for (const status of [400, 401, 422, 429, 500]) { service = () => new Response(JSON.stringify({ name: 'x', message: `${TO} ${KEY} ${LETTER.text}` }), { status });
      answers.push(JSON.stringify(await send())); }
    for (const secret of [TO, KEY, LETTER.text, LETTER.subject, SECRET]) expect([...answers, ...said].join('\n')).not.toContain(secret);
  });
});

describe('a secret that is missing closes the seal', () => {
  it.each<[string, Given]>([['no line in the vault', { RESEND_KEY: undefined }], ['an empty key', { RESEND_KEY: { get: async () => '' } }],
    ['a vault that fails', { RESEND_KEY: { get: async () => { throw new Error('away'); } } }],
    ['no sender', { MAIL_FROM: '' }], ['no secret of the names', { NAMES_SECRET_1: undefined }], ['an empty secret of the names', { NAMES_SECRET_1: '' }]])('%s: no letter leaves', async (_, more) => {
    expect((await refusal(more))[0]).toBe('TRY_AGAIN');
    expect(sent).toHaveLength(0);
  });
  const WAYS = CALLERS['ll-bbs'].may;
  /** Every way of the seal, asked as the board asks it, for a box that was made while no secret was missing. Gives those that refused, with the word. */
  async function shut(more: Given): Promise<Record<string, unknown>> {
    const client = 'll-bbs', person = newPerson(), kind = 'email', value = TO, box = await seal().seal({ client, person, kind, value }, number()), own = seal(more), no: Record<string, unknown> = {};
    for (const way of WAYS) {
      const answer: unknown = await own[way]({ client, person, kind, value, box, letter: 'board', fields: LETTER } as never, number());
      if (typeof answer === 'object' && answer !== null && 'refused' in answer) no[way] = answer.refused;
    }
    return no;
  }
  it.each<[string, Given]>([['the secret of the names', { NAMES_SECRET_1: undefined }], ['the secret of the names, which is empty', { NAMES_SECRET_1: '' }],
    ['the binding of the key', { RESEND_KEY: undefined }]])('without %s, each of the six ways refuses, and the log says why', async (_, more) => {
    expect(await shut(more)).toEqual(Object.fromEntries(WAYS.map((way) => [way, 'TRY_AGAIN'])));
    expect([WAYS.length, said.filter((line) => line.includes('"failed"') && line.includes('"SECRET_MISSING"')).length, sent.length]).toEqual([6, 6, 0]);
  });
  it('a vault that fails for a moment stops the letter alone', async () => {
    expect(await shut({ RESEND_KEY: { get: async () => { throw new Error('away'); } } })).toEqual({ send: 'TRY_AGAIN' });
    expect(sent).toHaveLength(0);
  });
});

describe('who may call the seal', () => {
  it('the board alone, by the name that its binding gives', async () => {
    for (const caller of ['', 'other', 'toString']) expect(await send({}, LETTER, { caller })).toHaveProperty('refused');
    expect(sent).toHaveLength(0);
    expect(Object.keys(CALLERS)).toEqual(['ll-bbs']);
  });
  it('a letter that nobody wrote here does not leave', async () => {
    expect(await send({}, LETTER, { letter: 'other' })).toHaveProperty('refused');
    expect(sent).toHaveLength(0);
  });
  it('through its real binding, the board sends one letter to the mail service', async () => {
    vi.restoreAllMocks();
    const door = (bench as unknown as { SEAL: Seal }).SEAL, client = 'll-bbs', person = newPerson(), had = (await letters()).length,
      box = await door.seal({ client, person, kind: 'email', value: TO }, number()) as string;
    expect(await door.send({ client, person, kind: 'email', box, letter: 'board', fields: LETTER } as never, number())).toBe('invented');
    expect((await letters()).slice(had)).toMatchObject([{ to: [TO], subject: LETTER.subject }]);
  });
});
