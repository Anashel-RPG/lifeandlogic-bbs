// follows: door, owner, edge
import { Fields, id, readRaw, readSmall } from '#hub-core/door/input';
import type { Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { isPerson } from '#hub-core/vault/person';
import { CONFERENCE, conferenceAt, from, personAt, ROOM, roomAt } from '../ask';
import { shownNow, treeNow } from '../board/copies';
import { isIcon } from '../icons';
import type { Place } from '../inside';
import { json } from '../json';
import type { DeskView, MarkChange, Seat, Shortcut } from '../shapes/desk';
import { iconsOf } from './icons';
import { KEYS, layoutOf } from './layout';
import { changeOf } from './settings';

type Env = Cloudflare.Env;
const MINE = { class: 'person', right: 'member' } as const;
/** These ceilings only protect the machine. What a layout or a mark has too much of is left out by the object, and only a shortcut over the two hundredth is refused. */
const SMALL = 64_000, LARGE = 1_000_000, POST = 1_000_000_000;

/** A cached tree lookup saves a call to a busy conference for each read mark. A card alone does not grant access, so treeNow excludes it. */
async function known(ctx: ExecutionContext, env: Env, conference: string): Promise<{ name: string } | undefined> {
  return (await treeNow(ctx, env)).conferences.find((one) => one.id === conference);
}
/** The newest number of a closed conference, asked of itself. It is silent: the last number that this member's object knows. It says « not found »: the place is gone. */
async function seatNow(env: Env, num: string, { conference, name, parent, last }: Place): Promise<Seat[]> {
  try {
    const { last: now, card } = await from(() => conferenceAt(env, conference).last(conference, num), 2);
    return [{ conference, name, parent, last: now, ...(card && { card }) }];
  } catch (e) {
    return e instanceof Refused && e.word === 'NOT_FOUND' ? [] : [{ conference, name, parent, last }];
  }
}
/** The thing exists for this member, or the answer is « not found ». Gives its real name when somebody knows it. */
async function nameFor(ctx: ExecutionContext, env: Env, num: string, kind: Shortcut['kind'], target: string): Promise<string | undefined> {
  if (kind === 'conference') {
    // The card of a BBS that one asks to join is a name that everybody sees.
    const branch = (await shownNow(ctx, env)).conferences.find((one) => one.id === id(target, CONFERENCE));
    if (branch) return branch.name;
    await from(() => conferenceAt(env, target).last(target, num));
    return (await from(() => personAt(env, num).places(num))).find((p) => p.conference === target)?.name;
  }
  // A number past the last line: the room says its name, and gives no line.
  if (kind === 'room') return (await from(() => roomAt(env, id(target, ROOM)).view(target, num, { after: Number.MAX_SAFE_INTEGER }))).name;
  if (kind === 'person') {
    if (!isPerson(target)) throw new Refused('NOT_FOUND');
    const { name } = await from(() => personAt(env, target).profile(target, num));
    // Their own object notes who keeps their name, before it is kept: the end of their account then finds this Desktop.
    await from(() => personAt(env, target).went(target, 'person', num));
    return name;
  }
  id(target, /[\w-]{1,64}/); // a folder is this member's own, a thing is an object of the board, and one that is gone opens nothing
  return undefined;
}
const posts = (fields: Fields, name: string): number[] => fields.each(name, (list, at) => list.whole(at, 1, POST));

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  json('GET /api/desk', MINE, async ({ env, ctx, who: { account: num } }) => {
    const [{ view, places }, tree] = await Promise.all([from(() => personAt(env, num).desk(num)), treeNow(ctx, env).catch(() => null)]);
    const open = new Set(tree?.conferences.map((one) => one.id)), closed = places.filter((p) => p.role !== 'none' && !open.has(p.conference));
    // The numbers of a place, and of a square, lose their count between two objects, in the types alone.
    const layouts = view.layouts as DeskView['layouts'], icons = view.icons as DeskView['icons'];
    const seats = (await Promise.all(closed.map((place) => seatNow(env, num, place)))).flat();
    const ofMembers = new Set([...(tree?.conferences ?? []).filter((one) => one.kind === 'home').map((one) => one.id), ...seats.filter((one) => one.card?.home).map((one) => one.conference)]);
    const homes = places.filter((p) => p.role !== 'none' && ofMembers.has(p.conference)).map((p) => ({ id: p.conference, runs: p.role === 'controller' }));
    return { ...view, layouts, icons, seats, homes };
  }),
  json('PUT /api/desk/layout', MINE, async ({ request, env, who: { account: num, person = '' } }) => {
    const raw = await readRaw(request, LARGE), key = new Fields(raw).oneOf('key', KEYS), layout = layoutOf((raw as { layout?: unknown }).layout);
    await from(() => personAt(env, num).arrange(num, key, layout, person));
    return { ok: true };
  }),
  json('PUT /api/desk/icons', MINE, async ({ request, env, who: { account: num } }) => {
    const layout = iconsOf(await readRaw(request, LARGE));
    await from(() => personAt(env, num).put(num, layout));
    return { ok: true };
  }),
  json('PUT /api/desk/settings', MINE, async ({ request, env, who: { account: num } }) => {
    const change = changeOf(await readRaw(request, SMALL));
    return from(() => personAt(env, num).settle(num, change));
  }),
  json('POST /api/desk/shortcuts', MINE, async ({ request, env, ctx, who: { account: num } }) => {
    const fields = await readSmall(request, SMALL), kind = fields.oneOf('kind', ['conference', 'room', 'person', 'folder', 'thing']), target = fields.match('target', /[\w-]{1,64}/);
    const icon = fields.text('icon', 40); if (!isIcon(icon)) throw new Refused('BAD_REQUEST', 'icon');
    const name = (await nameFor(ctx, env, num, kind, target)) || fields.text('name', 120);
    if (!name) throw new Refused('BAD_REQUEST', 'name');
    return from(() => personAt(env, num).pin(num, { kind, target, name, icon }));
  }),
  json('DELETE /api/desk/shortcuts/:id', MINE, async ({ env, params, who: { account: num } }) => {
    const one = id(params.id, /[\w-]{1,64}/);
    await from(() => personAt(env, num).unpin(num, one));
    return { ok: true };
  }),
  json('POST /api/desk/marks', MINE, async ({ request, env, ctx, who: { account: num } }) => {
    const fields = await readSmall(request, LARGE), conference = id(fields.match('conference', /[\w-]{1,64}/), CONFERENCE);
    const all = fields.given('all') ? fields.whole('all', 0, POST) : 0, read = posts(fields, 'read'), unread = posts(fields, 'unread');
    let upto = all;
    if (!(await known(ctx, env, conference))) upto = Math.min(all, (await from(() => conferenceAt(env, conference).last(conference, num))).last);
    const change: MarkChange = { conference, all: upto, read, unread };
    await from(() => personAt(env, num).mark(num, change));
    return { ok: true };
  }),
];
