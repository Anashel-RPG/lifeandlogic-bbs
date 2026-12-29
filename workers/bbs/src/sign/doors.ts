// follows: door
import { readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { openLine } from '#hub-core/object/lines';
import { from, personAt } from '../ask';
import { person, session } from '../gates';
import { json } from '../json';
import { operator } from '../ops/gate';
import { RELEASE } from '../pages';
import { LANGS } from '../shapes/base';
import type { Hello, Me } from '../shapes/sign';
import { zoneFrom } from './browser';
import { placeOf } from './counts';
import { askLink, faceOf, opens, signIn } from './enter';

type Env = Cloudflare.Env;
const PRIVATE = { 'cache-control': 'private, no-store' }, ID = /[0-9a-f]{64}|others/;

/** Asked by each page that opens. It is also where a session in the last third of its life gets a new end. */
async function hello({ request, env, ctx }: Asked<Env>): Promise<Response> {
  const [who, board] = await Promise.all([person(request, env), faceOf(ctx, env)]);
  let me: Me | null = null;
  if (who?.person) {
    const id = who.person, [mine, runs] = await Promise.all([from(() => personAt(env, who.account).me(who.account, id)), operator(request, env)]);
    me = mine && { ...mine, operator: runs };
  }
  const answer = Response.json({ board, me, release: RELEASE, now: Date.now() } satisfies Hello, { headers: PRIVATE });
  return me ? session.refresh(request, env, answer) : answer;
}

/** The member's own line. It closes with the session that opened it. */
async function line({ request, env }: Asked<Env>): Promise<Response> {
  const held = await session.read(request, env);
  if (!held) throw new Refused('SIGN_IN');
  return openLine(personAt(env, held.person), request, { account: held.person, person: held.session.id, rights: ['member'], until: held.session.ends });
}

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  { method: 'GET', path: '/api/hello', class: 'open', release: 1, run: hello },
  { method: 'POST', path: '/sign-in/ask', class: 'act', count: 'ask-link', release: 1, run: askLink },
  { method: 'POST', path: '/sign-in', class: 'act', count: 'use-link', release: 1, run: signIn },
  json('POST /api/join', { class: 'person', right: 'self', count: 'join' }, async ({ request, env, who }) => {
    const f = await readSmall(request, 4000), num = who.account, id = who.person ?? '';
    const given = {
      name: f.text('name', 200), listed: f.oneOf('listed', [true, false]), online: f.oneOf('online', [true, false]), sixteen: f.oneOf('sixteen', [true, false]), rules: f.oneOf('rules', [true, false]),
      lang: f.oneOf('lang', LANGS), zone: zoneFrom(f.text('zone', 64)),
    };
    const at = { open: await opens(env), place: await placeOf(request, env) };
    return from(() => personAt(env, num).join(num, id, given, at), 10);
  }),
  { method: 'POST', path: '/api/sign-out', class: 'person', right: 'self', release: 1, run: ({ request, env }) => session.signOut(request, env, Response.json({ ok: true }, { headers: PRIVATE })) },
  json('GET /api/sessions', { class: 'person', right: 'member' }, async ({ env, who }) => from(() => personAt(env, who.account).status(who.account, who.person ?? ''))),
  json('POST /api/sessions/end', { class: 'person', right: 'member' }, async ({ request, env, who }) => {
    const which = (await readSmall(request, 1000)).match('id', ID);
    return from(() => personAt(env, who.account).endSessions(who.account, who.person ?? '', which));
  }),
  { method: 'GET', path: '/api/line', class: 'person', right: 'member', release: 1, run: line },
];
