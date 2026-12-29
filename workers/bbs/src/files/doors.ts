// follows: door, intake, quiet
import { id as known, queryOf, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { CONFERENCE, conferenceAt, from, personAt } from '../ask';
import { reader } from '../gates';
import type { Stored } from '../inside';
import { json } from '../json';
import { operator } from '../ops/gate';
import { veiled } from '../veil';
import { tidyName } from './kinds';
import { finish, takePart } from './parts';
import { isDownload, serve } from './serve';

type Env = Cloudflare.Env;
const HELD = { class: 'person', right: 'member' } as const;
const ID = /[\w-]{8,64}/, NUM = /p_[a-z0-9]{32}/, ANY = /[\w.:-]{1,80}/, FIGURE = /[1-9]\d{0,8}/;
/** The number of a post, and 0 for the welcome of a BBS. */
const POST = /0|[1-9]\d{0,8}/;

/** A file, for a member whose right `give` asks now. */
const file = (path: string, give: (asked: Asked<Env>, download: boolean) => Promise<Stored>): Line<Env> =>
  ({ ...HELD, method: 'GET', path, release: 1, run: async (asked) => serve(asked.request, asked.env.FILES, await give(asked, isDownload(asked.request))) });

export const lines: readonly Line<Env>[] = [
  json('GET /api/files', HELD, ({ env, who: { account } }) => from(() => personAt(env, account).space(account))),
  json('POST /api/files', { ...HELD, count: 'upload' }, async ({ request, env, who: { account } }) => {
    const f = await readSmall(request, 16_000), start = { id: f.match('id', ID), name: tidyName(f.text('name', 1000)), size: f.whole('size', 0, 1e14) };
    if (!start.size) throw new Refused('BAD_REQUEST', 'empty');
    return from(() => personAt(env, account).start(account, start), 20);
  }),
  json('GET /api/files/:id', HELD, ({ env, params, who: { account } }) => from(() => personAt(env, account).upload(account, known(params.id, ID)))),
  json('PUT /api/files/:id/parts/:n', HELD, ({ request, env, params, who: { account }, still }) =>
    takePart(env, account, known(params.id, ID), Number(known(params.n, FIGURE)), request, still)),
  json('POST /api/files/:id/finish', HELD, ({ env, params, who: { account }, still }) => finish(env, account, known(params.id, ID), still)),
  json('DELETE /api/files/:id', HELD, async ({ env, params, who: { account } }) => ({ ok: await from(() => personAt(env, account).drop(account, known(params.id, ID))) })),

  json('GET /api/conferences/:id/library', { class: 'open' }, async ({ request, env, url, params }) => {
    const id = known(params.id, CONFERENCE), q = queryOf(url), next = q.given('next') ? q.whole('next', 1, 1e9) : null;
    const [num, staff] = await Promise.all([reader(request, env), operator(request, env)]);
    return veiled(num, await from(() => conferenceAt(env, id).library(id, num, next, staff)));
  }),

  file('/files/mail/:letter/:file', ({ env, params, who: { account } }, download) => {
    const letter = known(params.letter, ANY), one = known(params.file, ID);
    return from(() => personAt(env, account).fileOf(account, { letter }, one, download));
  }),
  file('/files/drafts/:draft/:file', ({ env, params, who: { account } }) => {
    const draft = known(params.draft, ANY), one = known(params.file, ID);
    return from(() => personAt(env, account).fileOf(account, { draft }, one, false));
  }),
  file('/files/people/:id/:file', ({ env, params }) => {
    const num = known(params.id, NUM), one = known(params.file, ID);
    return from(() => personAt(env, num).picture(num, one));
  }),
  file('/files/c/:conference/:n/:file', async ({ request, env, params, who: { account } }, download) => {
    const id = known(params.conference, CONFERENCE), n = Number(known(params.n, POST)), one = known(params.file, ID), staff = await operator(request, env);
    return from(() => conferenceAt(env, id).fileOf(id, account, n, one, download, staff));
  }),
];
