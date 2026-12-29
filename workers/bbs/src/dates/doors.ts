// follows: door, edge
import { id as idOf, queryOf, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { CONFERENCE, conferenceAt, from, personAt } from '../ask';
import { FRESH, treeNow } from '../board/copies';
import { json } from '../json';
import { near } from '../near';
import { operator } from '../ops/gate';
import type { PersonRef } from '../shapes/base';
import type { DateRow } from '../shapes/dates';
import { DATE_ID, inOrder, inPeriod, MOST, placeOf, readDate, readPeriod } from './rows';

type Env = Cloudflare.Env;
const MEMBER = { class: 'person', right: 'member' } as const, AT_ONCE = 10;
const hidden = (e: unknown): boolean => e instanceof Refused && (e.word === 'NOT_FOUND' || e.word === 'CLOSED');

/** Asks as the member, and once more as an operator when the member may not and is one. */
async function asOperatorToo<T>({ request, env }: Asked<Env>, ask: (staff: boolean) => Promise<T>): Promise<T> {
  try { return await ask(false); } catch (e) {
    if (!hidden(e) || !(await operator(request, env))) throw e;
    return ask(true);
  }
}
/** A calendar that this member may not read, or no longer, gives nothing. */
const orNothing = (dates: Promise<readonly DateRow[]>): Promise<readonly DateRow[]> => dates.catch((e: unknown) => { if (hidden(e)) return []; throw e; });

/** The dates of the news, that everybody has, and those of the conferences where this member has a place. The first ones come from the edge copy. */
async function shared({ env, ctx, who }: Asked<Env>): Promise<DateRow[]> {
  const num = who.account, [tree, places] = await Promise.all([treeNow(ctx, env), from(() => personAt(env, num).places(num))]);
  const news = new Set(tree.conferences.filter((c) => c.kind === 'news' && c.open).map((c) => c.id)), found: DateRow[] = [];
  const mine = [...new Set(places.map((p) => p.conference))].filter((c) => !news.has(c));
  for (const c of news) {
    const copy = await near(ctx, `dates:${c}`, 'now', FRESH, () => orNothing(from(() => conferenceAt(env, c).dates(c, null))));
    found.push(...(await copy.json<DateRow[]>()).map((d) => ({ ...d, mine: d.by.id === num })));
  }
  for (let i = 0; i < mine.length; i += AT_ONCE) found.push(...(await Promise.all(mine.slice(i, i + AT_ONCE).map((c) => orNothing(from(() => conferenceAt(env, c).dates(c, num)))))).flat());
  return found;
}
/** The guests with their names. Only those who are new are asked, and a number that is nobody's stops the whole. */
async function guestsOf(env: Env, num: string, id: string, invite: readonly string[]): Promise<PersonRef[]> {
  const others = invite.filter((one) => one !== num);
  if (!others.length) return [];
  const known = new Map((await from(() => personAt(env, num).guestsOf(num, id))).map((g) => [g.id, g]));
  return Promise.all(others.map(async (one) => {
    const profile = known.get(one) ?? await from(() => personAt(env, one).profile(one, num)).catch((e: unknown) => { throw hidden(e) ? new Refused('BAD_REQUEST', 'who') : e; });
    return { id: one, name: profile.name };
  }));
}

export const lines: readonly Line<Env>[] = [
  json('GET /api/dates', MEMBER, async (asked) => {
    const { env, url, who } = asked, f = queryOf(url), period = readPeriod(f), c = f.given('conference') ? idOf(url.searchParams.get('conference') ?? '', CONFERENCE) : null;
    const [mine, others] = c
      ? [[], await asOperatorToo(asked, (staff) => from(() => conferenceAt(env, c).dates(c, who.account, staff)))]
      : await Promise.all([from(() => personAt(env, who.account).dates(who.account, period)), shared(asked)]);
    const all = [...mine, ...others.filter((d) => inPeriod(d, period))].sort(inOrder), rows = all.slice(0, MOST.page), last = rows.at(-1);
    return { rows, next: all.length > rows.length && last ? `${last.starts}~${last.id}` : null };
  }),
  json('GET /api/dates/:id', MEMBER, async (asked) => {
    const { env, params, who } = asked, id = idOf(params.id, DATE_ID), { bare, conference: c } = placeOf(id);
    if (c) return asOperatorToo(asked, (staff) => from(() => conferenceAt(env, c).dateOf(c, who.account, bare, staff)));
    return from(() => personAt(env, who.account).dateOf(who.account, id));
  }),
  json('PUT /api/dates/:id', MEMBER, async (asked) => {
    const { request, env, params, who } = asked, num = who.account, id = idOf(params.id, DATE_ID), { bare, home, conference } = placeOf(id);
    const { what, invite, conference: wanted } = readDate(await readSmall(request, 40_000)), c = conference ?? wanted;
    if (c !== (wanted ?? c) || (wanted && home && home !== wanted)) throw new Refused('BAD_REQUEST', 'conference');
    if (!c) {
      const guests = await guestsOf(env, num, id, invite);
      return from(() => personAt(env, num).setDate(num, id, what, guests));
    }
    if (invite.length) throw new Refused('BAD_REQUEST', 'invite');
    return asOperatorToo(asked, async (staff) => {
      await from(() => conferenceAt(env, c).may(c, num, 'approve', staff));
      const by = await from(() => personAt(env, num).goesTo(num, c));
      return from(() => conferenceAt(env, c).setDate(c, { id: num, name: by.name }, bare, what, staff));
    });
  }),
  json('DELETE /api/dates/:id', MEMBER, async (asked) => {
    const { env, params, who } = asked, num = who.account, id = idOf(params.id, DATE_ID), { bare, conference: c } = placeOf(id);
    if (c) await asOperatorToo(asked, (staff) => from(() => conferenceAt(env, c).dropDate(c, num, bare, staff)));
    else await from(() => personAt(env, num).dropDate(num, id));
    return { ok: true };
  }),
  json('POST /api/dates/:id/answer', MEMBER, async ({ request, env, params, who }) => {
    const num = who.account, id = idOf(params.id, DATE_ID), answer = (await readSmall(request, 1000)).oneOf('answer', ['yes', 'no', 'maybe']);
    return from(() => personAt(env, num).answerDate(num, id, answer));
  }),
];
