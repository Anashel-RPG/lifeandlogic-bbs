// follows: proof, vault, binding
import { createExecutionContext } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import worker, { Letters, Vault } from '../../workers/stand-in/src/index';
import type { Env } from '../../workers/stand-in/src/office';
import { decide, headersOf, read, USUAL, type Asked, type Manner } from '../../workers/stand-in/src/rules';

const LETTER = { from: 'The board <board@example.com>', to: ['ana@example.test'], subject: 'Your link', text: 'Here is the link.' };
const body = (more: object = {}): string => JSON.stringify({ ...LETTER, ...more });
const asked = (manner: Partial<Manner> = {}, more: Partial<Asked> = {}): Asked => ({ manner: { ...USUAL, ...manner }, left: manner.times ?? 0, to: LETTER.to, held: undefined, print: 'p1',
  id: 'new', ...more });

describe('what the mail service answers', () => {
  it('a letter leaves once, and gives its number', () => { expect(decide(asked())).toMatchObject({ keep: true, wait: 0, said: { status: 200, body: { id: 'new' } } }); });
  it('the same key gives the first letter again and sends nothing',
    () => { expect(decide(asked({}, { held: { id: 'first', print: 'p1' } }))).toMatchObject({ keep: false, said: { status: 200, body: { id: 'first' } } }); });
  it('the same key with another letter is refused', () => { expect(decide(asked({}, { held: { id: 'first', print: 'p2' } }))).toMatchObject({ keep: false, said: { status: 409 } }); });
  it.each([['down', 503], ['busy', 429], ['full', 429], ['refused', 422], ['silent', 504]] as const)('« %s » sends nothing and answers %i',
    (mode, status) => { expect(decide(asked({ mode, seconds: 2 }))).toMatchObject({ keep: false, used: true, said: { status } }); });
  it('« lost » sends the letter, and its answer never comes', () => { expect(decide(asked({ mode: 'lost', seconds: 9 }))).toMatchObject({ keep: true, wait: 9, said: { status: 504 } }); });
  it('« slow » sends the letter after its wait', () => { expect(decide(asked({ mode: 'slow', seconds: 3 }))).toMatchObject({ keep: true, wait: 3, said: { status: 200 } }); });
  it('a manner given for a number of calls ends after them', () => { expect(decide(asked({ mode: 'down', times: 2 }, { left: 0 }))).toMatchObject({ keep: true, used: false }); });
  it('a manner given for one address leaves the others alone', () => {
    expect(decide(asked({ mode: 'down', address: 'ben@example.test' })).keep).toBe(true);
    expect(decide(asked({ mode: 'down', address: 'ANA@example.test' })).keep).toBe(false);
  });
  it('the header of the free plan is there only when a test asks for it', () => {
    const said = { status: 200, body: {} };
    expect(headersOf(said, USUAL, 4)).not.toHaveProperty('x-resend-daily-quota');
    expect(headersOf(said, { ...USUAL, quota: true }, 4)).toHaveProperty('x-resend-daily-quota', '4');
  });
  it('a letter without a field, or to no address, is refused as the service does', () => {
    for (const more of [{ from: '' }, { to: [] }, { subject: '' }, { text: '' }, { to: ['nobody'] }]) expect(read(body(more))).toMatchObject({ said: { status: 422 } });
    expect(read('{')).toMatchObject({ said: { status: 400 } });
    expect(read(body({ to: 'ana@example.test' }))).toMatchObject({ letter: { to: ['ana@example.test'] } });
  });
});

describe('who may enter the stand-in', () => {
  const kept: string[] = [], office = { getByName: () => ({ arrive: (_: string, text: string) => { kept.push(text); return { said: { status: 200, body: { id: 'x' } }, wait: 0, headers: {} }; },
    letters: () => ['one'] }) };
  const env = (SEED?: string) => ({ POST_OFFICE: office, SEED }) as unknown as Env, SEED = 'an-invented-seed-of-forty-characters-0000', OTHER = 'another-invented-seed-of-forty-characters';
  const as = (props: object) => Object.assign(createExecutionContext(), { props }) as never;
  const key = (seed: string, name = 'resend__example-com') => new Vault(as({ name }), env(seed)).get();
  const post = (auth: string | undefined, e: Env) => worker.fetch!(new Request('https://api.resend.com/emails',
    { method: 'POST', body: body(), headers: auth === undefined ? {} : { authorization: auth } }) as never, e);

  it('a letter with the key of the vault enters', async () => {
    expect((await post(`Bearer ${await key(SEED)}`, env(SEED))).status).toBe(200);
    expect(kept).toHaveLength(1);
  });
  it('no key, a wrong key, a key of another vault and a missing SEED are refused, and nothing is kept', async () => {
    const good = await key(SEED), had = kept.length;
    for (const [auth, seed] of [[undefined, SEED], ['Bearer ', SEED], ['Bearer practice_x.v1.no', SEED], [`Bearer ${await key(OTHER)}`, SEED], [`Bearer ${good}x`, SEED],
      [`Bearer ${good}`, undefined], [`Bearer ${good}`, '']] as const) expect((await post(auth, env(seed))).status, String(auth)).toBe(401);
    expect(kept).toHaveLength(had);
  });
  it('the vault gives nothing without its SEED', async () => { await expect(new Vault(as({ name: 'resend' }), env()).get()).rejects.toThrow(); });
  it('only the hand reads the letters, and nobody does without a SEED', async () => {
    const letters = (props: object, seed?: string) => new Letters(as(props), env(seed)).read({ address: '' });
    expect(await letters({ caller: 'hand' }, SEED)).toEqual(['one']);
    for (const props of [{}, { caller: 'll-bbs' }, { caller: 'toString' }]) expect(await letters(props, SEED)).toHaveProperty('refused');
    expect(await letters({ caller: 'hand' })).toMatchObject({ refused: 'CLOSED' });
  });
  it('a vendor that nobody plays gets an answer of its own', async () => { expect((await worker.fetch!(new Request('https://nobody.example.org/') as never, env(SEED))).status).toBe(599); });
});
