// follows: door, quiet, need
// The reports of the members, and the operator's console. Every address in /api/ops is for the staff, and both rights of an operator are read at each request.
import { Fields, id as known, queryOf, readSmall } from '#hub-core/door/input';
import type { Asked, Line } from '#hub-core/door/list';
import { Refused } from '#hub-core/door/refusal';
import { HEADERS } from '#hub-core/page/request';
import { ask } from '#hub-core/door/private';
import { number } from '#hub-core/log';
import { addressOf } from '#hub-core/session/link';
import { isPerson } from '#hub-core/vault/person';
import { BOARD, boardAt, CONFERENCE, deskAt, from, patient, personAt, ROOM, watchAt } from '../ask';
import { serve } from '../files/serve';
import type { Item } from '../inside';
import { json } from '../json';
import { FORMER, type Num, type Target } from '../shapes/base';
import { THEMES } from '../shapes/home';
import { REASONS, type Case, type Decision, type MemberRow, type NewReport, type Verdict } from '../shapes/ops';
import { lettersToday } from '../sign/counts';
import { PERSON } from './cases';
import { ITSELF } from './desk';
import { cardOf, lineOf, placed, postOf, rollOf, type Card } from './neighbours';
import { giveCopy } from './sealed';
import { telemetry } from './telemetry';
import { NO_REASON } from './words';

type Env = Cloudflare.Env;
const MEMBER = { class: 'person', right: 'member' } as const, STAFF = { class: 'staff', right: 'operate' } as const;
const SMALL = 32_000, REPORT = /[\w-]{8,64}/, CASE = /[a-f0-9]{20}/, LETTER = /[\w.:-]{1,80}/, FILE = /[\w-]{8,64}/, NEXT = /[\w.: |-]{1,200}/u;
const WORDS = 120, NOTE = 2000, WHY = 1000, NOTICE = 1000, DAYS = 3650, LATEST = 1e9;
const VERDICTS = ['nothing', 'remove', 'restore', 'fold', 'suspend', 'ban', 'seal', 'free'] as const satisfies readonly Verdict[];

const nextOf = (url: URL): string | null => { const q = queryOf(url); return q.given('next') ? q.match('next', NEXT) : null; };
/** The reason of an act goes in the log and in the answer to people. */
function whyOf(f: Fields): string {
  const why = f.text('why', WHY);
  if (why.length < 3) throw new Refused('BAD_REQUEST', 'why');
  return why;
}
function memberIn(value: string): Num {
  if (!isPerson(value)) throw new Refused('NOT_FOUND');
  return value;
}
const place = (f: Fields, first = 1) => ({ conference: f.match('conference', CONFERENCE), n: f.whole('n', first, LATEST) });
function targetIn(f: Fields): Target {
  const kind = f.oneOf('kind', ['post', 'letter', 'line', 'profile', 'file']);
  switch (kind) {
    case 'post': return { kind, ...place(f) };
    case 'letter': return { kind, id: f.match('id', LETTER) };
    case 'line': return { kind, room: f.match('room', ROOM), n: f.whole('n', 1, LATEST) };
    case 'profile': return { kind, person: memberIn(f.text('person', 64)) };
    case 'file': { const at = f.inside('in'); return { kind, file: f.match('file', FILE), in: at.given('letter') ? { letter: at.match('letter', LETTER) } : place(at, 0) }; }
  }
}

