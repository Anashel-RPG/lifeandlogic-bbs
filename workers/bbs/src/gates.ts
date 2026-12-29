// follows: door, vault
// Who is there. Only `person` says it, and `staff` of ops/gate.ts for the operators. Each one closes when a secret or a neighbour is missing.
import { readBytes } from '#hub-core/door/input';
import type { Who } from '#hub-core/door/list';
import { sessionDoor } from '#hub-core/session/person';
import { secretRing, type Ring } from '#hub-core/vault/ring';
import { personAt } from './ask';
import type { Seen } from './sign/person';
import type { Num, Standing } from './shapes/base';

type Env = Cloudflare.Env;
export const ringOf = (env: Env): Ring => secretRing('ll-bbs', { 1: env.SESSION_SECRET_1 }, 1);
/** The cookie of a member, and its way to their object. */
export const session = sessionDoor<Env, Seen>({ cookie: '__Host-session', ring: ringOf, home: (env, num) => personAt(env, num) });

/** What each standing opens. A member who is leaving, or who is gone, has nothing: their session is over. */
const RIGHTS: Readonly<Record<Standing, readonly string[]>> = { new: ['self', 'join'], member: ['self', 'member'], suspended: ['self'], leaving: [] };

/** More than any text of a page. The part of a file is larger, and its door asks for the rights again once it has arrived. */
const WORDS = 2_000_000;

export async function person(request: Request, env: Env): Promise<Who | null> {
  // A body that is sent slowly has the rights of its last byte: it arrives whole before anybody looks who sends it. A door that asks a second time has read it already.
  if (request.body && !request.bodyUsed && Number(request.headers.get('content-length') ?? 0) <= WORDS) await readBytes(request.clone() as Request, WORDS).catch(() => undefined);
  const held = await session.read(request, env), rights = held ? RIGHTS[held.session.standing] : [];
  return held && rights?.length ? { account: held.person, person: held.session.id, rights } : null;
}
/** The member who asks, or null for a visitor. For the pages that everybody may read. A suspended member reads like a visitor. */
export async function reader(request: Request, env: Env): Promise<Num | null> {
  const who = await person(request, env);
  return who?.rights.includes('member') ? who.account : null;
}
