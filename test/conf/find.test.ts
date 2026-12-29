// follows: proof
// The filter of a conference: whom and what the letters name, compared with what each reader finds in the list, and the list of one person or of one discussion.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt } from '../../workers/bbs/src/ask';
import type { PostRow, Posts, Proposals } from '../../workers/bbs/src/shapes/conf';
import { env, member, visitor, type Member } from '../kit';
import { give, make, operators, play, post } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let author: Member, reader: Member, approver: Member, moderator: Member, id: string;
beforeEach(async () => {
  play();
  [author, reader, approver, moderator] = await Promise.all([member('Zoé Finch'), member('Cy Wren'), member('Di Swan'), member('Ada Lark')]);
  operators.add(moderator.cookie);
  ({ id } = await make(moderator, 'Radio', { supervised: true }));
  expect((await moderator.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' })).status).toBe(200);
  operators.clear();
  expect((await give(moderator, id, approver.num, 'approver')).status).toBe(200);
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const say = async (who: Member, subject: string, parent: number | null = null): Promise<number> => (await post(id, who, subject, { parent })).n;
const decide = async (n: number, yes: boolean) => expect((await moderator.ask('POST /api/conferences/:id/decide', { id }, { n, yes, why: 'Off the subject' })).status).toBe(200);
const find = async (who: Member, q: string, more: object = {}): Promise<Proposals> => {
  const { status, body } = await who.ask('GET /api/conferences/:id/find', { id }, { q, ...more });
  expect(status).toBe(200);
  return body;
};
async function listOf(who: Member, more: object = {}): Promise<readonly PostRow[]> {
  const rows: PostRow[] = [];
  for (let next: string | null | undefined = ''; next !== null && next !== undefined;) {
    const { status, body }: { status: number; body: Posts } = await who.ask('GET /api/conferences/:id/posts', { id }, { ...more, sort: 'at', down: true, ...(next && { next }) } as never);
    expect(status).toBe(200);
    rows.push(...body.rows);
    ({ next } = body);
  }
  return rows;
}
const words = (text: string): readonly string[] => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/^re: /, '').split(/[^\p{L}\p{N}]+/u);
/** The proposals as the list of this reader tells them, the newest message first. */
function told(rows: readonly PostRow[], letters: string): Proposals {
  const live = rows.filter((r) => r.state === 'live'), hit = (text: string): boolean => words(text).some((w) => w.startsWith(letters));
  const people = new Map<string, Proposals['people'][number]>(), subjects = new Map<number, Proposals['subjects'][number]>();
  for (const { from, thread, subject } of live) {
    if (from.id && hit(from.name) && !people.has(from.id)) people.set(from.id, { who: from, count: live.filter((r) => r.from.id === from.id).length });
    if (hit(subject) && !subjects.has(thread)) subjects.set(thread, { thread, subject: subject.replace(/^Re: /, ''), count: live.filter((r) => r.thread === thread).length });
  }
  return { people: [...people.values()].slice(0, 6), subjects: [...subjects.values()].slice(0, 6) };
}
const people = (): readonly Member[] => [author, reader, approver, moderator, visitor];

describe('the letters of the filter', () => {
  it('name what each reader finds in the list, and nothing that is closed to them', async () => {
    const ends: Readonly<Record<string, (n: number) => Promise<unknown>>> = {
      live: (n) => decide(n, true), waiting: async () => undefined, refused: (n) => decide(n, false),
      removed: async (n) => { await decide(n, true); expect((await author.ask('POST /api/conferences/:id/remove', { id }, { n })).status).toBe(200); },
      folded: async (n) => { await decide(n, true); await conferenceAt(env, id).shut(id, n, 'fold', 'Against the rules'); },
    };
    for (const [word, end] of Object.entries(ends)) {
      const topic = await say(moderator, `Harbour ${word}`); await say(moderator, '', topic); await end(await say(author, '', topic)); await end(await say(author, `Lantern ${word}`));
    }
    for (const who of people()) {
      const rows = await listOf(who);
      for (const q of ['har', 'lan', 'zoe', 'fin', 'ada', 'wai', 'ref', 'rem', 'fol', 're', 'inch', 'cy']) expect(await find(who, q), `${who.name}: ${q}`).toEqual(told(rows, q));
      expect((await find(who, 'lan')).subjects.map((s) => s.subject), who.name).toEqual(['Lantern live']);
    }
  });
  it('look past capitals and accents, at the beginning of each word', async () => {
    const n = await say(moderator, 'Les Étés du « phare »'), named = { thread: n, subject: 'Les Étés du « phare »', count: 1 };
    for (const q of ['ete', 'ÉTÉ', 'phare', 'les étés', 'étés du', 'PHA', ' phare ']) expect((await find(reader, q)).subjects, q).toEqual([named]);
    for (const q of ['tes', 'hare', 'es', 'du les', '']) expect(await find(reader, q), q).toEqual({ people: [], subjects: [] });
    expect((await find(reader, '%')).subjects).toEqual([]);
    expect((await find(reader, '_a')).subjects).toEqual([]);
  });
  it('give six people and six discussions at most, the most recent first', async () => {
    const all = await Promise.all(Array.from({ length: 8 }, (_, i) => member(`Sun ${String.fromCharCode(65 + i)}`)));
    const threads: number[] = [];
    for (const one of all) { const n = await say(one, `Sunday ${one.name}`); await decide(n, true); threads.push(n); }
    await say(moderator, '', threads[0]!);
    const { people: who, subjects } = await find(reader, 'sun');
    expect(who.map((p) => [p.who.name, p.count])).toEqual(all.slice(2).reverse().map((p) => [p.name, 1]));
    expect(subjects.map((s) => [s.thread, s.count])).toEqual([[threads[0], 2], ...threads.slice(3).reverse().map((n) => [n, 1])]);
    // The same title seven times is seven discussions.
    const same: number[] = []; for (let i = 0; i < 7; i++) same.push(await say(moderator, 'Fog'));
    expect((await find(reader, 'fog')).subjects.map((s) => s.thread)).toEqual(same.slice(1).reverse());
  });
  it('show the last title that a discussion had, for the letters that it holds', async () => {
    const n = await say(moderator, 'Harbour'); await say(moderator, 'Harbour at night', n); await say(moderator, 'Fog', n);
    expect((await find(reader, 'har')).subjects).toEqual([{ thread: n, subject: 'Harbour at night', count: 3 }]);
    expect((await find(reader, 'fog')).subjects).toEqual([{ thread: n, subject: 'Fog', count: 3 }]);
    // An older title that came back in a message that was closed since is no newer title.
    await conferenceAt(env, id).shut(id, await say(moderator, 'Harbour', n), 'fold', 'Against the rules');
    expect((await find(reader, 'har')).subjects).toEqual([{ thread: n, subject: 'Harbour at night', count: 3 }]);
  });
  it('find no address for a visitor', async () => {
    const n = await say(moderator, 'Write to wanda@example.test');
    expect((await find(reader, 'wanda')).subjects).toEqual([{ thread: n, subject: 'Write to wanda@example.test', count: 1 }]);
    for (const q of ['wanda', 'wan', 'example', 'email']) expect((await find(visitor, q)).subjects, q).toEqual([]);
    expect((await find(visitor, 'write')).subjects).toEqual([{ thread: n, subject: 'Write to [email address]', count: 1 }]);
  });
  it('stay closed to whoever may not see the list', async () => {
    const n = await say(moderator, 'Closed');
    operators.add(moderator.cookie);
    expect((await moderator.ask('PUT /api/conferences/:id', { id }, { hidden: true, everyone: 'none', visitors: 'none' })).status).toBe(200);
    for (const who of [reader, visitor]) for (const answer of [
      await who.ask('GET /api/conferences/:id/find', { id }, { q: 'clo' }), await who.ask('GET /api/conferences/:id/posts', { id }, { who: moderator.num }), await who.ask('GET /api/conferences/:id/posts', { id }, { thread: n }),
    ]) expect([answer.status, answer.body]).toEqual([404, { error: 'NOT_FOUND' }]);
  });
});

describe('the list of one person', () => {
  it('holds their rows of the whole list, by pages, for every reader', async () => {
    const first = await say(moderator, 'Long');
    for (let i = 0; i < 130; i++) { const n = await say(i % 3 ? author : moderator, '', first); if (i % 3 && i % 5) await decide(n, i % 7 > 0); }
    for (const who of people()) {
      const rows = await listOf(who);
      for (const one of [author, moderator, reader]) {
        const theirs = await listOf(who, { who: one.num });
        expect(theirs, `${who.name} reads ${one.name}`).toEqual(rows.filter((r) => r.from.id === one.num));
        const proposed = (await find(who, words(one.name)[0]!)).people[0];
        expect(proposed?.count ?? 0).toBe(theirs.filter((r) => r.state === 'live').length);
      }
      expect(await listOf(who, { thread: first })).toEqual(rows.filter((r) => r.thread === first));
    }
  });
  it('asks for the number of a member and nothing else', async () => {
    for (const who of ['x', 'p_', `p_${'a'.repeat(32)}' OR 1=1`]) expect((await reader.ask('GET /api/conferences/:id/posts', { id }, { who })).status, who).toBe(400);
  });
});