/** Asks the thing's own object for the one item. The member who reports must be able to read it, and nothing around a letter is asked. */
async function itemOf(env: Env, by: Num, target: Target): Promise<Item> {
  switch (target.kind) {
    case 'post': return postOf(env, target.conference, target.n, by);
    case 'letter': return from(() => personAt(env, by).letterFor(by, target.id));
    case 'line': return lineOf(env, target.room, target.n, by);
    case 'profile': return from(() => personAt(env, target.person).profileFor(target.person));
    case 'file': {
      // The file alone: the words of the letter or of the post around it were not reported.
      const whole = await itemOf(env, by, 'letter' in target.in ? { kind: 'letter', id: target.in.letter } : { kind: 'post', ...target.in });
      const file = whole.files.find((one) => one.id === target.file);
      if (!file) throw new Refused('NOT_FOUND');
      return { about: whole.about, at: whole.at, title: file.name, text: file.about ?? '', around: [], files: [file] };
    }
  }
}
/** A case with what the place of its item says now: what surrounds a post or a line, and whether the words have left. The desk keeps none of it. Nothing is asked about what is sealed. */
async function nowOf(env: Env, one: Case): Promise<Case> {
  const { target, item } = one; if (one.state === 'sealed' || one.withheld) return one;
  const now = await placed(env, target, Boolean(one.removed));
  return { ...one, ...(now === null && { left: true as const }), ...(item && { item: { ...item, around: target.kind === 'file' ? [] : now?.around ?? [] } }) };
}

const cardOrNull = (env: Env, num: Num): Promise<Card | null> => cardOf(env, num).catch((e: unknown) => {
  if (e instanceof Refused && e.word === 'NOT_FOUND') return null;
  throw e;
});
const NUMBERS = /p_[a-z0-9]{32}|c-[a-z0-9]{4,40}/g;
/** The desk writes numbers and no names. They become names when an operator reads, as they are that day. A word such as « c-note » is no number, and stays. */
async function reading(env: Env, texts: readonly string[]): Promise<(text: string) => string> {
  const all = [...new Set(texts.flatMap((text) => text.match(NUMBERS) ?? []))], names = new Map<string, string>([[ITSELF, env.BOARD]]);
  const [tree] = await Promise.all([
    all.some((one) => one.startsWith('c-')) ? from(() => boardAt(env).tree(BOARD)) : null,
    ...all.filter((one) => one.startsWith('p_')).map(async (num) => { names.set(num, (await cardOrNull(env, num))?.name || FORMER); }),
  ]);
  for (const { id, name } of tree?.conferences ?? []) names.set(id, name);
  const named = (one: string): string => names.get(one) ?? (one.startsWith('c-') && one.length !== 22 ? one : 'a closed conference');
  return (text) => names.get(text) ?? text.replace(/^(\d+)\.(?=c-)/, 'post $1 in ').replace(/^[^.\s]+\.(?=c-)/, 'a date in ').replace(NUMBERS, named);
}
/** A case that was decided long ago keeps the number of a member and no name: the name is the one of today. */
async function withNames(env: Env, one: Case): Promise<Case> {
  const name = async (ref: Case['by']): Promise<Case['by']> => (ref.id && !ref.name ? { id: ref.id, name: (await cardOrNull(env, ref.id))?.name || FORMER } : ref);
  const [by, about] = await Promise.all([name(one.by), name(one.about)]);
  return { ...one, by, about };
}
/** Cases as an operator reads them: who decided, and the names of that day where an old reason has the numbers of members. */
async function shown(env: Env, all: readonly Case[]): Promise<Case[]> {
  const say = await reading(env, all.flatMap(({ decided }) => (decided ? [decided.who, ...(decided.why.match(PERSON) ?? [])] : [])));
  const named = (one: Case): Case => (one.decided ? { ...one, decided: { ...one.decided, who: say(one.decided.who), why: one.decided.why.replace(PERSON, say) } } : one);
  return Promise.all(all.map(async (one) => named(await withNames(env, one))));
}
async function rowsOf(env: Env, nums: readonly Num[]): Promise<MemberRow[]> {
  const [cards, known] = await Promise.all([Promise.all(nums.map((num) => cardOrNull(env, num))), from(() => deskAt(env).known('desk', nums))]);
  return nums.flatMap((id, i) => {
    const card = cards[i], { reports, barred } = known[id]!;
    return card ? [{ id, name: card.name, joined: card.joined, seen: card.seen, standing: barred ? 'barred' : card.standing, reports }] : [];
  });
}
const caseIn = ({ params }: Asked<Env>): string => known(params.id, CASE);

