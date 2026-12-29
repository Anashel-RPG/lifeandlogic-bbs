// follows: place, vault, binding
// Plays everything outside, for the practice place alone. It has no address. A vendor that nobody plays is answered 599 by the library.
import { WorkerEntrypoint } from 'cloudflare:workers';
import { gate, type Callers } from '#hub-core/door/caller';
import { Fields, readText } from '#hub-core/door/input';
import type { Answer } from '#hub-core/door/private';
import { Refused, unwrap } from '#hub-core/door/refusal';
import { standIn } from '#hub-core/release/practice';
import { secretRing, sha256 } from '#hub-core/vault/ring';
import { OFFICE, type CallKept, type Env, type LetterKept } from './office';
import { BALLOT, WAYS, type Way } from './portal';
import { MODES, USUAL, type Manner } from './rules';

export { PostOffice } from './office';
export { BoardLink } from './portal';
/** The largest letter that the mail service itself takes, files included. */
const MOST = 40 * 1024 * 1024;
const ring = (env: Env) => secretRing('ll-bbs-stand-in', { 1: env.SEED }, 1), office = (env: Env) => env.POST_OFFICE.getByName(OFFICE);

/** Plays the vault. One name always gives the same invented key, and the key says its own name. With no SEED it throws, and what needs a key stays closed. */
export class Vault extends WorkerEntrypoint<Env, { name: string }> {
  async get(): Promise<string> {
    const { name } = this.ctx.props;
    return `practice_${name}.${await ring(this.env).sign('vault', name)}`;
  }
}
/** A key is good when this vault gave it. A missing SEED opens nothing. */
async function isOurs(env: Env, authorization: string | null): Promise<boolean> {
  const [, name, mark] = /^Bearer practice_([\w-]{1,100})\.(v\d+\.[\w-]+)$/.exec(authorization ?? '') ?? [];
  try { return Boolean(name && mark) && await ring(env).verify('vault', name!, mark!); } catch { return false; }
}
/** The practice office records the call before any delay so a timeout can follow a successful send. */
const post = async (request: Request, env: Env): Promise<Response> => {
  if (!(await isOurs(env, request.headers.get('authorization')))) return Response.json({ statusCode: 401, name: 'restricted_api_key', message: 'This API key is not valid.' }, { status: 401 });
  if (request.method !== 'POST') return Response.json({ statusCode: 405, name: 'method_not_allowed', message: 'Send a letter with POST.' }, { status: 405 });
  const body = await readText(request, MOST), { said, wait, headers } = unwrap(await office(env).arrive(OFFICE, body, request.headers.get('idempotency-key') ?? '', await sha256(body)));
  if (wait) await new Promise((go) => setTimeout(go, wait * 1000));
  return new Response(JSON.stringify(said.body), { status: said.status, headers });
};

export interface LettersDoor {
  /** The letters that « left », to one address or to anybody, since a time. */
  read(asked: { address?: string; since?: number }, number?: string): Answer<LetterKept[]>;
  /** Every call that asked for a letter, those that failed too. */
  calls(asked: { since?: number }, number?: string): Answer<CallKept[]>;
  /** How the mail service answers from now on. What is not given is as usual. */
  behave(asked: Partial<Manner>, number?: string): Answer<Manner>;
  /** How the portal answers from now on, and what it shows: a JSON of the shape `Samples`. */
  portal(asked: { way?: Way; samples?: string; fresh?: true }, number?: string): Answer<Way>;
}
/** Only the hand of the tools reads the letters. No deployed Worker has this name. */
export const CALLERS = { hand: { may: ['read', 'calls', 'behave', 'portal'] } } as const satisfies Callers<LettersDoor>;
const asked = gate('Letters', CALLERS);
/** With no SEED, nobody reads a letter either. */
const seeded = async (env: Env) => { try { await ring(env).sign('letters', 'open'); } catch { throw new Refused('CLOSED'); } };
const since = (f: Fields) => (f.given('since') ? f.whole('since', 0, 9e12) : 0);
/** The practice tools use Letters to inspect mail and set how the mail service and portal respond. */
export class Letters extends WorkerEntrypoint<Env> implements LettersDoor {
  read(given: { address?: string; since?: number }, number?: string) {
    return asked(this.ctx.props, 'read', number, async () => { await seeded(this.env); const f = new Fields(given);
      return unwrap(await office(this.env).letters(OFFICE, f.text('address', 320), since(f))); });
  }
  calls(given: { since?: number }, number?: string) {
    return asked(this.ctx.props, 'calls', number, async () => { await seeded(this.env); return unwrap(await office(this.env).calls(OFFICE, since(new Fields(given)))); });
  }
  portal(given: { way?: Way; samples?: string; fresh?: true }, number?: string) {
    return asked(this.ctx.props, 'portal', number, async () => { await seeded(this.env); const f = new Fields(given);
      return unwrap(await this.env.POST_OFFICE.getByName(BALLOT).set(BALLOT, f.given('way') ? f.oneOf('way', WAYS) : 'usual', f.text('samples', 1_500_000), f.given('fresh'))); });
  }
  behave(given: Partial<Manner>, number?: string) {
    return asked(this.ctx.props, 'behave', number, async () => {
      await seeded(this.env);
      const f = new Fields(given), mode = f.given('mode') ? f.oneOf('mode', MODES) : USUAL.mode, slow = mode === 'slow' ? 3 : mode === 'silent' || mode === 'lost' ? 60 : 0;
      return unwrap(await office(this.env).behave(OFFICE, {
        mode, seconds: f.given('seconds') ? f.whole('seconds', 0, 600) : slow, times: f.given('times') ? f.whole('times', 0, 10_000) : 0,
        address: f.text('address', 320), quota: f.given('quota') ? f.oneOf('quota', [true, false]) : false,
      }));
    });
  }
}

export default { fetch: (request, env) => standIn([{ host: 'api.resend.com', path: '/emails', answer: (r) => post(r, env) }])(request) } satisfies ExportedHandler<Env>;
