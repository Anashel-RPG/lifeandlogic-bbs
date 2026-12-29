// follows: proof, door
// Invented people who sign in as a browser does: the request, the letter that arrives, the click.
import { createExecutionContext, runInDurableObject, waitOnExecutionContext } from 'cloudflare:test';
import { vi } from 'vitest';
import { findPerson, indexOf } from '#hub-core/vault/person';
import { BOARD, personAt } from '../../workers/bbs/src/ask';
import { Board, Directory, Watch } from '../../workers/bbs/src/index';
import { lettersOf } from '../../workers/bbs/src/sign/counts';
import type { Person } from '../../workers/bbs/src/index';
import { call, env, HOST, letters, ringNow, type Env } from '../kit';

export const MINUTE = 60_000;
export interface Mine { id: string; name: string; standing: string; operator: boolean; look: string; session: string; suspended?: unknown }
interface Seen { board: { signUps: boolean }; me: Mine | null }
export interface How { readonly ip?: string; readonly cf?: object; readonly headers?: Record<string, string>; readonly more?: Partial<Env>; readonly wait?: boolean; readonly method?: string }
export const network = (): string => `2001:db8:${crypto.randomUUID().slice(0, 4)}:${crypto.randomUUID().slice(0, 4)}::1`;
export const someone = (): string => `m${crypto.randomUUID().slice(0, 8)}@example.com`;
/** A mail filter of a large company, as the platform describes it. */
export const ROBOT = { asn: 8075 };

/** One browser: its network, and the cookies that it keeps. */
export function browser(ip = network(), agent = 'Mozilla/5.0 (X11; Linux x86_64)') {
  const jar = new Map<string, string>();
  const keep = (answer: Response): Response => {
    for (const one of answer.headers.getSetCookie()) {
      const [pair = ''] = one.split(';'), at = pair.indexOf('='), value = pair.slice(at + 1);
      if (value) jar.set(pair.slice(0, at), value); else jar.delete(pair.slice(0, at));
    }
    return answer;
  };
  async function go(path: string, body?: unknown, { ip: from = ip, cf, headers, more, wait = true, method }: How = {}): Promise<Response> {
    const ctx = createExecutionContext(), cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    const init = { method: method ?? (body === undefined ? 'GET' : 'POST'), ...(body === undefined ? {} : { body: JSON.stringify(body) }), ...(cf ? { cf } : {}),
      headers: { origin: HOST, 'cf-connecting-ip': from, 'user-agent': agent, ...(cookie ? { cookie } : {}), ...headers } };
    const answer = await call(new Request(HOST + path, init as RequestInit), { ...env, ...more }, ctx);
    if (wait) await waitOnExecutionContext(ctx);
    return keep(answer);
  }
  return {
    jar, go,
    ask: (email: string, how?: How & { lang?: string; next?: string }) => go('/sign-in/ask', { email, lang: how?.lang ?? 'en', next: how?.next ?? '/' }, how),
    click: (link: string, how?: How) => go('/sign-in', { link: link.split('#')[1] ?? link }, how),
    join: (name: string, more: object = {}, how?: How) => go('/api/join', { name, listed: true, online: false, sixteen: true, rules: true, lang: 'en', zone: 'America/Toronto', ...more }, how),
    hello: async (how?: How) => (await go('/api/hello', undefined, how)).json<Seen>(),
  };
}
export type Browser = ReturnType<typeof browser>;

/** The number behind an address, or null. It asks the same index as the sign-in, and writes nothing. */
export async function numOf(address: string): Promise<string | null> {
  const prints = await env.SEAL.prints({ client: BOARD, kind: 'email', value: address }) as string[];
  return findPerson(prints, indexOf(env.PRINTS, BOARD));
}
export const home = (num: string) => (): DurableObjectStub<Person> => personAt(env, num);
export const lettersTo = async (address: string) => (await letters()).filter((one) => one.to.includes(address));
export const linkIn = (letter: { text?: string }): string => /https:\S+#\S+/.exec(letter.text ?? '')![0];
/** Lets what this member owes leave now. */
export const deliver = async (num: string): Promise<void> => { await ringNow(home(num)); };
/** A step that the test stands on. When it fails, the test says which one and why. */
async function well(what: string, answer: Response): Promise<void> {
  if (answer.status !== 200) throw new Error(`${what}: ${answer.status} ${await answer.clone().text()}`);
}
/** Asks, lets the letter leave, and gives the link that arrived. */
export async function linkFor(who: Browser, address: string, how?: How & { lang?: string; next?: string }): Promise<string> {
  await well('the request of a link', await who.ask(address, how));
  await deliver((await numOf(address))!);
  return linkIn((await lettersTo(address)).at(-1)!);
}
/** A whole arrival: the link, the click, the name. */
export async function arrive(name: string, address = someone(), who = browser()): Promise<{ who: Browser; num: string; address: string }> {
  await well('the click', await who.click(await linkFor(who, address)));
  await well('the name', await who.join(name));
  return { who, num: (await numOf(address))!, address };
}
export const rows = (num: string, table: string): Promise<number> =>
  runInDurableObject(home(num)(), (_, { storage }) => storage.sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`).one().n);

/** Writes that so many letters left today, without sending them: each counter of a thousand, in order. */
export const lettersLeft = (most: number, key = 'all'): Promise<void> => runInDurableObject(env.TRIES.getByName(lettersOf()), (_, { storage }) => {
  for (let part = 0; part * 1000 < most; part++) storage.kv.put(`tries/${key}${part ? `/${part}` : ''}`, Array<number>(Math.min(1000, most - part * 1000)).fill(Date.now() + 86_400_000));
});

export const OPEN: Partial<Env> = { OPENING: 'open' };
/** The neighbours that this area asks, played: the board's face, the Directory that claims a name, the watch that calls the operator. */
export function neighbours() {
  Object.assign(env, OPEN);
  vi.spyOn(Board.prototype, 'face').mockReturnValue({ v: 1, name: 'A board', signUps: true, contact: 'https://bbs.example.com/contact', notice: null } as never);
  const names = new Map<string, string>();
  const claim = vi.spyOn(Directory.prototype, 'claim').mockImplementation((_, num, name) => {
    const has = names.get(name.toLowerCase());
    if (has && has !== num) return { refused: 'CHANGED', why: 'taken' };
    for (const [old, who] of names) if (who === num) names.delete(old);
    names.set(name.toLowerCase(), num);
    return true;
  });
  const called: { code: string; subject: string }[] = [];
  vi.spyOn(Watch.prototype, 'report').mockImplementation((_, alert) => { called.push(alert); return true; });
  return { claim, called };
}
