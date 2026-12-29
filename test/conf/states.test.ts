// follows: proof
// Each state of a message, for each person who may ask for it, by every way to it. The tables are written by hand from the rules of the board.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt } from '../../workers/bbs/src/ask';
import type { PostRow } from '../../workers/bbs/src/shapes/conf';
import { DAY, env, member, visitor, type Member } from '../kit';
import { give, inConf, make, operators, play, post, settle, whole } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let author: Member, reader: Member, approver: Member, moderator: Member, id: string;
beforeEach(async () => {
  play();
  [author, reader, approver, moderator] = await Promise.all([member('Bo Finch'), member('Cy Wren'), member('Di Swan'), member('Ada Lark')]);
  operators.add(moderator.cookie);
  ({ id } = await make(moderator, 'Radio', { supervised: true }));
  expect((await moderator.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' })).status).toBe(200);
  operators.clear();
  expect((await give(moderator, id, approver.num, 'approver')).status).toBe(200);
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const decide = (who: Member, n: number, yes: boolean) => who.ask('POST /api/conferences/:id/decide', { id }, { n, yes, why: 'Off the subject' });
const remove = (who: Member, n: number) => who.ask('POST /api/conferences/:id/remove', { id }, { n, why: 'Off the subject' });
const shut = (n: number, how: 'fold' | 'open' | 'remove' | 'seal') => conferenceAt(env, id).shut(id, n, how, 'Against the rules');
const stateOf = (n: number) => inConf(id, (_, { storage }) => storage.sql.exec<{ state: string }>('SELECT state FROM posts WHERE n = ?', n).one().state);

/** How a message comes to each state, once it is live. `removed` by its author, `taken` by a moderator, `banned` by the operator. */
const WAYS = {
  live: async () => undefined, pending: async () => undefined, refused: async (n: number) => void (await decide(moderator, n, false)),
  removed: async (n: number) => void (await remove(author, n)), taken: async (n: number) => void (await remove(moderator, n)),
  folded: async (n: number) => void (await shut(n, 'fold')), banned: async (n: number) => void (await shut(n, 'remove')), sealed: async (n: number) => void (await shut(n, 'seal')),
};
type State = keyof typeof WAYS;
/** One message of the author in this state. Its title is its own, and so are its words. */
async function made(state: State, title: string, { answered = false, size = 0 } = {}): Promise<number> {
  const { n } = await post(id, author, title, { body: `Words of ${title}. ${'x'.repeat(size)}` });
  if (state !== 'pending' && state !== 'refused') expect((await decide(moderator, n, true)).status).toBe(200);
  if (answered) await post(id, moderator, '', { parent: n, body: 'An answer' });
  await WAYS[state](n);
  return n;
}

type Shown = 'whole' | 'title' | 'place' | 'nothing';
/** What the author, a reader, who approves, who moderates and a visitor find of it. */
const SHOWN: Readonly<Record<string, readonly [Shown, Shown, Shown, Shown, Shown]>> = {
  'live': ['whole', 'whole', 'whole', 'whole', 'whole'],
  'pending': ['whole', 'title', 'whole', 'whole', 'nothing'],
  'refused': ['whole', 'nothing', 'whole', 'whole', 'nothing'],
  'removed': ['whole', 'nothing', 'nothing', 'whole', 'nothing'],
  'removed, answered': ['whole', 'place', 'place', 'whole', 'place'],
  'taken': ['whole', 'nothing', 'nothing', 'whole', 'nothing'],
  'taken, answered': ['whole', 'place', 'place', 'whole', 'place'],
  'folded': ['whole', 'place', 'place', 'whole', 'place'],
  'banned': ['whole', 'nothing', 'nothing', 'whole', 'nothing'],
  'banned, answered': ['whole', 'place', 'place', 'whole', 'place'],
  'sealed': ['nothing', 'nothing', 'nothing', 'nothing', 'nothing'],
  'sealed, answered': ['place', 'place', 'place', 'place', 'place'],
};
/** What stands in the place of a message that is away. */
const PLACE: Partial<Record<State, string>> = {
  removed: 'Message removed by its author', taken: 'Message removed by a moderator', banned: 'Message removed by the operator', sealed: 'Message removed by the operator',
  folded: 'Message closed after a report',
};
const state = (line: string): State => line.split(',')[0] as State;
const people = (): readonly Member[] => [author, reader, approver, moderator, visitor];
/** One message for each line of the table. Each one is shorter than the one before, so the order of the sizes is not the order of the numbers. */
async function every(): Promise<ReadonlyMap<string, number>> {
  const all = new Map<string, number>();
  for (const line of Object.keys(SHOWN)) all.set(line, await made(state(line), `${line} title`, { answered: line.endsWith('answered'), size: 900 - 50 * all.size }));
  return all;
}
const list = async (who: Member, ask: object = {}): Promise<readonly PostRow[]> => {
  const { status, body } = await who.ask('GET /api/conferences/:id/posts', { id }, ask as never);
  expect(status).toBe(200);
  return body.rows;
};
const read = (who: Member, n: number) => who.ask('GET /api/conferences/:id/posts/:n', { id, n: String(n) });

describe('a message, in each of its states', () => {
  it('opens whole, by its title, by its place or not at all, as the table says, by every way to it', async () => {
    const all = await every();
    for (const [i, who] of people().entries()) {
      const rows = new Map((await list(who)).map((r) => [r.n, r]));
      for (const [line, n] of all) {
        const shown = SHOWN[line]![i]!, said = `${who.name}, ${line}`, title = shown === 'place' ? PLACE[state(line)] : `${line} title`;
        const { status, body } = await read(who, n), row = rows.get(n), words = `Words of ${line} title.`;
        if (shown === 'whole' || shown === 'place') {
          expect([status, body.subject, body.body.slice(0, words.length)], said).toEqual([200, title, shown === 'whole' ? words : '']);
        } else expect([status, body], said).toEqual([404, { error: 'NOT_FOUND' }]);
        // Who decides opens a message that was refused by its number. It can never come back, so their list does not hold it.
        const listed = shown !== 'nothing' && !(line === 'refused' && who !== author);
        expect(row && [row.subject, row.size > 0], said).toEqual(listed ? [title, shown === 'whole'] : undefined);
        if (who === visitor) continue;
        expect((await who.ask('GET /api/conferences/:id/posts/:n/history', { id, n: String(n) })).status, said).toBe(shown === 'whole' ? 200 : 404);
        // A member reports what they read, and nothing else.
        expect('text' in await conferenceAt(env, id).postFor(id, n, who.num), said).toBe(shown === 'whole');
      }
    }
  });
  it('stands at the low end of a list sorted by what the reader cannot see of it, by its number, and in its true place for who reads it', async () => {
    await every();
    for (const who of people()) {
      const all = (await list(who)).map((r) => r.n);
      for (const sort of ['size', 'subject'] as const) for (const down of [false, true]) {
        const rows = await list(who, { sort, down }), up = down ? [...rows].reverse() : rows, said = `${who.name} by ${sort}${down ? ', the other way' : ''}`;
        const closed = (r: PostRow): boolean => (sort === 'size' ? r.size === 0 : Object.values(PLACE).includes(r.subject));
        const key = (r: PostRow) => (sort === 'size' ? r.size : r.subject.replace('Re: ', ''));
        const apart = up.filter(closed), open = up.filter((r) => !closed(r));
        expect(up.map((r) => r.n), said).toEqual([...apart, ...open].map((r) => r.n));
        expect(apart.map((r) => r.n), said).toEqual(apart.map((r) => r.n).sort((x, y) => x - y));
        expect(open.map((r) => r.n), said).toEqual([...open].sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : x.n - y.n)).map((r) => r.n));
        expect(rows.map((r) => r.n).sort((x, y) => x - y), said).toEqual(all);
      }
    }
  });
  it('has no word left thirty days after it was refused, removed or sealed, and keeps its place where an answer stands under it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const all = await every(), stays = ['live', 'pending', 'folded'];
    vi.setSystemTime(Date.now() + 31 * DAY); await settle(id); await settle(id);
    const kept = await whole(id), noted = new Set(await inConf(id, (_, { storage }) => storage.sql.exec<{ n: number }>('SELECT n FROM acts').toArray().map(({ n }) => n)));
    for (const [line, n] of all) {
      expect(kept.includes(`Words of ${line} title`), line).toBe(stays.includes(line));
      if (!stays.includes(line)) expect(noted.has(n), `the notes on ${line}`).toBe(false);
      if (!stays.includes(line)) for (const who of people()) expect([who.name, line, (await read(who, n)).status]).toEqual([who.name, line, line.endsWith('answered') ? 200 : 404]);
    }
  });
});

describe('a decision about a message, in each of its states', () => {
  it('is taken once by who may approve: the same word again changes nothing, and the other word comes too late', async () => {
    const all = await every(), rows = () => inConf(id, (_, { storage }) => storage.sql.exec('SELECT n, state, was, hand, why, ends FROM posts ORDER BY n').toArray()), before = await rows();
    // For who approves and for who moderates, « yes » and then « no ». What they cannot open whole does not exist for them.
    const late = [409, 409], away = [404, 404];
    const ANSWERS: Readonly<Record<string, readonly (readonly number[])[]>> = { live: [[200, 409], [200, 409]], refused: [[409, 200], [409, 200]] };
    for (const [line, n] of all) if (line !== 'pending') {
      const expected = ANSWERS[line] ?? [away, line.startsWith('sealed') ? away : late];
      for (const [i, who] of [approver, moderator].entries()) {
        for (const [j, yes] of [true, false].entries()) expect((await decide(who, n, yes)).status, `${who.name}, ${line}, ${yes}`).toBe(expected[i]![j]);
      }
      for (const who of [author, reader]) expect((await decide(who, n, true)).status, `${who.name}, ${line}`).toBe(403);
    }
    expect(await rows()).toEqual(before);
    const other = await made('pending', 'It waits too');
    expect([(await decide(approver, all.get('pending')!, true)).status, await stateOf(all.get('pending')!)]).toEqual([200, 'live']);
    expect([(await decide(approver, other, false)).status, await stateOf(other)]).toEqual([200, 'refused']);
  });
  it('is the operator’s in any state, and what they open goes back to where it was, never further', async () => {
    const HOW = ['fold', 'open', 'remove', 'seal'] as const;
    /** The state after each act, and then what an opening makes of the one that the operator removed. */
    const AFTER: Readonly<Record<State, readonly [string, string, string, string, string]>> = {
      live: ['folded', 'live', 'removed', 'removed', 'live'],
      pending: ['folded', 'pending', 'removed', 'removed', 'pending'],
      refused: ['refused', 'refused', 'removed', 'removed', 'refused'],
      removed: ['removed', 'too late', 'removed', 'removed', 'removed'],
      taken: ['removed', 'live', 'removed', 'removed', 'live'],
      folded: ['folded', 'live', 'removed', 'removed', 'live'],
      banned: ['removed', 'live', 'removed', 'removed', 'live'],
      sealed: ['too late', 'too late', 'too late', 'removed', 'too late'],
    };
    for (const [from, after] of Object.entries(AFTER) as [State, (typeof AFTER)[State]][]) for (const [i, how] of HOW.entries()) {
      const n = await made(from, `${how} the ${from} one`);
      const act = async (what: (typeof HOW)[number]) => { const said = await shut(n, what); return said === true ? stateOf(n) : said.refused === 'CHANGED' ? 'too late' : said.refused; };
      expect(await act(how), `${how}, ${from}`).toBe(after[i]);
      if (how === 'remove') {
        // Neither its author nor a moderator puts it back.
        for (const who of [author, moderator]) expect((await who.ask('POST /api/conferences/:id/restore', { id }, { n })).status, `${who.name}, ${from}`).not.toBe(200);
        expect(await act('open'), `opened again, ${from}`).toBe(after[4]);
      }
    }
    expect(await whole(id)).not.toMatch(/seal the/);
  });
});
