// follows: door, owner
import { Fields, queryOf, readRaw } from '#hub-core/door/input';
import type { Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { isPerson } from '#hub-core/vault/person';
import { CONFERENCE, conferenceAt, directoryAt, from, personAt } from '../ask';
import { json } from '../json';
import { operator } from '../ops/gate';
import type { Num } from '../shapes/base';
import type { Blocked, ProfileChange } from '../shapes/desk';
import { ABOUT, LOCATION, NAME } from './names';

type Env = Cloudflare.Env;
const MINE = { class: 'person', right: 'member' } as const, ALL = 'directory';
/** It only protects the machine. A text that is too long is shortened, and the answer shows what is kept. */
const SMALL = 64_000;

/** A number that cannot be a member's is answered like one that does not exist, and no object is made for it. */
const numIn = (value: string | undefined): Num => { if (!value || !isPerson(value)) throw new Refused('NOT_FOUND'); return value; };
const nextIn = (request: Request): string | null => queryOf(new URL(request.url)).text('next', 200) || null;
/** Their name of today. A silent neighbour: the name of the day of the block. */
async function named(env: Env, num: Num, one: Blocked): Promise<Blocked> {
  try { return { ...one, name: (await from(() => personAt(env, one.id!).profile(one.id!, num), 2)).name }; } catch { return one; }
}

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  json('GET /api/people', { ...MINE, count: 'find' }, async ({ request, env, who: { account: num } }) => {
    const query = queryOf(new URL(request.url)), q = query.text('q', 80), next = query.text('next', 200) || null, home = query.given('home') ? query.match('home', CONFERENCE) : null;
    // Somebody who is in a BBS finds the others who are in it, among those who chose to be listed. The page never says how many are not.
    const among = home === null ? null : await from(() => conferenceAt(env, home).members(home, num));
    return from(() => directoryAt(env).find(ALL, q, next, 50, among));
  }),
  json('GET /api/people/online', MINE, async ({ request, env }) => {
    const next = nextIn(request);
    return from(() => directoryAt(env).onlineNow(ALL, next));
  }),
  json('GET /api/people/blocked', MINE, async ({ request, env, who: { account: num } }) => {
    const next = nextIn(request), page = await from(() => personAt(env, num).blockedPage(num, next));
    return { rows: await Promise.all(page.rows.map((one) => named(env, num, one))), next: page.next };
  }),
  json('GET /api/people/:id', MINE, async ({ env, params, who: { account: num } }) => {
    const one = numIn(params.id), [profile, blocked] = await Promise.all([from(() => personAt(env, one).profile(one, num)), from(() => personAt(env, num).blocked(num))]);
    return { ...profile, blocked: blocked.includes(one) };
  }),
  json('PUT /api/people/me', MINE, async ({ request, env, who: { account: num } }) => {
    const raw = await readRaw(request, SMALL), fields = new Fields(raw), { picture } = raw as { picture?: unknown };
    const text = { name: fields.text('name', NAME), location: fields.text('location', LOCATION).replace(/\s+/g, ' '), about: fields.text('about', ABOUT) };
    // Absent: the picture stays. Null: it goes. Whether the number is one of this member's own pictures, their object says it.
    const change: ProfileChange = picture === undefined ? text : { ...text, picture: picture === null ? null : String(picture) };
    const staff = await operator(request, env);
    return from(() => personAt(env, num).change(num, change, staff), 10);
  }),
  json('POST /api/people/:id/block', MINE, async ({ env, params, who: { account: num } }) => {
    const one = numIn(params.id), { name } = await from(() => personAt(env, one).profile(one, num));
    if (one === num) throw new Refused('BAD_REQUEST', 'who');
    // Their own object notes it first, for the end of their account alone. No door and no copy of the account ever says it.
    await from(() => personAt(env, one).went(one, 'person', num));
    await from(() => personAt(env, num).block(num, one, name));
    return { ok: true };
  }),
  json('DELETE /api/people/:id/block', MINE, async ({ env, params, who: { account: num } }) => {
    const one = numIn(params.id);
    await from(() => personAt(env, num).unblock(num, one));
    return { ok: true };
  }),
];
