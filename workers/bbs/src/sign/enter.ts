// follows: door, quiet, setting
// The two doors of the sign-in: the request of a link, and the click. Every address gets the same answer, before anybody looks for it.
import { readSmall } from '#hub-core/door/input';
import type { Asked } from '#hub-core/door/list';
import { ask } from '#hub-core/door/private';
import { Refused } from '#hub-core/door/refusal';
import { failed, number } from '#hub-core/log';
import { addressOf, linkReady, mailRobot, ownPath, readLink } from '#hub-core/session/link';
import { findPerson, indexOf, visit, type HomeAsks } from '#hub-core/vault/person';
import { BOARD, boardAt, from, patient, personAt } from '../ask';
import { faceNow } from '../board/copies';
import { ringOf, session } from '../gates';
import { holdFor, marksFor } from '../ops/gate';
import { LANGS, type Num } from '../shapes/base';
import type { BoardFace, LinkSent, SignedIn } from '../shapes/sign';
import { giveMark, markOf } from './asked';
import { BARRED } from './barred';
import { appOf, deviceOf } from './browser';
import { lettersMost, mayAsk, watchPlace } from './counts';
import { listPrint } from './named';
import type { Asked as Demand } from './person';

type Env = Cloudflare.Env;
const PRIVATE = { 'cache-control': 'private, no-store' };
/** Milliseconds between the answer and the work for one address. The answer has left by then, so its time says nothing of the address. */
const APART = 300;
/** Milliseconds before each new try of that work, and the time after which no new one begins: the platform stops what follows an answer after 30 seconds. */
const AGAIN = [500, 2000, 6000], LAST = 15_000;

/** What the page shows of the board. When the board is silent, its name is still there, and nobody new comes in. */
export async function faceOf(ctx: ExecutionContext, env: Env): Promise<BoardFace> {
  const more = { ...(env.PORTAL && { portal: { name: env.PORTAL_NAME, home: env.PORTAL_HOME } }), ...(env.DISCORD.startsWith('https://') && { discord: env.DISCORD }) };
  try {
    const { name, signUps, contact, notice } = await faceNow(ctx, env);
    return { name, contact, notice, ...more, signUps: env.OPENING === 'open' && signUps };
  } catch { return { name: env.BOARD, contact: env.CONTACT, notice: null, signUps: false, ...more }; }
}

/** Whether somebody new may take a name now. The board itself is asked: a copy still says « open » for three seconds after the operator closed the sign-ups.
 *  A board that is silent is asked again by the person: it never says « closed » by mistake. */
export const opens = async (env: Env): Promise<boolean> => env.OPENING === 'open' && (await from(() => boardAt(env).face(BOARD))).signUps;

export async function askLink({ request, env, ctx }: Asked<Env>): Promise<Response> {
  // What is missing closes the door to everybody alike, before the address is read.
  lettersMost(env);
  const hosts = env.HOSTS.split(',').filter(Boolean), ring = ringOf(env);
  await linkReady({ page: env.PAGE, hosts, rings: [ring], needs: [env.SEAL, env.PRINTS, env.PEOPLE, env.TRIES, env.ACCESSES, env.OPERATORS] });
  // The seal has a secret of its own, which this Worker cannot see. It is asked with a value that is nobody's, so the answer and its time say nothing of an address.
  const ready = () => ask(async () => env.SEAL.prints({ client: BOARD, kind: 'email', value: 'ready@example.com' }, number()), patient(5), 'seal');
  await ready().catch(async () => { await scheduler.wait(500); return ready(); });
  // Before the address is read, so a place that sends nothing but errors is seen too.
  ctx.waitUntil(watchPlace(request, env).catch((e: unknown) => void failed('UNEXPECTED', e, { kind: 'watch-place' })));
  const f = await readSmall(request, 20_000), address = addressOf(f.match('email', /[^\r\n]{3,320}/));
  if (!address) throw new Refused('BAD_REQUEST', 'email');
  const lang = f.given('lang') ? f.oneOf('lang', LANGS) : 'en', next = ownPath(f.text('next', 2000), env.PAGE);
  const mark = await giveMark(request, ring), { may, again } = await mayAsk(request, env, address), app = appOf(request.headers.get('user-agent'));
  const asked = { next, lang, mark: mark.print, app, once: crypto.randomUUID() };
  if (may) ctx.waitUntil(scheduler.wait(APART).then(() => owe(ctx, env, address, asked)).catch((e: unknown) => void failed('UNEXPECTED', e, { kind: 'ask-link' })));
  return Response.json({ sent: true, again, now: Date.now() } satisfies LinkSent, { headers: { ...PRIVATE, 'set-cookie': mark.cookie } });
}

