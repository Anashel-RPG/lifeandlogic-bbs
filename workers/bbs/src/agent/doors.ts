// follows: door, binding, apart
// The agent and folder routes read saved keys from the member's object. None of the three folders takes a key from the page. The object also asks the portal to undo unfinished connections.
import { id as idOf, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import { dress } from '#hub-core/page/headers';
import { CONFERENCE, conferenceAt, FOLDER, from, personAt } from '../ask';
import { json } from '../json';
import { operator } from '../ops/gate';
import { MARKS, type AgentBack, type Marked, type MarkDone, type MarkFile, type PortalView, type Shelf } from '../shapes/agent';
import type { Num } from '../shapes/base';
import type { Kept } from './person';
import { isSilent, isWhy, mark, mineOf, portal, shownIn } from './portal';

type Env = Cloudflare.Env;
const MEMBER = { class: 'person', right: 'member' } as const, SMALL = 8000;
const FILE = /[a-z0-9-]{2,40}/, NONCE = /[\w-]{16,64}/, CODE = /[\w.-]{8,2000}/,
  /** A picture or a sound by the print of its content, the picture of an idea, or a file of the projector's room. */
  MEDIA = /(?:[a-z]{1,8}|rp-[a-z0-9]{4,40}\/[a-z]{1,20}\/[a-z-]{1,20})\/[\w-]{1,80}(?:\.[a-z0-9]{2,5})?/;

const print = async (text: string): Promise<string> =>
  btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const secret = (): string => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');

/** What a folder shows, for somebody who may read this BBS. Its conference says both, at each request. */
async function shelfOf({ request, env, who }: Asked<Env>, id: string, folder: string): Promise<Shelf> {
  const staff = await operator(request, env);
  return from(() => conferenceAt(env, id).shelf(id, who.account, folder, staff));
}
async function shelfAt(asked: Asked<Env>): Promise<{ readonly id: string; readonly folder: string; readonly shelf: Shelf }> {
  const id = idOf(asked.params.id, CONFERENCE), folder = idOf(asked.params.folder, FOLDER);
  return { id, folder, shelf: await shelfOf(asked, id, folder) };
}
/** The portal says that this connection is over: the key leaves here, if it is still that one. */
async function whileAgent<T>(env: Env, num: Num, handle: string, work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (e) {
    if (isWhy(e, 'agent')) await from(() => personAt(env, num).agentLeave(num, handle));
    throw e;
  }
}
async function castFor(env: Env, num: Num, handle: string, shelf: Shelf, what: MarkFile): Promise<MarkDone> { return whileAgent(env, num, handle, () => mark(env, handle, shelf, what)); }

/** The vote that was pressed before the agent was there. A silence says that it may be counted, and the page then asks what the portal has. */
async function waited(asked: Asked<Env>, { agent, vote }: Kept): Promise<AgentBack> {
  const { env, who: { account } } = asked, said = (cast: AgentBack['cast']): AgentBack => ({ since: agent.since, back: agent.back, cast });
  if (!vote) return said('none');
  const { id, folder, file, mark: way, nonce } = vote;
  try { await castFor(env, account, agent.handle, await shelfOf(asked, id, folder), { file, mark: way, nonce }); } catch (e) {
    if (isSilent(e)) return said('unsure');
    if (!(e instanceof Refused)) throw e;
    await from(() => personAt(env, account).agentVoted(account, nonce));
    return said(e.why === 'terms' ? 'terms' : 'refused');
  }
  await from(() => personAt(env, account).agentVoted(account, nonce));
  return said('done');
}

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'video/mp4', 'application/json'], DAY = 86_400;
/** A picture or a sound of the portal. The film's own parts have a name that never changes. The picture of an idea is kept by nobody: the BBS decides at each request who opens it. */
async function media(asked: Asked<Env>): Promise<Response> {
  const { request, env, url } = asked, name = idOf(url.pathname.split('/').slice(5).join('/'), MEDIA);
  await shelfAt(asked);
  const range = request.headers.get('range') ?? '', w = Number(url.searchParams.get('w'));
  const { body, type, size, part } = await portal(env, (p) => p.media(name, { ...(range.length <= 60 && { range }), ...(Number.isInteger(w) && w > 0 && { w }) }), 15);
  const headers = new Headers({ 'content-type': TYPES.includes(type) ? type : 'application/octet-stream' }), path = url.pathname, idea = name.startsWith('idea/');
  if (size !== undefined) headers.set('content-length', String(part ? part[1] - part[0] + 1 : size));
  if (!idea) headers.set('accept-ranges', 'bytes');
  if (part) headers.set('content-range', `bytes ${part[0]}-${part[1]}/${size}`);
  const out = dress(new Response(body, { status: part ? 206 : 200, headers }), [{ path, kind: 'upload' }], path, { name: name.split('/').at(-1)! });
  // The projector reads the plan of its room as JSON, and « upload » knows no such type.
  if (type === 'application/json') out.headers.set('content-type', type);
  if (!idea) out.headers.set('cache-control', `private, max-age=${DAY}, no-transform`);
  return out;
}

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  json('POST /api/agent/connect', { ...MEMBER, count: 'agent' }, async (asked) => {
    const { request, env, who: { account, person = '' } } = asked, f = await readSmall(request, SMALL);
    const id = f.match('id', CONFERENCE), folder = f.match('folder', FOLDER), file = f.given('file') ? f.match('file', FILE) : '', way = f.given('mark') ? f.oneOf('mark', MARKS) : null;
    if (way === 'down' || (way && !file)) throw new Refused('BAD_REQUEST', 'mark');
    if (!env.PORTAL || !env.PORTAL_PAGE) throw new Refused('CLOSED', 'portal');
    await shelfOf(asked, id, folder);
    const proof = secret(), to = new URL(env.PORTAL_PAGE);
    await from(() => personAt(env, account).agentAsk(account, person, proof, { id, folder, file }, way as Marked | null, crypto.randomUUID()));
    to.searchParams.set('c', await print(proof));
    return { to: to.href };
  }),
  json('POST /api/agent/finish', { ...MEMBER, count: 'agent' }, async (asked) => {
    const { request, env, who: { account, person = '' } } = asked, me = personAt(env, account), code = (await readSmall(request, SMALL)).match('code', /no|[\w.-]{8,2000}/);
    if (code === 'no' || !CODE.test(code)) {
      const back = await from(() => me.agentStop(account, person)), agent = await from(() => me.agentOf(account));
      return { since: agent?.since ?? null, back, cast: 'none' };
    }
    const came = await from(() => me.agentCame(account, person, code));
    if ('agent' in came) return waited(asked, came);
    let handle: string;
    try { ({ handle } = await portal(env, (p) => p.finish(code, came.proof))); } catch (e) {
      // The portal said no, so nothing stands over there. A silence says nothing: the same code asks again, or the member's own object undoes it.
      if (!isSilent(e)) await from(() => me.agentStop(account, person));
      throw e;
    }
    try { return await waited(asked, await from(() => me.agentKeep(account, person, code, handle))); } catch (e) {
      // An account that is ending takes no key. Its own end asks for it once more, and this is the short way.
      if (e instanceof Refused && e.word === 'NOT_FOUND') await portal(env, (p) => p.unlink(handle)).catch((why: unknown) => { failed('NEIGHBOUR_SILENT', why, { kind: 'portal' }); });
      throw e;
    }
  }),
  json('POST /api/agent/disconnect', MEMBER, async ({ env, who: { account } }) => { await from(() => personAt(env, account).agentLeave(account)); return { since: null }; }),
  json('GET /api/agent', MEMBER, async ({ env, who: { account } }) => ({ since: (await from(() => personAt(env, account).agentOf(account)))?.since ?? null })),

  json('GET /api/portal/:id/:folder', MEMBER, async (asked): Promise<PortalView> => {
    const { env, who: { account } } = asked, { id, folder, shelf } = await shelfAt(asked);
    const [{ room, files }, agent] = await Promise.all([shownIn(env, shelf), from(() => personAt(env, account).agentOf(account))]);
    const seen = { shelf, at: `/files/portal/${id}/${folder}/`, room, files };
    if (!agent) return { ...seen, agent: null, mine: null, terms: true };
    try { return { ...seen, agent: agent.since, ...await whileAgent(env, account, agent.handle, () => mineOf(env, agent.handle)) }; } catch (e) {
      if (isWhy(e, 'agent')) return { ...seen, agent: null, mine: null, terms: true };
      if (e instanceof Refused) return { ...seen, agent: agent.since, mine: null, terms: true };
      throw e;
    }
  }),
  json('POST /api/portal/:id/:folder/mark', { ...MEMBER, count: 'vote' }, async (asked) => {
    const { request, env, who: { account } } = asked, f = await readSmall(request, SMALL), what = { file: f.match('file', FILE), mark: f.oneOf('mark', MARKS), nonce: f.match('nonce', NONCE) };
    const { shelf } = await shelfAt(asked), agent = await from(() => personAt(env, account).agentOf(account));
    if (!agent) throw new Refused('CLOSED', 'agent');
    return castFor(env, account, agent.handle, shelf, what);
  }),
  { ...MEMBER, method: 'GET', path: '/files/portal/:id/:folder/*', release: 1, run: media },
];
