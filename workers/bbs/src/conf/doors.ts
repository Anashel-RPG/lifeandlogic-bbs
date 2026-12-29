// follows: door, owner, edge
import { Fields, id as idOf, queryOf, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { fromOurPage } from '#hub-core/door/origin';
import { Refused } from '#hub-core/door/refusal';
import { openLine } from '#hub-core/object/lines';
import { HEADERS } from '#hub-core/page/request';
import { isPerson } from '#hub-core/vault/person';
import { sha256 } from '#hub-core/vault/ring';
import { CONFERENCE, conferenceAt, from, newId, personAt } from '../ask';
import { reader, session } from '../gates';
import { isIcon } from '../icons';
import { json } from '../json';
import { operator } from '../ops/gate';
import { ROLES, type Num, type Page } from '../shapes/base';
import type { ConferenceChange, NewConference, RightRow } from '../shapes/conf';
import { ENTRIES } from '../shapes/home';
import type { HistoryRow } from '../shapes/mail';
import { veiled } from '../veil';
import { aboveFor, answersFor, noticesFor, postFor, postsFor, proposalsFor, talksFor, viewFor, withParent, type Caller } from './copies';
import type { Held } from './conference';
import type { Asks } from './rules';

type Env = Cloudflare.Env;
type Mine = { readonly id: Num; readonly name: string };
const MEMBER = { class: 'person', right: 'member' } as const, OPEN = { class: 'open' } as const, OK = { ok: true } as const;
const NO_ROWS: Page<RightRow> = { rows: [], next: null };
/** These only protect the machine. A name and a description are shortened, and never refused. */
const SMALL = 64_000, NAME = 60, ABOUT = 2000, WHY = 1000, NUMBER = 999_999_999, LETTERS = 80, TITLE = 120, NOTICE = 4000, LINE = 15 * 60_000, MINE = 10 * 60_000;
const YES_NO = [true, false] as const, WHO = /p_[a-z0-9]{32}/, NUM = /[1-9]\d{0,8}/, PLACE_IN = /\d{1,15}\.p_[a-z0-9]{1,64}/;

/** Who reads: a member, an operator, or a visitor. A suspended member reads like a visitor. */
async function callerOf({ request, env, url }: Asked<Env>): Promise<Caller> {
  const f = queryOf(url), [num, staff] = await Promise.all([reader(request, env), operator(request, env)]);
  return { num, staff: num !== null && staff, ...(f.given('v') && { v: f.whole('v', 0, Number.MAX_SAFE_INTEGER) }) };
}
/** Who writes, under the name of today, and whether they are an operator now. */
export async function writer({ request, env }: Asked<Env>): Promise<{ by: Mine; staff: boolean }> {
  const [held, staff] = await Promise.all([session.read(request, env), operator(request, env)]);
  if (!held) throw new Refused('SIGN_IN');
  return { by: { id: held.person, name: held.session.name }, staff };
}
/** An operator leaves their number in a conference where they may have no place. Their own object is told first, so that the end of their account finds it. */
export async function marked(env: Env, { by, staff }: { by: Mine; staff: boolean }, id: string): Promise<void> {
  if (!staff) return;
  await from(() => conferenceAt(env, id).may(id, by.id, 'list', true));
  await from(() => personAt(env, by.id).went(by.id, 'conference', id));
}
const nOf = (value: string | undefined): number => Number(idOf(value, NUM));

export function iconOf(f: Fields): { icon?: string } {
  if (!f.given('icon')) return {};
  const icon = f.text('icon', 40);
  if (!isIcon(icon)) throw new Refused('BAD_REQUEST', 'icon');
  return { icon };
}
function readChange(f: Fields): ConferenceChange {
  const name = f.text('name', NAME);
  if (f.given('name') && !name) throw new Refused('BAD_REQUEST', 'empty');
  return {
    ...(name && { name }), ...(f.given('about') ? { about: f.text('about', ABOUT) } : {}), ...iconOf(f),
    ...(f.given('hidden') && { hidden: f.oneOf('hidden', YES_NO) }), ...(f.given('supervised') && { supervised: f.oneOf('supervised', YES_NO) }),
    // What everybody has stops at writing. Who approves, removes or runs a conference is named, one person at a time.
    ...(f.given('everyone') && { everyone: f.oneOf('everyone', ['none', 'browser', 'reader', 'contributor']) }), ...(f.given('visitors') && { visitors: f.oneOf('visitors', ['none', 'reader']) }),
    ...(f.given('entry') && { entry: f.oneOf('entry', ENTRIES) }),
  };
}
function readNew(f: Fields): NewConference {
  const name = f.text('name', NAME);
  if (!name) throw new Refused('BAD_REQUEST', 'empty');
  return {
    name, about: f.text('about', ABOUT), parent: f.given('parent') ? idOf(f.text('parent', 60), CONFERENCE) : null,
    hidden: f.given('hidden') && f.oneOf('hidden', YES_NO), supervised: f.given('supervised') && f.oneOf('supervised', YES_NO),
    ...(f.given('kind') && { kind: f.oneOf('kind', ['talk', 'library']) }), ...iconOf(f),
  };
}
const folderOf = (f: Fields): { readonly folder?: string } => (f.given('folder') ? { folder: f.match('folder', /front|f-[a-z0-9]{4,40}/) } : {});
function readAsks(f: Fields): Asks {
  const whole = (name: 'before' | 'after' | 'thread' | 'next', least: number): object => (f.given(name) ? { [name]: f.whole(name, least, NUMBER) } : {});
  return {
    ...whole('before', 1), ...whole('after', 0), ...whole('thread', 1), ...whole('next', 1),
    ...folderOf(f), ...(f.given('who') && { who: f.match('who', WHO) }),
    ...(f.given('sort') && { sort: f.oneOf('sort', ['who', 'size', 'subject', 'at']), down: f.given('down') && f.oneOf('down', ['true', 'false']) === 'true' }),
  };
}
/** The same act of the same person makes the same conference: a page that sends twice makes one. */
async function idFor(request: Request, num: Num): Promise<string> {
  const act = request.headers.get(HEADERS.once);
  return act ? `c-${(await sha256(`${num} ${act}`)).slice(0, 20)}` : newId('c');
}

/** The number of a press, for this person alone: what a page sends twice is written once. */
async function pressOf(request: Request, num: Num): Promise<string> { return (await sha256(`${num} ${request.headers.get(HEADERS.once) ?? crypto.randomUUID()}`)).slice(0, 32); }

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  json('POST /api/conferences', { ...MEMBER, count: 'make-conference' }, async (asked) => {
    const { request, env } = asked, what = readNew(await readSmall(request, SMALL)), { by, staff } = await writer(asked), id = await idFor(request, by.id), { parent } = what;
    const covered = parent ? (await from(() => conferenceAt(env, parent).adopt(parent, by.id, id, staff))).covered : false;
    await from(() => personAt(env, by.id).went(by.id, 'conference', id));
    return withParent(env, await from(() => conferenceAt(env, id).open(id, by, { ...what, covered })), by.id, staff);
  }),
  json('GET /api/conferences/:id', OPEN, async (asked) => {
    const id = idOf(asked.params.id, CONFERENCE), caller = await callerOf(asked);
    return veiled(caller.num, await viewFor(asked.env, id, caller));
  }),
  json('PUT /api/conferences/:id', MEMBER, async (asked) => {
    const { request, env, params } = asked, id = idOf(params.id, CONFERENCE), what = readChange(await readSmall(request, SMALL)), who = await writer(asked);
    await marked(env, who, id);
    return withParent(env, await from(() => conferenceAt(env, id).change(id, who.by, what, who.staff)), who.by.id, who.staff);
  }),
  json('DELETE /api/conferences/:id', MEMBER, async (asked) => {
    const { request, env, params } = asked, id = idOf(params.id, CONFERENCE), f = await readSmall(request, SMALL), who = await writer(asked);
    return from(() => conferenceAt(env, id).end(id, who.by, f.given('sure') && f.oneOf('sure', YES_NO), who.staff));
  }),
  json('GET /api/conferences/:id/posts', OPEN, async (asked) => {
    const { env, ctx, params, url } = asked, id = idOf(params.id, CONFERENCE), caller = await callerOf(asked);
    return veiled(caller.num, await postsFor(ctx, env, id, caller, readAsks(queryOf(url))));
  }),
  json('GET /api/conferences/:id/posts/:n', OPEN, async (asked) => {
    const { env, ctx, params } = asked, id = idOf(params.id, CONFERENCE), n = nOf(params.n), caller = await callerOf(asked);
    return veiled(caller.num, await postFor(ctx, env, id, caller, n));
  }),
  json('GET /api/conferences/:id/posts/:n/above', OPEN, async (asked) => {
    const { env, ctx, params } = asked, id = idOf(params.id, CONFERENCE), n = nOf(params.n), caller = await callerOf(asked);
    return veiled(caller.num, await aboveFor(ctx, env, id, caller, n));
  }),
  json('GET /api/conferences/:id/find', { ...OPEN, count: 'search' }, async (asked) => {
    const { env, ctx, params, url } = asked, id = idOf(params.id, CONFERENCE), caller = await callerOf(asked), f = queryOf(url);
    return veiled(caller.num, await proposalsFor(ctx, env, id, caller, f.text('q', LETTERS), folderOf(f).folder));
  }),
  json('GET /api/conferences/:id/announcements', OPEN, async (asked) => {
    const { env, ctx, params } = asked, id = idOf(params.id, CONFERENCE), caller = await callerOf(asked);
    return veiled(caller.num, await noticesFor(ctx, env, id, caller));
  }),
  json('POST /api/conferences/:id/announcements', MEMBER, async (asked) => {
    const { request, env, ctx, params } = asked, id = idOf(params.id, CONFERENCE), f = await readSmall(request, SMALL), who = await writer(asked);
    const what = { subject: f.text('subject', TITLE), body: f.text('body', NOTICE) }, press = await pressOf(request, who.by.id);
    await marked(env, who, id);
    const { rows: [mine] } = await from(() => conferenceAt(env, id).announce(id, who.by, press, what, who.staff));
    // Whoever writes it has read it.
    if (mine) await from(() => personAt(env, who.by.id).noticed(who.by.id, id, [mine.n]));
    return noticesFor(ctx, env, id, { num: who.by.id, staff: who.staff });
  }),
  json('DELETE /api/conferences/:id/announcements/:n', MEMBER, async (asked) => {
    const { env, ctx, params } = asked, id = idOf(params.id, CONFERENCE), n = nOf(params.n), who = await writer(asked);
    await from(() => conferenceAt(env, id).withdraw(id, who.by, n, who.staff));
    return noticesFor(ctx, env, id, { num: who.by.id, staff: who.staff });
  }),
  /** Only what this member finds there now counts as read. */
  json('POST /api/conferences/:id/announcements/read', MEMBER, async (asked) => {
    const { request, env, ctx, params } = asked, id = idOf(params.id, CONFERENCE), f = await readSmall(request, SMALL), { by, staff } = await writer(asked);
    const read = f.each('n', (list, at) => list.whole(at, 1, NUMBER)), { rows } = await noticesFor(ctx, env, id, { num: by.id, staff });
    const n = rows.map((r) => r.n).filter((one) => read.includes(one));
    if (n.length) await from(() => personAt(env, by.id).noticed(by.id, id, n));
    return OK;
  }),
  json('GET /api/conferences/:id/talks', OPEN, async (asked) => {
    const { env, ctx, params, url } = asked, id = idOf(params.id, CONFERENCE), caller = await callerOf(asked), f = queryOf(url);
    return veiled(caller.num, await talksFor(ctx, env, id, caller, {
      ...(f.given('down') && { down: f.oneOf('down', ['true', 'false']) === 'true' }), ...(f.given('next') && { next: f.whole('next', 1, NUMBER) }), ...folderOf(f),
    }));
  }),
  json('GET /api/conferences/:id/talks/:n', OPEN, async (asked) => {
    const { env, ctx, params, url } = asked, id = idOf(params.id, CONFERENCE), n = nOf(params.n), caller = await callerOf(asked), f = queryOf(url);
    return veiled(caller.num, await answersFor(ctx, env, id, caller, n, f.whole('before', 1, NUMBER), folderOf(f).folder));
  }),
  json('GET /api/conferences/:id/posts/:n/history', MEMBER, async (asked) => {
    const { env, params } = asked, id = idOf(params.id, CONFERENCE), n = nOf(params.n), { by, staff } = await writer(asked);
    const { rows } = await from(() => conferenceAt(env, id).history(id, by.id, n, staff)), at = await from(() => personAt(env, by.id).firstRead(by.id, id, n));
    const read: HistoryRow[] = at === null ? [] : [{ act: 'read', who: by, at }];
    return { rows: [...rows, ...read].sort((a, b) => a.at - b.at), next: null };
  }),
  json('POST /api/conferences/:id/decide', MEMBER, async (asked) => {
    const { request, env, params } = asked, id = idOf(params.id, CONFERENCE), f = await readSmall(request, SMALL), who = await writer(asked);
    const n = f.whole('n', 1, NUMBER), yes = f.oneOf('yes', YES_NO), why = f.text('why', WHY);
    await marked(env, who, id);
    await from(() => conferenceAt(env, id).decide(id, who.by, n, yes, why, who.staff));
    return OK;
  }),
  json('POST /api/conferences/:id/remove', MEMBER, async (asked) => {
    const { request, env, params } = asked, id = idOf(params.id, CONFERENCE), f = await readSmall(request, SMALL), who = await writer(asked), n = f.whole('n', 1, NUMBER), why = f.text('why', WHY);
    await marked(env, who, id);
    await from(() => conferenceAt(env, id).remove(id, who.by, n, why, who.staff));
    return OK;
  }),
  json('POST /api/conferences/:id/restore', MEMBER, async (asked) => {
    const { request, env, params } = asked, id = idOf(params.id, CONFERENCE), f = await readSmall(request, SMALL), who = await writer(asked), n = f.whole('n', 1, NUMBER);
    await marked(env, who, id);
    await from(() => conferenceAt(env, id).restore(id, who.by, n, who.staff));
    return OK;
  }),
  json('GET /api/conferences/:id/rights', MEMBER, async (asked) => {
    const { env, params, url } = asked, id = idOf(params.id, CONFERENCE), f = queryOf(url), { by, staff } = await writer(asked);
    return from(() => conferenceAt(env, id).rights(id, by.id, staff, f.given('next') ? f.match('next', PLACE_IN) : null));
  }),
  json('PUT /api/conferences/:id/rights', MEMBER, async (asked) => {
    const { request, env, params } = asked, id = idOf(params.id, CONFERENCE), f = await readSmall(request, SMALL), who = await writer(asked);
    const role = f.oneOf('role', [...ROLES, 'away'] as const), person = f.text('person', 60);
    // A place that somebody gave can always be given back, with no other right.
    if (person === who.by.id && role === 'none') { await from(() => conferenceAt(env, id).leave(id, who.by, who.staff)); return NO_ROWS; }
    await from(() => conferenceAt(env, id).may(id, who.by.id, 'rights', who.staff));
    if (!isPerson(person)) throw new Refused('BAD_REQUEST', 'who');
    const name = await nameFor(env, person, who.by.id);
    await marked(env, who, id);
    // Written in the account of that person first: the end of an account must find every conference that holds its number.
    await from(() => personAt(env, person).went(person, 'conference', id));
    return from(() => conferenceAt(env, id).setRight(id, who.by, { id: person, name }, role, who.staff));
  }),
  { method: 'GET', path: '/api/conferences/:id/line', class: 'open', release: 1, run: async (asked) => {
    const { request, env, params } = asked, id = idOf(params.id, CONFERENCE);
    // The gate looks at no page for a door that visitors may open. With a cookie, the page of another site would listen here in the name of a member.
    if (request.headers.has('cookie') && !fromOurPage(request)) throw new Refused('CLOSED');
    const { num, staff } = await callerOf(asked), held = num === null ? null : await session.read(request, env);
    const person = num ?? `visitor-${crypto.randomUUID()}`, until = Math.min(Date.now() + (num ? MINE : LINE), held?.session.ends ?? Infinity);
    const seat: Held = { account: id, person, rights: staff ? ['staff'] : [], until, ...(held && { session: held.session.id }) }, opened = await openLine(conferenceAt(env, id), request, seat);
    if (num === null || held === null || opened.status !== 101) return opened;
    // The object of the member keeps it once it is open, and closes it with the session. A session that ended meanwhile closes it here: nobody would later.
    const own = held.session.id;
    try { await from(() => personAt(env, num).listens(num, id, own)); } catch (e) { await from(() => conferenceAt(env, id).close(id, num, own)); throw e; }
    return opened;
  } },
];

/** The name of a member of today. A number that is nobody's is the wrong person, and the controller who gave it may know so. */
async function nameFor(env: Env, person: Num, asks: Num): Promise<string> {
  try { return (await from(() => personAt(env, person).profile(person, asks))).name; } catch (e) {
    if (e instanceof Refused && e.word === 'NOT_FOUND') throw new Refused('BAD_REQUEST', 'who');
    throw e;
  }
}
