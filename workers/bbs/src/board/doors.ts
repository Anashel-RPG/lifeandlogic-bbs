// follows: door, edge
import type { Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { reader, session } from '../gates';
import { treeCopy } from './copies';
import { openLobby } from './lobby';

type Env = Cloudflare.Env;
/** The version that a page heard on its line. Anything else counts as none. */
const heard = (text: string | null): number => (text && /^\d{1,12}$/.test(text) ? Number(text) : 0);

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  // `Tree` of shapes/conf.ts, from the edge copy as it is: thousands of pages ask for it after one word. A member has the whole tree. A visitor has the conferences
  // that a visitor may read, and the open rooms with how many people are in each one.
  { method: 'GET', path: '/api/desk/board', class: 'open', release: 1, run: async ({ request, env, ctx, url }) => {
    const [copy, num] = await Promise.all([treeCopy(ctx, env, heard(url.searchParams.get('v'))), reader(request, env)]);
    return new Response(num ? copy.all : copy.open, { headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' } });
  } },
  // What concerns the whole board: shapes/lines.ts, `LobbySays`.
  { method: 'GET', path: '/api/lobby', class: 'person', right: 'member', release: 1, run: async ({ request, env, who }) => {
    const held = await session.read(request, env);
    if (!held) throw new Refused('SIGN_IN');
    return openLobby(env, request, who.account, held.session);
  } },
];
