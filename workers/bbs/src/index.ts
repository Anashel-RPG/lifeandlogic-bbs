// follows: door, owner, quiet
import { counter } from '#hub-core/door/count';
import { doors, type Line } from '#hub-core/door/list';
import { exit, leave as leaving } from '#hub-core/door/refusal';
import { servePage } from '#hub-core/page/files';
import { dress } from '#hub-core/page/headers';
import { health } from '#hub-core/release/version';
import { Closed } from '#hub-core/vault/ring';
import { lines as agent } from './agent/doors';
import { lines as board } from './board/doors';
import { lines as chat } from './chat/doors';
import { lines as conf } from './conf/doors';
import { lines as homes } from './conf/homes';
import { lines as dates } from './dates/doors';
import { lines as desk } from './desk/doors';
import { lines as files } from './files/doors';
import { person, ringOf } from './gates';
import { lines as leave } from './leave/doors';
import { lines as mail } from './mail/doors';
import { told } from './meter';
import { lines as ops } from './ops/doors';
import { staff } from './ops/gate';
import { unwell } from './ops/signs';
import { APP, PAGES } from './pages';
import { lines as people } from './people/doors';
import { held } from './policy';
import { refused } from './public/countries';
import { lines as open } from './public/doors';
import { lines as search } from './search/doors';
import { lines as sign } from './sign/doors';

/** The eleven classes, each one with the count of its rows. */
export { Access, Board, Conference, Desk, Directory, Index, Person, PrintIndex, Room, Tries, Watch } from './metered';
type Env = Cloudflare.Env;

const HEALTH: Line<Env> = { method: 'GET', path: '/health', class: 'open', release: 1, run: ({ env }) => health(env, 'll-bbs') };
/** A member has one count for each door, however many browsers they sign in from. */
const counted = counter<Env>({ tries: (env) => env.TRIES, limits: (env) => env.LIMITS.doors, ring: ringOf, closesForAll: [] });
const TABLE = [HEALTH, ...sign, ...desk, ...people, ...mail, ...conf, ...homes, ...agent, ...chat, ...dates, ...files, ...search, ...ops, ...leave, ...board, ...open];

/** doors.txt lists these routes and their classes. After the initial checks, an unmatched route returns 404. Paths outside the registered prefixes go to the page handler. */
export const door = doors<Env>(TABLE, {
  gates: { person, staff }, hosts: (env) => env.HOSTS.split(',').filter(Boolean),
  count: (name, request, env, { account, rights }) => counted(name, request, env, { account, rights }),
});

/** The first part of each address of the table. Everything else is a page, and gets the answer of the pages. */
const FIRST = new Set(door.table.flatMap((line) => (line.class === 'private' ? [] : [line.path.split('/')[1]])));

/** The line of doors.txt that answers, in our words. Nothing that the visitor typed is in it. */
const nameOf = (line: Line<Env> | undefined): string => (line && 'path' in line && 'method' in line ? `${line.method} ${line.path}` : 'none');

/** Without the secret of the sessions or the list of operators, every door of the table is closed, the public pages and /health included. Two values are read, and nobody is asked. */
const hasSecrets = ({ SESSION_SECRET_1, OPERATORS }: Env): boolean => [SESSION_SECRET_1, OPERATORS].every((one) => /[^\s,]/.test(one ?? ''));

/** The board reads the session from a browser cookie. It strips the Authorization header and issues no tokens to scripts. */
function byCookie<R extends Request>(request: R): R {
  if (!request.headers.has('authorization')) return request;
  const same = new Request(request) as R;
  same.headers.delete('authorization');
  return same;
}

export default {
  async fetch(came, env, ctx) {
    const request = byCookie(came), { pathname, host } = new URL(request.url), ours = pathname !== '/' && FIRST.has(pathname.split('/')[1]);
    told(ours ? nameOf(door.lineOf(request, env)) : 'page');
    const no = refused(request);
    if (no) return no;
    if (ours) {
      const answer = hasSecrets(env) ? await door.fetch(request, env, ctx) : leaving(exit(new Closed('a secret of the board is missing')));
      ctx.waitUntil(unwell(env, answer.status));
      return held(answer, host);
    }
    return held(dress(await servePage(request, env.ASSETS, { isApp: (path) => APP.includes(path) }), PAGES, pathname), host);
  },
} satisfies ExportedHandler<Env>;
