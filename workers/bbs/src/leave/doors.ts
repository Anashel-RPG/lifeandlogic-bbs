// follows: door, vault, need
import { id, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import { dress } from '#hub-core/page/headers';
import { signedInWithin } from '#hub-core/session/person';
import { from, personAt } from '../ask';
import { session } from '../gates';
import { json } from '../json';
import type { Out } from '../shapes/doors';
import type { ReceiptView } from '../shapes/leave';
import type { Pieces } from './copy';
import { RECEIPT, receiptKey } from './receipt';

type Env = Cloudflare.Env;
/** A suspended member keeps their copy and their way out. */
const SELF = { class: 'person', right: 'self' } as const;
const HOURS = 12;

/** The two acts that a forgotten screen must not do ask for a sign-in of today. `why` is « recent »: the page offers a new link. */
async function recent({ request, env }: Asked<Env>): Promise<void> {
  const held = await session.read(request, env);
  if (!held) throw new Refused('SIGN_IN');
  if (!signedInWithin(held.session.signedIn, HOURS)) throw new Refused('CLOSED', 'recent');
}

/** The pieces, one after the other, as one file of a known size. */
function joined(bucket: R2Bucket, { size, pieces }: Pieces): { readonly body: ReadableStream; readonly sent: Promise<void> } {
  const { readable, writable } = new FixedLengthStream(size);
  const send = async (): Promise<void> => {
    try {
      for (const { key } of pieces) {
        const piece = await bucket.get(key);
        if (!piece) throw new Error('a piece of the copy is gone');
        await piece.body.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (e) {
      // The reader closed the page, or a piece is missing: the browser says that the download was cut.
      await writable.abort(e).catch(() => undefined);
      throw e;
    }
  };
  return { body: readable, sent: send() };
}
async function download(asked: Asked<Env>): Promise<Response> {
  await recent(asked);
  const { request, env, ctx, params, who } = asked, part = id(params.part, /[a-f0-9-]{36}/), pieces = await from(() => personAt(env, who.account).copyPieces(who.account, part));
  const name = `${env.BOARD.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()}-${new Date(pieces.at).toISOString().slice(0, 10)}.zip`;
  const path = `/files/export/${part}`, length = { 'content-length': String(pieces.size) };
  // A file of a person, so it is a download that runs nothing. The one exit of the library writes every header but its length.
  const answer = (body: ReadableStream | null): Response => dress(new Response(body, { headers: length }), [{ path, kind: 'upload' }], path, { name });
  if (request.method === 'HEAD') return answer(null);
  const { body, sent } = joined(env.FILES, pieces);
  ctx.waitUntil(sent.catch((e: unknown) => { failed('STORE_FAILED', e, { kind: 'account-copy' }); }));
  return answer(body);
}

/** The end of the account. The browser loses its cookie in the same answer, because the cookie holds the number of the member. */
async function leave(asked: Asked<Env>): Promise<Response> {
  const { request, env, who } = asked, sure = (await readSmall(request, 4_000)).text('sure', 200);
  await recent(asked);
  const paper = await from(() => personAt(env, who.account).leave(who.account, sure), 20) satisfies Out<'POST /api/leave'>;
  // Every session is over already. A request with no cookie has none to end, and the answer empties the cookie.
  return session.signOut(new Request(request.url), env, Response.json(paper, { headers: { 'cache-control': 'private, no-store' } }));
}

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  json('GET /api/export', SELF, ({ env, who }) => from(() => personAt(env, who.account).copyView(who.account))),
  json('POST /api/export', SELF, ({ env, who }) => from(() => personAt(env, who.account).askCopy(who.account))),
  { method: 'POST', path: '/api/leave', ...SELF, release: 1, run: leave },
  json('GET /api/receipts/:number', { class: 'open' }, async ({ env, params }) => {
    const paper = await env.FILES.get(receiptKey(id(params.number, RECEIPT)));
    if (!paper) throw new Refused('NOT_FOUND');
    return paper.json<ReceiptView>();
  }),
  { method: 'GET', path: '/files/export/:part', ...SELF, release: 1, run: download },
];
