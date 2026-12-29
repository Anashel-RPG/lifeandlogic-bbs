// follows: door, quiet
// The ways in of the chat. A door says who calls, and the room itself says who may enter.
import { Refused } from '#hub-core/door/refusal';
import { Fields, id, queryOf, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { openLine } from '#hub-core/object/lines';
import { HEADERS } from '#hub-core/page/request';
import { isPerson } from '#hub-core/vault/person';
import { sha256 } from '#hub-core/vault/ring';
import { from, newId, personAt, ROOM, roomAt } from '../ask';
import { session } from '../gates';
import { json } from '../json';
import { operator } from '../ops/gate';
import type { Num, PersonRef } from '../shapes/base';
import type { RoomRow } from '../shapes/conf';
import type { Place } from './room';
import { TALK } from './rule';

type Env = Cloudflare.Env;
const MEMBER = { class: 'person', right: 'member' } as const, SMALL = 16_000, LAST = Number.MAX_SAFE_INTEGER, INVITATION = /[\w-]{8,64}/, SAID = /[\w-]{8,64}/;

/** The member who calls, with the session of this request. The gate has already asked: this gives the same answer again and asks nobody. */
async function here(request: Request, env: Env): Promise<{ readonly who: PersonRef & { readonly id: Num }; readonly session: string; readonly ends: number }> {
  const held = await session.read(request, env);
  if (!held) throw new Refused('SIGN_IN');
  return { who: { id: held.person, name: held.session.name }, session: held.session.id, ends: held.session.ends };
}
const roomOf = ({ params }: Asked<Env>): string => id(params.id, ROOM);
/** The number of a member that a page gives. One that is badly written is somebody who does not exist. */
function memberIn(fields: Fields, name: string): Num {
  const num = fields.text(name, 64);
  if (!isPerson(num)) throw new Refused('NOT_FOUND');
  return num;
}
/** Asks the person first. What each one leaves at the other's is written before the invitation. */
async function invitable(env: Env, who: Num, by: Num, room: string): Promise<void> {
  if (who === by) throw new Refused('CHANGED', 'who');
  await from(() => personAt(env, who).invitable(who, by, room));
  await from(() => personAt(env, by).went(by, 'person', who));
}
/** The same press sent twice makes one room. */
async function numberOf(request: Request, num: Num): Promise<string> {
  const once = request.headers.get(HEADERS.once) ?? '';
  return /^[\w-]{16,64}$/.test(once) ? `r-${(await sha256(`${num} room ${once}`)).slice(0, 20)}` : newId('r');
}

export const lines: readonly Line<Env>[] = [
  json('GET /api/rooms', MEMBER, async ({ env, who: { account } }) => {
    const rows = await Promise.all((await from(() => personAt(env, account).chats(account))).map(async (room): Promise<RoomRow | null> => {
      try { return await from(() => roomAt(env, room).row(room, account)); } catch (e) {
        if (!(e instanceof Refused && e.word === 'NOT_FOUND')) throw e;
        await from(() => personAt(env, account).quits(account, room)); // the room is over
        return null;
      }
    }));
    return { rows: rows.filter((row) => row !== null), next: null };
  }),

  json('POST /api/rooms', { ...MEMBER, count: 'make-room' }, async ({ request, env }) => {
    const { who, session: own } = await here(request, env), fields = await readSmall(request, SMALL), name = fields.text('name', TALK.name).replace(/\s+/g, ' ');
    if (!name) throw new Refused('BAD_REQUEST', 'empty');
    const hidden = fields.oneOf('hidden', [true, false]), about = fields.text('about', TALK.about), room = await numberOf(request, who.id);
    const guests = [...new Set(fields.each('invite', (list, at) => memberIn(list, at)))];
    if (guests.length > TALK.guests) throw new Refused('CHANGED', 'full');
    // Nothing is made when one of them cannot be invited: the person chooses again.
    for (const guest of guests) await invitable(env, guest, who.id, room);
    await from(() => personAt(env, who.id).speaks(who.id, own));
    await from(() => personAt(env, who.id).makes(who.id, room, hidden));
    const made = await from(() => roomAt(env, room).open(room, who, { name, about, hidden }));
    for (const guest of guests) await from(() => roomAt(env, room).invite(room, who, guest));
    return made;
  }),

  json('GET /api/rooms/:id', MEMBER, async (asked) => {
    const room = roomOf(asked), fields = queryOf(asked.url), { env, who: { account } } = asked;
    const ask = { ...(fields.given('after') && { after: fields.whole('after', 0, LAST) }), ...(fields.given('before') && { before: fields.whole('before', 0, LAST) }) };
    return from(() => roomAt(env, room).view(room, account, ask));
  }),

  json('POST /api/rooms/:id/lines', { ...MEMBER, count: 'say' }, async (asked) => {
    const room = roomOf(asked), { request, env } = asked, { who, session: own } = await here(request, env), fields = await readSmall(request, SMALL);
    const line = { id: fields.match('id', SAID), text: fields.text('text', TALK.text) };
    if (!line.text) throw new Refused('BAD_REQUEST', 'empty');
    await from(() => personAt(env, who.id).talks(who.id, room, own));
    return from(() => roomAt(env, room).say(room, who, line));
  }),

  json('POST /api/rooms/:id/invite', { ...MEMBER, count: 'invite' }, async (asked) => {
    const room = roomOf(asked), { request, env } = asked, { who, session: own } = await here(request, env), guest = memberIn(await readSmall(request, SMALL), 'person');
    await from(() => roomAt(env, room).may(room, who.id)); // a stranger learns nothing, of the room or of the person
    await invitable(env, guest, who.id, room);
    await from(() => personAt(env, who.id).talks(who.id, room, own));
    await from(() => roomAt(env, room).invite(room, who, guest));
    return { ok: true };
  }),

  json('POST /api/rooms/:id/leave', MEMBER, async (asked) => {
    const room = roomOf(asked), { env, who: { account } } = asked;
    await from(() => roomAt(env, room).leave(room, account));
    await from(() => personAt(env, account).quits(account, room));
    return { ok: true };
  }),

  json('DELETE /api/rooms/:id', MEMBER, async (asked) => {
    const room = roomOf(asked), { request, env, who: { account } } = asked, staff = await operator(request, env);
    await from(() => roomAt(env, room).end(room, account, staff));
    return { ok: true };
  }),

  json('GET /api/invitations', MEMBER, async ({ env, who: { account } }) => ({ rows: await from(() => personAt(env, account).invitations(account)), next: null })),

  json('POST /api/invitations/:id', MEMBER, async ({ request, env, params, who: { account } }) => {
    const one = id(params.id, INVITATION), yes = (await readSmall(request, SMALL)).oneOf('yes', [true, false]);
    return from(() => personAt(env, account).answer(account, one, yes));
  }),

  { method: 'GET', path: '/api/rooms/:id/line', ...MEMBER, release: 1, run: async (asked) => {
    const room = roomOf(asked), { request, env, url } = asked, { who, session: own, ends } = await here(request, env);
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') throw new Refused('BAD_REQUEST');
    await from(() => roomAt(env, room).may(room, who.id));
    const { unseen } = await from(() => personAt(env, who.id).enters(who.id, room, own));
    const seat: Place = { account: room, person: who.id, rights: [], until: ends, name: who.name, session: own, unseen }, to = new URL(url);
    // The library carries one number, the last thing that the page holds. For a room it is `after`, the last line.
    to.searchParams.set('at', url.searchParams.get('after') ?? '');
    const opened = await openLine(roomAt(env, room), new Request(to, request), seat);
    // A session that ended meanwhile told the room to close this line before it was open. Nobody would close it later.
    try { await from(() => personAt(env, who.id).speaks(who.id, own)); } catch (e) { await from(() => roomAt(env, room).close(room, who.id, own)); throw e; }
    return opened;
  } },
];
