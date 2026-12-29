// follows: proof
// The discussions of a conference, compared with its list: what each kind of reader finds here is what they find there, in every state of a message, and nothing more.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt } from '../../workers/bbs/src/ask';
import type { Post, PostRow, Talk, Talks } from '../../workers/bbs/src/shapes/conf';
import { env, member, visitor, type Member } from '../kit';
import { give, inConf, make, operators, play, post } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let author: Member, reader: Member, approver: Member, moderator: Member, operator: Member, id: string;
beforeEach(async () => {
  play();
  [author, reader, approver, moderator, operator] = await Promise.all([member('Bo Finch'), member('Cy Wren'), member('Di Swan'), member('Ada Lark'), member('Ed Rook')]);
  operators.add(moderator.cookie);
  ({ id } = await make(moderator, 'Radio', { supervised: true }));
  expect((await moderator.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' })).status).toBe(200);
  operators.clear();
  operators.add(operator.cookie);
  expect((await give(moderator, id, approver.num, 'approver')).status).toBe(200);
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const people = (): readonly Member[] => [author, reader, approver, moderator, operator, visitor];
const decide = async (n: number, yes: boolean) => expect((await moderator.ask('POST /api/conferences/:id/decide', { id }, { n, yes, why: 'Off the subject' })).status).toBe(200);
const remove = async (who: Member, n: number) => expect((await who.ask('POST /api/conferences/:id/remove', { id }, { n, why: 'Off the subject' })).status).toBe(200);
const shut = (n: number, how: 'fold' | 'remove' | 'seal') => conferenceAt(env, id).shut(id, n, how, 'Against the rules');
const END: Readonly<Record<string, (n: number) => Promise<unknown>>> = {
  live: (n) => decide(n, true), pending: async () => undefined, refused: (n) => decide(n, false),
  removed: async (n) => { await decide(n, true); await remove(author, n); }, taken: async (n) => { await decide(n, true); await remove(moderator, n); },
  folded: async (n) => { await decide(n, true); await shut(n, 'fold'); }, banned: async (n) => { await decide(n, true); await shut(n, 'remove'); }, sealed: async (n) => { await decide(n, true); await shut(n, 'seal'); },
};
const say = async (who: Member, subject: string, parent: number | null = null): Promise<number> => (await post(id, who, subject, { parent, body: `Words of ${subject || `an answer to ${parent}`}` })).n;

/** For each state, a discussion whose first message is in it, and one whose newest answer is. Their answers come turn by turn, so no discussion stands in one piece. */
async function every(): Promise<void> {
  const ways = Object.entries(END), first: number[] = [], late: number[] = [];
  for (const [state] of ways) { first.push(await say(author, `${state} first`)); late.push(await say(moderator, `${state} last`)); }
  for (let turn = 0; turn < 5; turn++) for (const [i] of ways.entries()) await say(moderator, '', turn % 2 ? late[i]! : first[i]!);
  const ends: number[] = [];
  for (const [i] of ways.entries()) ends.push(await say(author, '', late[i]!));
  for (const [i, [, end]] of ways.entries()) { await end(first[i]!); await end(ends[i]!); }
}
/** The whole list, by its pages, as the reader has it today. */
async function listOf(who: Member, more: object = {}): Promise<readonly PostRow[]> {
  const rows: PostRow[] = [];
  for (let next = true; next;) {
    const { status, body } = await who.ask('GET /api/conferences/:id/posts', { id }, { ...more, ...(rows.length && { before: rows[0]!.n }) } as never);
    expect(status).toBe(200);
    rows.unshift(...body.rows);
    next = body.more;
  }
  return rows;
}
async function talksOf(who: Member, down: boolean, more: object = {}): Promise<readonly Talk[]> {
  const rows: Talk[] = [];
  for (let next: string | null = ''; next !== null;) {
    const answer: { status: number; body: Talks } = await who.ask('GET /api/conferences/:id/talks', { id }, { ...more, down, ...(next && { next }) } as never);
    expect(answer.status).toBe(200);
    rows.push(...answer.body.rows);
    expect(answer.body.more).toBe(answer.body.next !== null);
    ({ next } = answer.body);
  }
  return rows;
}
/** The discussions as the list tells them. */
function told(rows: readonly PostRow[], down: boolean): readonly Talk[] {
  const all = [...Map.groupBy(rows, (r) => r.thread).values()].map((g) => g.sort((a, b) => a.n - b.n)).sort((a, b) => (down ? -1 : 1) * (a.at(-1)!.n - b.at(-1)!.n));
  return all.map(([topic, ...answers]) => ({ topic: topic!, last: answers.slice(-3).reverse(), answers: answers.length, newest: answers.map((r) => r.n).reverse().slice(0, 50) }));
}

describe('the discussions of a conference', () => {
  it('are the messages of the list, for every reader and in both orders', async () => {
    await every();
    for (const who of people()) {
      const rows = await listOf(who);
      expect(rows.length, who.name).toBeGreaterThan(20);
      for (const down of [true, false]) expect(await talksOf(who, down), `${who.name}, ${down ? 'newest' : 'oldest'} first`).toEqual(told(rows, down));
    }
  });
  it('do not move for an answer that the reader cannot see', async () => {
    const [old, fresh] = [await say(moderator, 'Old'), await say(moderator, 'Fresh')], waits = await say(author, '', old);
    const order = async (who: Member) => (await talksOf(who, true)).map((t) => t.topic.n);
    expect(await order(visitor)).toEqual([fresh, old]);
    expect(await order(author)).toEqual([old, fresh]);
    await decide(waits, false);
    expect([await order(reader), await order(author)]).toEqual([[fresh, old], [old, fresh]]);
  });
  it('come by pages of thirty, each one once', async () => {
    for (let i = 0; i < 64; i++) await say(moderator, `Subject ${i}`);
    for (let i = 0; i < 64; i += 3) await say(moderator, '', i + 1);
    const rows = await listOf(reader);
    for (const down of [true, false]) expect(await talksOf(reader, down)).toEqual(told(rows, down));
    const { body } = await reader.ask('GET /api/conferences/:id/talks', { id }, {});
    expect([body.rows.length, body.more, body.next]).toEqual([30, true, String(Math.max(body.rows[29]!.topic.n, ...body.rows[29]!.newest))]);
  });
  it('give their older answers twenty at a time, down to the first one', async () => {
    const thread = await say(moderator, 'Long');
    for (let i = 0; i < 55; i++) await say(i % 9 === 4 ? author : moderator, '', i % 3 ? thread : thread + i);
    for (const who of people()) {
      const answers = (await listOf(who)).filter((r) => r.thread === thread && r.n !== thread).reverse(), got: PostRow[] = [];
      let before = 1_000, pages = 0;
      for (let more = true; more; pages++) {
        const { status, body } = await who.ask('GET /api/conferences/:id/talks/:n', { id, n: String(thread) }, { before });
        expect(status).toBe(200);
        expect(body.rows.length).toBeLessThanOrEqual(20);
        got.push(...body.rows); ({ more } = body);
        before = got.at(-1)!.n;
      }
      expect(got, who.name).toEqual(answers);
      expect(pages).toBe(Math.ceil(answers.length / 20));
    }
  });
  it('stay closed to whoever may not see the list', async () => {
    const n = await say(moderator, 'Closed');
    operators.add(moderator.cookie);
    expect((await moderator.ask('PUT /api/conferences/:id', { id }, { hidden: true, everyone: 'none', visitors: 'none' })).status).toBe(200);
    for (const who of [reader, visitor]) for (const answer of [
      await who.ask('GET /api/conferences/:id/talks', { id }, {}), await who.ask('GET /api/conferences/:id/talks/:n', { id, n: String(n) }, { before: 99 }),
      await who.ask('GET /api/conferences/:id/posts/:n/above', { id, n: String(n) }, {}),
    ]) expect([answer.status, answer.body]).toEqual([404, { error: 'NOT_FOUND' }]);
  });
  it('show no text to whoever sees the titles alone', async () => {
    const n = await say(moderator, 'Titles'), up = await say(moderator, '', n);
    expect((await moderator.ask('PUT /api/conferences/:id', { id }, { everyone: 'browser', visitors: 'none' })).status).toBe(200);
    expect((await reader.ask('GET /api/conferences/:id/talks', { id }, {})).status).toBe(200);
    const [alone, above] = [await reader.ask('GET /api/conferences/:id/posts/:n', { id, n: String(up) }), await reader.ask('GET /api/conferences/:id/posts/:n/above', { id, n: String(up) }, {})];
    expect([above.status, above.body]).toEqual([alone.status, alone.body]);
    expect(above.status).not.toBe(200);
  });
});

describe('a message with what it answers', () => {
  it('gives each message above as the reader opens it alone, and passes over the others', async () => {
    let up: number | null = null;
    const chain: number[] = [];
    for (const [state, end] of Object.entries(END)) {
      const n = await say(author, state, up);
      up = await say(moderator, `after ${state}`, n);
      chain.push(n, up);
      // Once it is answered: nobody can answer what is already out of sight.
      await end(n);
    }
    for (const who of people()) for (const n of chain) {
      const alone = async (one: number): Promise<Post | null> => { const { status, body } = await who.ask('GET /api/conferences/:id/posts/:n', { id, n: String(one) }); return status === 200 ? body : null; };
      const { status, body } = await who.ask('GET /api/conferences/:id/posts/:n/above', { id, n: String(n) }, {}), said = `${who.name}, ${n}`, own = await alone(n);
      expect(status, said).toBe(own ? 200 : 404);
      if (!own) continue;
      const above = (await Promise.all(chain.slice(0, chain.indexOf(n)).reverse().map(alone))).filter((p) => p !== null);
      expect([body.post, body.above], said).toEqual([own, above.slice(0, 10)]);
      expect(body.more, said).toBe(above.length > 10);
    }
  });
  it('gives ten at most, says that there are more, and goes on from the last one', async () => {
    let up: number | null = null;
    for (let i = 0; i < 25; i++) up = await say(moderator, '', up);
    const got: number[] = [];
    for (let n = up!, more = true; more;) {
      const { body } = await visitor.ask('GET /api/conferences/:id/posts/:n/above', { id, n: String(n) }, {});
      got.push(...body.above.map((p) => p.n)); ({ more } = body);
      n = got.at(-1)!;
    }
    expect(got).toEqual(Array.from({ length: 24 }, (_, i) => 24 - i));
  });
  it('stops at a weight of text, and the nearest message always comes', async () => {
    let up: number | null = null;
    for (let i = 0; i < 4; i++) up = (await post(id, moderator, '', { parent: up, body: 'w'.repeat(180_000) })).n;
    const last = await say(moderator, 'Short', up), ask = async (n: number) => (await visitor.ask('GET /api/conferences/:id/posts/:n/above', { id, n: String(n) }, {})).body;
    const first = await ask(last), rest = await ask(first.above.at(-1)!.n);
    expect([first.above.map((p) => p.n), first.more]).toEqual([[4, 3], true]);
    expect([rest.above.map((p) => p.n), rest.more]).toEqual([[2, 1], false]);
  });
  it('goes past a long run of messages that this reader does not see', async () => {
    const top = await say(moderator, 'Top');
    let up = top;
    for (let i = 0; i < 30; i++) up = await say(author, `waits ${i}`, up);
    const end = await say(moderator, 'End', up);
    expect((await visitor.ask('GET /api/conferences/:id/posts/:n/above', { id, n: String(end) }, {})).body).toMatchObject({ above: [{ n: top }], more: false });
  });
  it('counts one reading, however many messages stand above', async () => {
    let up: number | null = null;
    for (let i = 0; i < 12; i++) up = await say(moderator, '', up);
    const seen = await inConf(id, (conference) => { const may = vi.spyOn(conference, 'may'); conference.above(id, reader.num, up!); return may.mock.calls.length; });
    expect(seen).toBe(1);
  });
  it('keeps a discussion of ten thousand answers quick', async () => {
    const n = await say(moderator, 'Crowd');
    await say(moderator, 'Quiet');
    const read = await inConf(id, (conference, { storage }) => {
      storage.sql.exec(`WITH RECURSIVE more (i) AS (SELECT 3 UNION ALL SELECT i + 1 FROM more WHERE i < 10002)
        INSERT INTO posts (n, draft, who, name, fold, subject, key, at, size, files, held, state, shown, kept, was, thread, parent, depth, folder, about, why, hand, ends, body)
        SELECT i, 'd' || i, who, name, fold, subject, key, at, size, files, held, 'live', 1, 1, NULL, ?1, ?1, 1, NULL, '', '', NULL, NULL, 'x' FROM more, posts WHERE n = ?1`, n);
      const at = performance.now(), page = conference.talks(id, reader.num, {});
      return { ms: performance.now() - at, rows: 'rows' in page ? page.rows.map((t) => [t.topic.n, t.answers]) : page };
    });
    expect(read.rows).toEqual([[n, 10_000], [n + 1, 0]]);
    expect(read.ms).toBeLessThan(500);
  });
});
