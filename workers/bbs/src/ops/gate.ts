// follows: door, vault
// The operator's door. Two things open it, and both are read at each request: the address is in the secret `OPERATORS` now, and the list `Access` gives the right now.
// A missing secret, an empty one, a list that is silent: closed.
import type { Who } from '#hub-core/door/list';
import { marksOf, rolesNow, type Hold, type Marks } from '#hub-core/session/access';
import { accessAt, BOARD, from } from '../ask';
import { ringOf, session } from '../gates';
import { ROLES } from './access';

type Env = Cloudflare.Env;
const NOBODY: Marks = { person: [], plain: [], domain: [] };

/** The prints of each address of the secret, as it is now. An address that is badly written opens nothing. */
async function named(env: Env): Promise<ReadonlySet<string>> {
  const given = (env.OPERATORS ?? '').split(',').map((one) => one.trim()).filter(Boolean);
  const all = await Promise.all(given.map((one) => marksOf(ringOf(env), BOARD, one, [])));
  return new Set(all.flatMap((marks) => marks?.person ?? []));
}
const isNamed = async (env: Env, marks: Marks): Promise<boolean> => {
  const now = await named(env);
  return marks.person.length > 0 && marks.person.some((print) => now.has(print));
};

/** What these prints open now: the secret names the address, and the list gives it a place. It throws when the list is silent. */
async function rightsNow(env: Env, hold: Hold | null | undefined): Promise<readonly string[]> {
  if (!hold || !(await isNamed(env, hold.marks))) return [];
  const list = accessAt(env), roles = await rolesNow({ read: async (company, one) => list.read(company, one) }, ringOf(env), hold);
  return roles ? ROLES.rightsOf(roles) : [];
}
/** Whether a member is still an operator, for work that was accepted before and is written later, with no request. The caller has checked their standing, and tries again when this throws. */
export const operatorNow = async (env: Env, hold: Hold | null): Promise<boolean> => (await rightsNow(env, hold)).length > 0;

/** Who may sit at the operator's desk. `account` is the member's number, `person` the id of the session. A suspended operator has no desk. */
export async function staff(request: Request, env: Env): Promise<Who | null> {
  const held = await session.read(request, env);
  if (!held || held.session.standing !== 'member') return null;
  const rights = await rightsNow(env, held.session.hold);
  return rights.length ? { account: held.person, person: held.session.id, rights } : null;
}

/**
 * The prints of an address for the list of operators, made while the address is known: at the request of a link.
 * Null when the secret does not name it. The same work for every address, so that the time says nothing.
 */
export async function marksFor(env: Env, address: string): Promise<Marks | null> {
  const marks = (await marksOf(ringOf(env), BOARD, address, [])) ?? NOBODY;
  return (await isNamed(env, marks)) ? marks : null;
}

/** What the session of an operator keeps, asked at the sign-in. Null for everybody else, and for an address that left the secret since the link was asked for. */
export async function holdFor(env: Env, marks: Marks): Promise<Hold | null> {
  return (await isNamed(env, marks)) ? from(() => accessAt(env).enter(BOARD, marks)) : null;
}

/** Whether the caller of an ordinary door is an operator too. A list that cannot be read answers no. */
export const operator = async (request: Request, env: Env): Promise<boolean> => (await staff(request, env).catch(() => null)) !== null;