/** After the answer. An address that may not come in leaves nothing behind: no number, no object, no row. */
async function owe(ctx: ExecutionContext, env: Env, address: string, asked: Omit<Demand, 'marks'>): Promise<void> {
  // The person has already read « sent », so a neighbour that is silent for a moment is asked again. Each try has the same `once`: the member's object owes one letter for all of them.
  const work = async (): Promise<void> => {
    const num = await numberOf(env, address, () => mayCome(ctx, env, address));
    if (!num) return;
    const marks = await marksFor(env, address), listed = await listPrint(env, address);
    await from(() => personAt(env, num).askLink(num, { ...asked, marks }, listed));
  };
  for (let began = Date.now(), tries = 0; ; tries++) {
    try { await work(); return; } catch (e) {
      const wait = AGAIN[tries];
      if (wait === undefined || Date.now() - began > LAST) throw e;
      await scheduler.wait(wait);
    }
  }
}
/** The number behind this address, or a new one when it may come in. Null for everybody else. Asked twice, it gives the same number. */
async function numberOf(env: Env, address: string, come: () => Promise<boolean>): Promise<Num | null> {
  const given = { client: BOARD, kind: 'email', value: address }, index = indexOf(env.PRINTS, BOARD);
  const known = await findPerson(await ask(async () => env.SEAL.prints(given, number()), patient(5), 'seal'), index);
  if (known === BARRED || (!known && !(await come()))) return null;
  return visit({ client: BOARD, seal: env.SEAL, index, home: (person) => homeOf(env, person) }, { kind: 'email', value: address });
}
/** The three questions of the library to a member's object, with the number that the object checks. A shut address opens none. */
function homeOf(env: Env, num: Num): HomeAsks {
  if (num === BARRED) throw new Refused('CLOSED');
  const home = personAt(env, num);
  return {
    expects: async (_, kind, prints, known) => home.expects(num, kind, prints, known),
    keep: async (_, way) => home.keeps(num, way),
    leaves: async (_, prints) => home.leaves(num, prints),
  };
}
/** Somebody new: the board is open to everybody, or this address is in one of the two lists. A list that is missing names nobody. A board that is silent throws, and is asked again. */
async function mayCome(ctx: ExecutionContext, env: Env, address: string): Promise<boolean> {
  const named = [env.OPERATORS, env.INVITED].some((list) => (list ?? '').split(',').some((one) => addressOf(one) === address));
  return named || (env.OPENING === 'open' && (await faceNow(ctx, env)).signUps);
}

/** The browser that brings the link gets the session, and nobody else does. */
export async function signIn({ request, env }: Asked<Env>): Promise<Response> {
  const ring = ringOf(env), given = (await readSmall(request, 2000)).text('link', 300), robot = mailRobot(request) !== null, mark = await markOf(request, ring);
  // A robot that never asked leaves the link whole, and wakes no object.
  if (robot && !mark) throw new Refused('CLOSED');
  const link = await readLink(ring, given);
  if (!link || link.person === BARRED) throw new Refused('SIGN_IN');
  const { person: num, print } = link, held = await session.read(request, env).catch(() => null), before = held?.person === num ? held.session.id : null;
  const made = await session.mint(env, num), device = deviceOf(request.headers.get('user-agent'));
  const { next, fresh, marks } = await from(() => personAt(env, num).enter(num, print, { id: made.id, device, mark, robot, before })).catch((e: unknown) => {
    // An account that ended says the same as a link that is over.
    throw e instanceof Refused && e.word === 'NOT_FOUND' ? new Refused('SIGN_IN') : e;
  });
  // The place of an operator is read once more at each request. When the list is silent now, this session is a member's, and the next sign-in asks again.
  if (marks) await holdFor(env, marks).then((hold) => from(() => personAt(env, num).holds(num, hold))).catch((e: unknown) => void failed('NEIGHBOUR_SILENT', e, { kind: 'access' }));
  // The session of somebody else that this browser held ends too. When its object is silent, it still has its own end.
  if (held && !before) await session.end(request, env).catch(() => undefined);
  return session.keep(request, Response.json({ next, fresh } satisfies SignedIn, { headers: PRIVATE }), made.token);
}