export const lines: readonly Line<Env>[] = [
  // ── A member ──
  json('POST /api/reports', { ...MEMBER, count: 'report' }, async ({ request, env, who: { account }, still }) => {
    const f = await readSmall(request, SMALL);
    const what: NewReport = { id: f.match('id', REPORT), target: targetIn(f.inside('target')), reason: f.oneOf('reason', REASONS), note: f.text('note', NOTE) };
    const before = await from(() => deskAt(env).slip('desk', account, what.id));
    if (before) return before;
    const [{ name, joined }, item] = await Promise.all([cardOf(env, account), itemOf(env, account, what.target)]);
    await still();
    return from(() => deskAt(env).report('desk', { id: account, name }, what, item, joined), 25);
  }),
  json('GET /api/reports', MEMBER, ({ env, url, who: { account } }) => from(() => deskAt(env).slips('desk', account, nextOf(url)))),

  // ── The console ──
  json('GET /api/ops', STAFF, async ({ env, who: { account } }) => {
    const [settings, { open, pending }, { members, online }, today, alerts] = await Promise.all([
      from(() => boardAt(env).settings(BOARD)), from(() => deskAt(env).overview('desk', account)), rollOf(env, '', null, 1), lettersToday(env), from(() => watchAt(env).now('watch')),
    ]);
    return { settings, open, pending, members, online, letters: { today, most: env.LIMITS.letters }, alerts, counted: Boolean(env.TELEMETRY) };
  }),
  telemetry,
  json('GET /api/ops/cases', STAFF, async ({ env, url }) => {
    const q = queryOf(url), state = q.given('state') ? q.oneOf('state', ['open', 'closed']) : 'open', { rows, next } = await from(() => deskAt(env).cases('desk', state, nextOf(url)));
    return { rows: await shown(env, rows), next };
  }),
  json('GET /api/ops/cases/:id', STAFF, async (asked) => {
    const { env, who: { account } } = asked, one = await from(() => deskAt(env).read('desk', account, caseIn(asked)));
    return (await shown(env, [await nowOf(env, one)]))[0]!;
  }),
  json('POST /api/ops/cases/:id', STAFF, async (asked) => {
    const { request, env, who: { account }, still } = asked, id = caseIn(asked), f = await readSmall(request, SMALL), verdict = f.oneOf('verdict', VERDICTS);
    const decision: Decision = { verdict, why: whyOf(f), ...(verdict === 'suspend' && f.given('days') && { days: f.whole('days', 1, DAYS) }),
      ...(verdict === 'seal' && f.given('noticed') && { noticed: f.whole('noticed', 1, Number.MAX_SAFE_INTEGER) }) };
    await still();
    const one = await from(() => deskAt(env).decide('desk', account, id, decision), 25);
    return (await shown(env, [await nowOf(env, one).catch(() => one)]))[0]!; // the decision is written, so a place that is silent now changes nothing
  }),
  /** The one copy of a sealed item. It is a file, and no page shows it. */
  { ...STAFF, method: 'POST', path: '/api/ops/cases/:id/copy', release: 1, run: async (asked) => {
    const id = caseIn(asked), why = whyOf(await readSmall(asked.request, SMALL));
    await asked.still();
    return giveCopy(asked.env, asked.who.account, id, why);
  } },
  { ...STAFF, method: 'GET', path: '/files/cases/:id/:file', release: 1, run: async (asked) => {
    const id = caseIn(asked), file = known(asked.params.file, FILE);
    return serve(asked.request, asked.env.FILES, await from(() => deskAt(asked.env).fileIn('desk', asked.who.account, id, file)));
  } },
  json('GET /api/ops/members', STAFF, async ({ env, url }) => {
    const { rows, next } = await rollOf(env, queryOf(url).text('q', 60), nextOf(url));
    return { rows: await rowsOf(env, rows.map((one) => one.id)), next };
  }),
  json('POST /api/ops/members/:id', STAFF, async ({ request, env, params, who: { account }, still }) => {
    const num = memberIn(params.id ?? ''), f = await readSmall(request, SMALL), act = f.oneOf('act', ['suspend', 'restore', 'ban', 'erase']), why = whyOf(f);
    const days = act === 'suspend' && f.given('days') ? f.whole('days', 1, DAYS) : null;
    if (act === 'erase') {
      if (!f.given('sure') || f.oneOf('sure', [true, false]) !== true) throw new Refused('BAD_REQUEST', 'sure');
      const [was] = await rowsOf(env, [num]);
      await still();
      await from(() => deskAt(env).erase('desk', account, num, why), 25);
      return { ...(was ?? { id: num, name: FORMER, joined: 0, seen: 0, reports: 0 }), standing: 'leaving' };
    }
    // Somebody who does not exist is not found, and an address that is barred can be opened after its account is gone.
    const card = act === 'restore' ? await cardOrNull(env, num).catch(() => null) : await cardOf(env, num);
    await still();
    await from(() => deskAt(env).act('desk', account, num, act, why, days, card?.name), 25);
    return (await rowsOf(env, [num]))[0] ?? { id: num, name: FORMER, joined: 0, seen: 0, standing: 'gone', reports: 0 };
  }),
  // An account that ended has no line in the console, so the operator types the address. It becomes prints here, and it is written nowhere.
  json('POST /api/ops/barred', STAFF, async ({ request, env, who: { account }, still }) => {
    const f = await readSmall(request, SMALL), value = addressOf(f.match('email', /[^\r\n]{3,320}/)), why = whyOf(f);
    if (!value) throw new Refused('BAD_REQUEST', 'email');
    const prints = await ask(async () => env.SEAL.prints({ client: BOARD, kind: 'email', value }, number()), patient(5), 'seal');
    await still();
    return { ok: await from(() => deskAt(env).lift('desk', account, prints, why), 25) };
  }),
  json('POST /api/ops/notices', STAFF, async ({ request, env, who: { account }, still }) => {
    const f = await readSmall(request, SMALL), text = f.text('text', NOTICE), mail = f.given('mail') && f.oneOf('mail', [true, false]);
    const once = request.headers.get(HEADERS.once) ?? '', id = /^[\w-]{16,64}$/.test(once) ? once : crypto.randomUUID();
    await still();
    return { ok: await from(() => deskAt(env).notice('desk', account, id, text, mail), 15) };
  }),
  json('PUT /api/ops/settings', STAFF, async ({ request, env, who: { account }, still }) => {
    const f = await readSmall(request, SMALL), wanted = { signUps: f.oneOf('signUps', [true, false]), holdNew: f.oneOf('holdNew', [true, false]) }, why = whyOf(f);
    await still();
    return from(() => deskAt(env).set('desk', account, wanted, why), 15);
  }),
  // How the whole board looks. It goes to every page with the tree.
  json('PUT /api/ops/dress', STAFF, async ({ request, env, who: { account }, still }) => {
    const f = await readSmall(request, SMALL), dress = { theme: f.oneOf('theme', THEMES), words: f.text('words', WORDS) };
    await still();
    await from(() => deskAt(env).note('desk', { who: account, act: 'board dressed', on: 'board', why: dress.theme, at: Date.now() }));
    await from(() => boardAt(env).dress(BOARD, dress));
    return dress;
  }),
  json('GET /api/ops/log', STAFF, async ({ env, url }) => {
    const q = queryOf(url), { rows, next } = await from(() => deskAt(env).trail('desk', q.given('next') ? q.whole('next', 1, Number.MAX_SAFE_INTEGER) : null));
    const say = await reading(env, rows.flatMap(({ who, on, why }) => [who, on, why]));
    return { rows: rows.map(({ at, who, act, on, why }) => ({ at, who: say(who), act, on: say(on), why: say(why) || NO_REASON })), next };
  }),
  json('GET /api/ops/pending', STAFF, async ({ env }) => ({ rows: await from(() => deskAt(env).pending('desk')), next: null })),
];
