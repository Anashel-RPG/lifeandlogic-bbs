// follows: proof
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Refusal } from '#hub-core/door/refusal';
import { wayBack, type CopyState } from '#hub-core/object/copy';
import { eraseHere } from '#hub-core/object/erase';
import { conferenceAt, from, personAt } from '../../workers/bbs/src/ask';
import { hold } from '../../workers/bbs/src/files/holds';
import { Desk } from '../../workers/bbs/src/index';
import type { Part } from '../../workers/bbs/src/inside';
import { titleKey } from '../../workers/bbs/src/conf/letters';
import { answerTitle } from '../../workers/bbs/src/conf/rules';
import { REMOVED, type SortBy } from '../../workers/bbs/src/shapes/base';
import type { PostRow } from '../../workers/bbs/src/shapes/conf';
import { DAY, env, HOUR, member, visitor, type Member } from '../kit';
import { draft, drafts, got, save, sendDraft, settle as mailed, to, write } from '../mail/kit';
import { board, file, give, inConf, listen, log, make, moves, newPost, operators, play, post, send, settle, since, told, waits, whole, words, type Open } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let a: Member, b: Member, c: Member, id: string;
beforeEach(async () => { play(); [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]); ({ id } = await make(a, 'Radio')); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
const list = async (who: Member, ask: Record<string, unknown> = {}, at = id) => (await who.ask('GET /api/conferences/:id/posts', { id: at }, ask as never)).body;
const read = (who: Member, n: number, at = id) => who.ask('GET /api/conferences/:id/posts/:n', { id: at, n: String(n) });
const history = async (who: Member, n: number) => (await who.ask('GET /api/conferences/:id/posts/:n/history', { id, n: String(n) })).body.rows;
const decide = (who: Member, n: number, yes: boolean, why?: string) => who.ask('POST /api/conferences/:id/decide', { id }, { n, yes, ...(why && { why }) });
const remove = (who: Member, n: number, why?: string) => who.ask('POST /api/conferences/:id/remove', { id }, { n, ...(why && { why }) });
const restore = (who: Member, n: number) => who.ask('POST /api/conferences/:id/restore', { id }, { n });
const supervise = () => a.ask('PUT /api/conferences/:id', { id }, { supervised: true });

describe('a post', () => {
  it('has one number for each sending, without a hole, and the same one twice is one', async () => {
    const what = newPost(b, 'Aerials');
    expect([await send(id, what), await send(id, what), await send(id, newPost(c, 'Valves', { id: what.id }))]).toEqual([{ n: 1, state: 'live' }, { n: 1, state: 'live' }, { n: 2, state: 'live' }]);
    expect(await send(id, newPost(c, 'Glass'))).toEqual({ n: 3, state: 'live' });
    expect((await list(a)).rows.map((r) => [r.n, r.from.name, r.subject])).toEqual([[1, 'Bo Finch', 'Aerials'], [2, 'Cy Wren', 'Valves'], [3, 'Cy Wren', 'Glass']]);
  });
  it('is told to the search, to the lobby and to the open pages', async () => {
    const line = await listen(c, id);
    await post(id, b, 'Aerials', { files: [file('plan.txt', 'A drawing')] }); await settle(id);
    expect(words.get(`${id} 1`)).toEqual({ conference: id, n: 1, from: b.num, subject: 'Aerials', body: 'The text of Aerials', at: expect.any(Number) as number, files: 'plan.txt A drawing' });
    expect(moves).toMatchObject([{ id, last: 1 }]);
    await vi.waitFor(() => { expect(line.words()).toEqual([{ say: 'posts', last: 1, v: (expect.any(Number) as number) }]); });
  });
  it('tells the lobby once a second at most, with the newest number', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = Date.now();
    for (let i = 1; i <= 5; i++) { await post(id, b, `Post ${i}`); await runDurableObjectAlarm(conferenceAt(env, id)); }
    expect(moves.map((m) => m.last)).toEqual([1]);
    vi.setSystemTime(start + 1500);
    await vi.waitFor(async () => { await settle(id); expect(moves.map((m) => m.last)).toEqual([1, 5]); }, { timeout: 10_000 });
  });
  it('a discussion keeps its own rows, whatever the titles', async () => {
    await post(id, a, 'Aerials'); await post(id, b, '', { parent: 1 }); await post(id, b, 'Aerials'); await post(id, c, '', { parent: 2 });
    expect((await list(b, { thread: 1 })).rows.map((r) => [r.n, r.parent, r.depth])).toEqual([[1, null, 0], [2, 1, 1], [4, 2, 2]]);
    expect((await list(b, { thread: 3 })).rows.map((r) => r.n)).toEqual([3]);
    expect((await read(b, 4)).body.answers).toEqual({ kind: 'post', conference: id, n: 2 });
  });
  it('the titles of the answers count', async () => {
    await post(id, a, 'Aerials');
    for (const parent of [1, 2, 3]) await post(id, b, '', { parent });
    expect((await list(a)).rows.map((r) => r.subject)).toEqual(['Aerials', 'Re: Aerials', 'Re(2): Aerials', 'Re(3): Aerials']);
    expect([answerTitle('RE: x'), answerTitle('Re(9): x'), titleKey('Re(3): Re: Élan'), titleKey('Real things')]).toEqual(['Re(2): x', 'Re(10): x', 'elan', 'real things']);
  });
});

describe('a list sorted by a heading', () => {
  it('holds the whole order beyond the page, turns over, and each row comes once', async () => {
    const people = [a, b, c, await member('Élan Dove')];
    for (let i = 0; i < 130; i++) await post(id, people[i % 4]!, `${String((i * 37) % 130).padStart(3, '0')} title`, { body: 'x'.repeat((i * 53) % 400) });
    const all = async (sort: SortBy, down: boolean): Promise<PostRow[]> => {
      const rows: PostRow[] = [];
      for (let next: string | null | undefined; ;) {
        const page = await list(b, { sort, down, next });
        expect(page.rows.length).toBeLessThanOrEqual(50);
        rows.push(...page.rows);
        next = page.next;
        expect(page.more).toBe(Boolean(next));
        if (!next) return rows;
      }
    };
    const value: Record<SortBy, (r: PostRow) => string | number> = { who: (r) => r.from.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), size: (r) => r.size, subject: (r) => r.subject, at: (r) => r.at };
    for (const sort of ['who', 'size', 'subject', 'at'] as const) {
      const up = await all(sort, false), down = await all(sort, true), values = up.map(value[sort]);
      expect(new Set(up.map((r) => r.n)).size).toBe(130);
      expect(values).toEqual([...values].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)));
      expect(down.map((r) => r.n)).toEqual(up.map((r) => r.n).reverse());
    }
  });
  it('tells nothing of what a reader cannot open: neither by a number given as the next page, nor by the place of a row', async () => {
    operators.add(a.cookie); await a.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' }); operators.clear();
    const at = conferenceAt(env, id), SECRET = 'mmm the hidden title', big = { body: 'x'.repeat(700) };
    await post(id, b, 'aaa'); await post(id, b, 'zzz', { body: 'y'.repeat(900) });
    const refused = (await post(id, b, SECRET, big)).n, removed = (await post(id, b, SECRET, big)).n, folded = (await post(id, b, SECRET, big)).n;
    const answered = (await post(id, b, SECRET, big)).n; await post(id, c, 'bbb', { parent: answered });
    await remove(b, removed); await remove(b, answered); await at.shut(id, folded, 'fold', '');
    await supervise(); const waiting = (await post(id, b, SECRET, big)).n;
    await inConf(id, (_, { storage }) => { storage.sql.exec("UPDATE posts SET state = 'refused', shown = 0 WHERE n = ?", refused); });
    const page = async (who: Member, ask: object) => who.ask('GET /api/conferences/:id/posts', { id }, ask as never);
    for (const who of [c, visitor]) for (const down of [false, true]) {
      // What this reader does not find in the list is no place to begin from.
      for (const sort of ['subject', 'size', 'who', 'at'] as const) for (const next of [refused, removed, ...(who === visitor ? [waiting] : []), 99]) {
        expect((await page(who, { sort, down, next: String(next) })).body, `${who.name} ${sort} ${next}`).toMatchObject({ error: 'NOT_FOUND' });
      }
      // The closed ones stand together, by number, at the low end.
      const apart = { subject: [folded, answered], size: [folded, answered, ...(who === visitor ? [] : [waiting])] };
      for (const sort of ['subject', 'size'] as const) {
        const rows = (await page(who, { sort, down })).body.rows.map((r) => r.n), low = down ? [...rows].reverse() : rows;
        expect(low.slice(0, apart[sort].length), `${who.name} ${sort} ${down}`).toEqual(apart[sort]);
      }
    }
    // Their author and who decides read them, so they stand in their true place.
    for (const who of [a, b]) expect((await page(who, { sort: 'subject' })).body.rows.map((r) => r.subject).slice(0, 3), who.name).toEqual(['aaa', 'bbb', SECRET]);
  });
  it('comes whole, page after page, when many of its rows are closed to the reader', async () => {
    await supervise();
    for (let i = 0; i < 120; i++) await post(id, i % 2 ? a : b, `${String((i * 37) % 120).padStart(3, '0')} title`, { body: 'x'.repeat((i * 53) % 400) });
    for (const sort of ['size', 'subject'] as const) for (const down of [false, true]) {
      const rows: PostRow[] = [];
      for (let next: string | null | undefined; ;) { const page = await list(c, { sort, down, next }); rows.push(...page.rows); if (!(next = page.next)) break; }
      expect(new Set(rows.map((r) => r.n)).size).toBe(120);
      const value = (r: PostRow): string | number => (sort === 'size' ? r.size : r.subject), values = rows.map(value), low = down ? [...values].reverse() : values;
      expect(low).toEqual([...low].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)));
    }
  });
  it('by number: the newest page, those before it, and what came after', async () => {
    for (let i = 1; i <= 120; i++) await post(id, a, `Post ${i}`);
    const first = await list(b), before = await list(b, { before: first.rows[0]!.n }), numbers = (p: { rows: readonly PostRow[] }) => [p.rows[0]?.n, p.rows.at(-1)?.n, p.rows.length];
    expect([numbers(first), first.more, first.last]).toEqual([[71, 120, 50], true, 120]);
    expect([numbers(before), before.more]).toEqual([[21, 70, 50], true]);
    const after = await list(b, { after: 100 });
    expect([numbers(after), after.more]).toEqual([[101, 120, 20], false]);
  });
});

describe('a conference that is supervised', () => {
  beforeEach(async () => { await supervise(); });
  it('shows the title of what waits and nothing else, on every way to it', async () => {
    const { n, state } = await post(id, b, 'Aerials', { files: [file('plan.txt')] });
    expect(state).toBe('pending');
    expect((await list(c)).rows).toEqual([expect.objectContaining({ n, subject: 'Aerials', state: 'pending', size: 0, files: 0 })]);
    expect((await read(c, n)).status).toBe(404);
    expect((await c.ask('GET /api/conferences/:id/posts/:n/history', { id, n: String(n) })).status).toBe(404);
    expect(await conferenceAt(env, id).postFor(id, n, c.num)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(JSON.stringify([await list(c), await list(c, { sort: 'who' }), await list(c, { thread: n })])).not.toContain('The text');
    expect((await read(b, n)).body).toMatchObject({ state: 'pending', body: 'The text of Aerials' });
    expect((await list(b)).rows[0]).toMatchObject({ files: 1 });
    expect((await read(a, n)).body.attached).toEqual([{ id: 'f-plantxt', name: 'plan.txt', size: 1000, type: 'txt', print: 'abc', path: `/files/c/${id}/${n}/f-plantxt` }]);
    await settle(id);
    expect(words.size).toBe(0);
    expect(waits.at(-1)).toEqual([id, 'Radio', 1, false]);
    expect((await a.ask('GET /api/conferences/:id', { id })).body.pending).toBe(1);
    expect((await c.ask('GET /api/conferences/:id', { id })).body.pending).toBe(0);
  });
  it('a visitor sees no title that waits', async () => {
    operators.add(a.cookie); await a.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' });
    await post(id, b, 'Aerials');
    expect((await list(visitor)).rows).toEqual([]);
    expect((await list(c)).rows).toHaveLength(1);
  });
  it('approved, everybody reads it at once and its author knows', async () => {
    const { n } = await post(id, b, 'Aerials'), line = await listen(c, id);
    expect((await decide(c, n, true)).body.error).toBe('CLOSED');
    for (let i = 0; i < 2; i++) expect((await decide(a, n, true)).status).toBe(200);
    expect((await read(c, n)).body.body).toBe('The text of Aerials');
    await vi.waitFor(() => { expect(line.words()).toMatchObject([{ say: 'changed', n }]); });
    await settle(id);
    expect(told).toMatchObject([{ to: b.num, conference: id, name: 'Radio', n, state: 'live', by: { id: a.num } }]);
    expect(words.has(`${id} ${n}`)).toBe(true);
    expect(waits.at(-1)).toEqual([id, 'Radio', 0, false]);
    expect((await decide(a, n, false, 'Changed my mind')).body).toMatchObject({ error: 'CHANGED' });
  });
  it('refused, its author gets the reason and the text, and nobody else learns of it', async () => {
    await post(id, a, 'Rules');
    const { n } = await post(id, b, 'Aerials', { parent: 1, files: [file('plan.txt')] });
    expect((await decide(a, n, false)).body).toMatchObject({ error: 'BAD_REQUEST', why: 'empty' });
    expect((await decide(a, n, false, 'Off the subject')).status).toBe(200);
    await settle(id);
    expect(told).toMatchObject([{ to: b.num, state: 'refused', why: 'Off the subject', draft: { id: `back-${id.slice(2)}-${n}`, subject: 'Aerials', body: 'The text of Aerials', files: ['f-plantxt'], parent: { kind: 'post', conference: id, n: 1 } } }]);
    expect((await read(b, n)).body).toMatchObject({ state: 'refused', why: 'Off the subject' });
    expect([(await read(c, n)).status, (await list(c)).rows.map((r) => r.n), (await list(c)).gone]).toEqual([404, [1], [2]]);
    expect(log).toMatchObject([{ act: 'conference changed' }, { act: 'post refused', who: a.num, on: `${n}.${id}`, why: 'Off the subject' }]);
  });
  it('who approves writes without waiting', async () => {
    await give(a, id, b.num, 'approver');
    expect((await post(id, b, 'Aerials')).state).toBe('live');
  });
});

it('the first posts of a new member wait when the board asks for it, until one is approved', async () => {
  board.holdNew = true;
  since.set(b.num, Date.now() - HOUR); since.set(c.num, Date.now() - 8 * DAY);
  expect([(await post(id, b, 'Hello')).state, (await post(id, c, 'Hello')).state, (await post(id, a, 'Hello')).state]).toEqual(['pending', 'live', 'live']);
  await decide(a, 1, true);
  expect((await post(id, b, 'Again')).state).toBe('live');
});

describe('a post that is removed', () => {
  it('by its author keeps its place when it has an answer, and leaves the list when it has none', async () => {
    await post(id, b, 'Aerials'); await post(id, c, '', { parent: 1 }); await post(id, b, 'Alone');
    expect((await remove(c, 1, 'I want to')).body.error).toBe('CLOSED');
    for (const n of [1, 3]) for (let i = 0; i < 2; i++) expect((await remove(b, n)).status).toBe(200);
    expect((await list(c)).rows).toEqual([expect.objectContaining({ n: 1, subject: REMOVED, state: 'removed', size: 0 }), expect.objectContaining({ n: 2 })]);
    expect((await read(c, 1)).body).toMatchObject({ state: 'removed', body: '', subject: REMOVED });
    expect((await read(c, 3)).status).toBe(404);
    expect((await read(b, 3)).body.body).toBe('The text of Alone');
    // The answer leaves too, so the place that it held goes with it.
    await remove(c, 2);
    expect((await list(a)).gone).toEqual([1, 2, 3]);
    expect((await list(await member('Dee Rook'))).rows).toEqual([]);
    await settle(id);
    expect([words.size, told]).toEqual([0, []]);
  });
  it('comes back for 30 days, by the hand that removed it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const files = [file('plan.txt')], sent = newPost(b, 'Aerials', { files });
    await env.FILES.put(files[0]!.key, 'the plan'); await hold(env.FILES, files, `${id}.${sent.id}`);
    await send(id, sent); await post(id, b, 'Valves');
    expect((await remove(a, 1)).body).toMatchObject({ error: 'BAD_REQUEST', why: 'empty' });
    await remove(a, 1, 'Off the subject'); await remove(b, 2);
    expect((await restore(b, 1)).body.error).toBe('CLOSED');
    expect((await restore(a, 2)).body.error).toBe('CLOSED');
    expect([(await restore(a, 1)).status, (await restore(b, 2)).status]).toEqual([200, 200]);
    expect((await read(c, 1)).body.body).toBe('The text of Aerials');
    await settle(id);
    expect(told.map((t) => [t.state, t.why])).toEqual([['removed', 'Off the subject'], ['live', '']]);
    await remove(a, 1, 'Again');
    vi.setSystemTime(Date.now() + 29 * DAY); await settle(id);
    expect(await env.FILES.head(files[0]!.key)).not.toBeNull();
    vi.setSystemTime(Date.now() + 2 * DAY); await settle(id); await settle(id);
    expect(await whole(id)).not.toContain('Aerials');
    expect(await env.FILES.head(files[0]!.key)).toBeNull();
    expect((await restore(a, 1)).status).toBe(404);
    expect((await post(id, b, 'Later')).n).toBe(3);
  });
  it('comes back by its author only where they may write now, and waits where a new one would wait', async () => {
    for (const title of ['Aerials', 'Valves', 'Masts', 'Coils']) await post(id, b, title);
    for (const n of [1, 2, 3, 4]) await remove(b, n);
    for (const role of ['reader', 'browser'] as const) { await give(a, id, b.num, role); expect((await restore(b, 1)).body).toMatchObject({ error: 'CLOSED', why: 'reader' }); }
    expect((await read(c, 1)).status).toBe(404);
    await give(a, id, b.num, 'contributor');
    expect((await restore(b, 1)).status).toBe(200); expect((await read(c, 1)).body).toMatchObject({ state: 'live' });
    await supervise();
    expect((await restore(b, 2)).status).toBe(200);
    expect((await read(c, 2)).status).toBe(404); expect((await read(b, 2)).body).toMatchObject({ state: 'pending' });
    await settle(id); expect(waits.at(-1)).toEqual([id, 'Radio', 1, false]); expect(words.has(`${id} 2`)).toBe(false);
    expect((await decide(a, 2, true)).status).toBe(200); expect((await read(c, 2)).body).toMatchObject({ state: 'live' });
    // Who approves here writes without waiting, and puts back without waiting.
    await give(a, id, b.num, 'approver'); expect((await restore(b, 3)).status).toBe(200); expect((await read(c, 3)).body).toMatchObject({ state: 'live' });
    // The first posts of a new member wait. So does the first one that they put back.
    await a.ask('PUT /api/conferences/:id', { id }, { supervised: false });
    await post(id, c, 'Tuners'); await remove(c, 5);
    board.holdNew = true; since.set(c.num, Date.now());
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(Date.now() + 60_000);
    expect((await restore(c, 5)).status).toBe(200); expect((await read(c, 5)).body).toMatchObject({ state: 'pending' });
  });
  it('taken back by the id of its sending, before or after it arrived', async () => {
    const sent = newPost(b, 'Aerials'), late = newPost(b, 'Valves'), at = conferenceAt(env, id);
    await send(id, sent);
    for (const what of [sent, late, late]) expect(await at.takeBack(id, b.num, what.id)).toBe('gone');
    expect(await at.takeBack(id, c.num, sent.id)).toBe('gone');
    expect(await send(id, late)).toEqual({ n: 0, state: 'removed' });
    expect((await list(c)).rows).toEqual([]);
    expect((await history(b, 1)).map((h) => h.act)).toEqual(['sent', 'unsent']);
  });
});

describe('the operator', () => {
  it('folds, opens again, removes, and what an author removed stays removed', async () => {
    const at = conferenceAt(env, id);
    await post(id, b, 'Aerials'); await post(id, c, 'Valves');
    expect(await at.postFor(id, 1)).toMatchObject({ about: { id: b.num }, title: 'Aerials', text: 'The text of Aerials' });
    for (let i = 0; i < 2; i++) expect(await at.shut(id, 1, 'fold', 'a report')).toBe(true);
    expect((await read(c, 1)).body).toMatchObject({ state: 'folded', body: '' });
    await settle(id); expect(words.has(`${id} 1`)).toBe(false);
    await at.shut(id, 1, 'open', ''); await settle(id);
    expect((await read(c, 1)).body.body).toBe('The text of Aerials'); expect(words.has(`${id} 1`)).toBe(true);
    await at.shut(id, 1, 'remove', 'Against the rules'); await settle(id);
    expect((await read(c, 1)).status).toBe(404);
    expect(told).toMatchObject([{ to: b.num, state: 'removed', why: 'Against the rules', by: { id: null } }]);
    expect((await restore(a, 1)).body.error).toBe('CLOSED');
    // Why it came back is in the letter of its author, and no reader of the post learns it.
    await at.shut(id, 1, 'open', 'The report was a mistake'); await settle(id);
    expect(told.at(-1)).toMatchObject({ to: b.num, state: 'live', why: 'The report was a mistake' });
    for (const who of [a, b, c]) expect((await read(who, 1)).body).toMatchObject({ state: 'live' });
    for (const who of [a, b, c]) expect((await read(who, 1)).body).not.toHaveProperty('why');
    await remove(c, 2);
    expect(await at.shut(id, 2, 'open', '')).toEqual({ refused: 'CHANGED', why: 'old' });
  });
  it('decides last: what was removed before by somebody else is put back by nobody', async () => {
    const at = conferenceAt(env, id);
    await post(id, b, 'Aerials'); await post(id, b, 'Valves');
    await remove(b, 1); await remove(a, 2, 'Off the subject');
    const ends = await inConf(id, (_, { storage }) => storage.sql.exec<{ ends: number }>('SELECT ends FROM posts WHERE n = 1').one().ends);
    for (const n of [1, 2]) for (let i = 0; i < 2; i++) expect(await at.shut(id, n, 'remove', 'Against the rules')).toBe(true);
    for (const n of [1, 2]) for (const who of [a, b]) expect((await restore(who, n)).body.error, `${who.name} ${n}`).toBe('CLOSED');
    for (const n of [1, 2]) expect((await read(c, n)).status).toBe(404);
    expect((await history(b, 1)).filter((h) => h.act !== 'read').map((h) => [h.act, h.who.id])).toEqual([['sent', b.num], ['removed', b.num], ['removed', null]]);
    // The text leaves 30 days after the first removal, as it was said to its author.
    expect(await inConf(id, (_, { storage }) => storage.sql.exec<{ ends: number }>('SELECT ends FROM posts WHERE n = 1').one().ends)).toBe(ends);
    await settle(id);
    expect(told.filter((t) => t.by.id === null).map((t) => [t.n, t.state, t.why]).sort()).toEqual([[1, 'removed', 'Against the rules'], [2, 'removed', 'Against the rules']]);
    // Opened by the operator, the first one is still removed by its author, who may put it back.
    for (const n of [1, 2]) expect(await at.shut(id, n, 'open', 'A mistake')).toBe(true);
    expect([(await read(c, 1)).status, (await read(c, 2)).status]).toEqual([404, 200]);
    expect((await restore(b, 1)).status).toBe(200); expect((await read(c, 1)).body).toMatchObject({ state: 'live' });
  });
  it('keeps its fold: a post that was folded comes back folded, whoever removed it', async () => {
    const at = conferenceAt(env, id), state = async (n: number) => (await read(c, n)).body.state;
    for (const title of ['Aerials', 'Valves', 'Masts']) await post(id, b, title);
    await at.shut(id, 1, 'fold', ''); await at.shut(id, 2, 'fold', '');
    await remove(b, 1); await remove(a, 2, 'Off the subject'); await remove(b, 3);
    // The report came while the post was away.
    await at.shut(id, 3, 'fold', '');
    for (const [who, n] of [[b, 1], [a, 2], [b, 3]] as const) { expect((await restore(who, n)).status).toBe(200); expect(await state(n), String(n)).toBe('folded'); expect((await read(c, n)).body.body).toBe(''); }
    await settle(id); expect(words.size).toBe(0);
    // The operator lifts it, also while its author has it away.
    await at.shut(id, 1, 'open', ''); expect(await state(1)).toBe('live');
    await remove(b, 3); expect(await at.shut(id, 3, 'open', '')).toBe(true); expect((await read(c, 3)).status).toBe(404);
    await restore(b, 3); expect(await state(3)).toBe('live');
    // One that waited for a yes still waits under its fold.
    await supervise(); const { n } = await post(id, b, 'Coils');
    await at.shut(id, n, 'fold', ''); await remove(b, n); await restore(b, n); await at.shut(id, n, 'open', '');
    expect((await read(b, n)).body.state).toBe('pending'); expect((await read(c, n)).status).toBe(404);
  });
  it('gets a reported post with where it was, and alone when the conference is private', async () => {
    const outer = await make(a, 'Family', { hidden: true }), inner = await make(a, 'Money', { parent: outer.id });
    for (const [at, name, around] of [[id, 'Radio', 2], [outer.id, 'Family', 0], [inner.id, 'Money', 0]] as const) {
      const { n } = await post(at, a, 'One'); for (const title of ['Two', 'Three']) await post(at, a, title, { parent: n });
      const item = await conferenceAt(env, at).postFor(at, n + 1, a.num);
      expect(item).toMatchObject({ text: 'The text of Two', to: [{ kind: 'conference', id: at, name }] });
      // The one that came before it, then the one that came after it, which says so.
      expect((item as unknown as { around: { text: string; after?: true }[] }).around.map((p) => [p.text, p.after === true])).toEqual([['The text of One', false], ['The text of Three', true]]
        .slice(0, around));
    }
  });
  it('seals a post: its words leave at once, for everybody, and it never opens again', async () => {
    const at = conferenceAt(env, id);
    await post(id, b, 'Aerials', { files: [file('hidden map.txt')] });
    for (let i = 0; i < 2; i++) expect(await at.shut(id, 1, 'seal', 'the law')).toBe(true);
    expect(await whole(id)).not.toMatch(/Aerials|hidden map/);
    for (const how of ['open', 'fold', 'remove'] as const) expect(await at.shut(id, 1, how, '')).toEqual({ refused: 'CHANGED', why: 'changed' });
    for (const who of [a, b, c]) expect((await read(who, 1)).status).toBe(404);
    expect((await restore(b, 1)).body.error).toBe('CHANGED');
    expect(await at.postFor(id, 1)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await at.copyFor(id, b.num, null)).toMatchObject({ rows: [], files: [] });
  });
});

it('the History shows the acts of the post and the first reading of who asks, and nobody else’s', async () => {
  await post(id, b, 'Aerials');
  expect((await history(a, 1)).map((h) => h.act)).toEqual(['sent']);
  for (const change of [{ read: [1] }, { unread: [1] }]) expect((await a.ask('POST /api/desk/marks', {}, { conference: id, ...change })).status).toBe(200);
  expect((await history(a, 1)).filter((h) => h.act === 'read')).toEqual([{ act: 'read', who: { id: a.num, name: 'Ada Lark' }, at: expect.any(Number) as number }]);
  for (const who of [b, c]) expect((await history(who, 1)).map((h) => [h.act, h.who.name])).toEqual([['sent', 'Bo Finch']]);
  await remove(a, 1, 'Off the subject'); await restore(a, 1);
  expect((await history(b, 1)).map((h) => [h.act, h.note])).toEqual([['sent', undefined], ['removed', 'Off the subject'], ['restored', undefined]]);
  expect(JSON.stringify(await history(c, 1))).not.toContain('Off the subject');
});

describe('somebody who leaves the board', () => {
  it('leaves neither number nor name nor text, and nothing of theirs that comes late is taken', async () => {
    await give(a, id, b.num, 'controller'); await settle(id);
    await post(id, b, 'Aerials'); await post(id, c, '', { parent: 1 }); await post(id, b, 'Alone'); await post(id, c, 'Mine');
    await b.ask('POST /api/conferences/:id/remove', { id }, { n: 4, why: 'Twice' });
    await conferenceAt(env, id).takeBack(id, b.num, 'l-late');
    await settle(id);
    const line = await listen(b, id), at = conferenceAt(env, id);
    expect(await at.forget(id, b.num)).toMatchObject({ gone: 5, more: false });
    expect(await at.forget(id, b.num)).toEqual({ gone: 0, more: false });
    await settle(id);
    const left = await whole(id);
    for (const trace of [b.num, 'Bo Finch', 'The text of Aerials', 'Alone']) expect(left).not.toContain(trace);
    expect((await list(c)).rows).toMatchObject([{ n: 1, from: { id: null, name: 'Former member' }, subject: REMOVED }, { n: 2 }, { n: 4 }]);
    expect([...words.keys()]).toEqual([`${id} 2`]);
    await vi.waitFor(() => { expect(line.closed).toHaveLength(1); });
    expect(await send(id, newPost(b, 'Late'))).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await at.setRight(id, { id: a.num, name: a.name }, { id: b.num, name: b.name }, 'reader')).toMatchObject({ refused: 'BAD_REQUEST' });
  });
  it('a post of the board itself keeps its name, before and after somebody left', async () => {
    await post(id, { num: null as never, name: 'The board' }, 'Welcome'); await post(id, b, 'Aerials'); await post(id, c, '', { parent: 2 });
    const names = async () => (await list(a)).rows.map((r) => r.from);
    expect((await names())[0]).toEqual({ id: null, name: 'The board' });
    await conferenceAt(env, id).forget(id, b.num); await settle(id);
    expect((await names()).slice(0, 2)).toEqual([{ id: null, name: 'The board' }, { id: null, name: 'Former member' }]);
    expect((await history(a, 1))[0]!.who).toEqual({ id: null, name: 'The board' });
  });
  it('the copy and the erase of very long posts end each page by its size', async () => {
    const at = conferenceAt(env, id), long = 'A long line of a long text. '.repeat(7000), pages: number[] = [];
    for (let i = 0; i < 13; i++) await post(id, b, `Long ${i}`, { body: long });
    for (let next: string | null = null; !next?.startsWith('dates:');) { const part: Part = await from(() => at.copyFor(id, b.num, next)); pages.push(part.rows.length); next = part.next; if (!next) break; }
    expect(pages).toEqual([5, 5, 3]);
    const gone: boolean[] = [];
    for (let more = true; more; gone.push(more)) ({ more } = await from(() => at.forget(id, b.num)));
    expect(gone).toEqual([true, true, false]);
    expect((await list(a)).rows).toEqual([]);
  });
  it('is quoted by nobody any more, and nothing else in the answers changes', async () => {
    const at = conferenceAt(env, id), text = async (n: number) => (await read(a, n)).body.body;
    await post(id, b, 'Dana', { body: 'The harbour opens at noon.\nBring a lamp, and the old map.\n\nYes' });
    await post(id, a, '', { parent: 1, body: '> The harbour opens at noon.\n> Bring a lamp, and the old map.\n>\n> Yes\n\nThe harbour opens at noon. I will come.\nYes' });
    await post(id, c, '', { parent: 2, body: '>> The harbour opens at noon.\n>> Bring a lamp, and the old map.\n> The harbour opens at noon. I will come.\n> Yes\n\nSo will I.' });
    await post(id, a, '', { parent: 3, body: '> So will I.\n\nGood.\n\n> and the old\n> map.\nWhich one?' });
    await post(id, a, 'Elsewhere', { body: '> The harbour opens at noon.' });
    await settle(id);
    const size = (await list(a)).rows[1]!.size, { v } = await list(a);
    expect(words.get(`${id} 2`)!.body).toContain('> The harbour');
    expect(await at.forget(id, b.num)).toMatchObject({ gone: 4, more: false });
    await settle(id);
    expect(await text(2)).toBe('> …\n\nThe harbour opens at noon. I will come.\nYes');
    // What Ada wrote herself is quoted as before, the same word included.
    expect(await text(3)).toBe('> …\n> The harbour opens at noon. I will come.\n> Yes\n\nSo will I.');
    expect(await text(4)).toBe('> So will I.\n\nGood.\n\n> …\nWhich one?');
    expect(await text(5)).toBe('> The harbour opens at noon.');
    expect(words.get(`${id} 2`)!.body).toBe(await text(2));
    expect((await list(a, { v: v + 9 })).rows[1]!.size).toBeLessThan(size);
    expect(await whole(id)).not.toContain('Bring a lamp');
    expect(await at.forget(id, b.num)).toEqual({ gone: 0, more: false });
  });
  it('is quoted by nobody in a crowded discussion, page by page, even when a visit is cut', async () => {
    const at = conferenceAt(env, id);
    await post(id, b, 'Dana', { body: 'The harbour opens at noon.' });
    for (let i = 0; i < 430; i++) await post(id, i % 2 ? a : c, '', { parent: 1, body: i % 100 === 99 ? `> The harbour opens at noon.\n\nAnswer ${i}` : `Answer ${i}` });
    const first = await from(() => at.forget(id, b.num));
    // The post is empty from the first page on, and the words that are still looked for stay out of reach.
    expect((await read(a, 1)).body.body).toBe('');
    expect(first.more).toBe(true);
    let more: boolean = first.more, pages = 1;
    for (; more; pages++) { const said = await from(() => at.forget(id, b.num)); expect(said.gone > 0 || !said.more).toBe(true); ({ more } = said); }
    expect(pages).toBe(3);
    const left = await whole(id);
    for (const trace of ['The harbour opens', b.num]) expect(left).not.toContain(trace);
    expect(left).toContain('Answer 99');
    expect(await inConf(id, (_, { storage }) => [...storage.kv.list({ prefix: 'quotes:' })].length)).toBe(0);
  });
  it('goes page by page, and the copy of an account has every text once', async () => {
    for (let i = 0; i < 230; i++) await post(id, b, `Post ${i}`);
    const at = conferenceAt(env, id), seen: string[] = [];
    for (let next: string | null = null; ;) {
      const part: Part = await from(() => at.copyFor(id, b.num, next));
      seen.push(...part.rows.map((r) => (r.value as { subject: string }).subject));
      if (!(next = part.next) || next.startsWith('dates:')) break;
    }
    expect(new Set(seen).size).toBe(230);
    expect([await at.forget(id, b.num), await at.forget(id, b.num), await at.forget(id, b.num)]).toEqual([{ gone: 201, more: true }, { gone: 30, more: false }, { gone: 0, more: false }]);
  });
  /** The whole way of an older copy: it is loaded in place of what is here, the object starts again, and it stays closed until somebody opens it. */
  const loaded = async (path: string) => {
    const at = () => conferenceAt(env, id) as unknown as ReturnType<Parameters<typeof wayBack>[0]>;
    let now = await wayBack(at, (o) => o.loadCopy(path, `REPLACE Conference ${id} BY ${path}`) as Promise<Refusal>);
    for (let i = 0; i < 40 && 'state' in now && now.state !== 'loaded'; i++) { await settle(id); now = await at().copyState(); }
    expect(now).toMatchObject({ state: 'loaded' });
    return (now as CopyState).owed.map(({ kind, target }) => ({ kind, target }));
  };
  const opens = async (sent: { kind: string; target: string }[], erased: string[]): Promise<unknown> => await conferenceAt(env, id).reopen({ sent, erased, highest: 9 });
  it('leaves again when a copy of before is loaded back, by the whole way of a copy', async () => {
    await post(id, b, 'Aerials'); await post(id, a, 'Valves', { parent: 1, body: '> The text of Aerials\n\nYes' }); await settle(id);
    const path = await conferenceAt(env, id).copyNow() as string;
    await conferenceAt(env, id).forget(id, b.num);
    const sent = await loaded(path);
    expect((await read(c, 2)).status).toBe(503);
    expect(await opens(sent, [b.num])).toBeNull();
    expect(await whole(id)).not.toMatch(new RegExp(`Aerials|Bo Finch|(?<!erased:)${b.num}`));
    expect((await read(c, 2)).body.body).toBe('> …\n\nYes');
    expect(await send(id, newPost(b, 'Late'))).toMatchObject({ refused: expect.any(String) as string });
    expect((await post(id, a, 'Next')).n).toBe(10);
  });
  it('what the operator closed stays closed when a copy of before is loaded back, and nothing opens while the desk is silent', async () => {
    for (const title of ['Sealed', 'Gone', 'Folded', 'Kept']) await post(id, b, title);
    await settle(id);
    const at = conferenceAt(env, id), path = await at.copyNow() as string, closed = [{ n: 1, how: 'seal', why: '' }, { n: 2, how: 'remove', why: 'Against the rules' }, { n: 3, how: 'fold', why: '' }, { n: 77, how: 'seal', why: '' }] as const;
    for (const { n, how, why } of closed.slice(0, 3)) await at.shut(id, n, how, why);
    await settle(id);
    const sent = await loaded(path), heard = told.length, desk = vi.spyOn(Desk.prototype, 'closedIn').mockImplementation(() => { throw new Error('silent'); });
    await expect(opens(sent, [])).rejects.toThrow('TRY_AGAIN');
    for (const n of [1, 2, 3, 4]) expect((await read(c, n)).status).toBe(503);
    desk.mockImplementation((_desk, where) => (where === id ? closed : []));
    expect(await opens(sent, [])).toBeNull();
    for (const who of [a, b, c]) expect((await read(who, 1)).status, who.name).toBe(404);
    expect(await whole(id)).not.toContain('Sealed');
    expect((await read(c, 2)).status).toBe(404); expect((await restore(b, 2)).body.error).toBe('CLOSED');
    expect((await read(c, 3)).body).toMatchObject({ state: 'folded', body: '' });
    expect((await read(c, 4)).body).toMatchObject({ state: 'live', body: 'The text of Kept' });
    await settle(id);
    expect(told.length).toBe(heard);
    expect([...words.keys()].filter((k) => k.startsWith(id))).toEqual([`${id} 4`]);
  });
  it('is erased again when an older copy comes back, and no number is given twice', async () => {
    await post(id, b, 'Aerials'); await post(id, a, 'Valves');
    await inConf(id, (conference) => { (conference as unknown as { opening(after: object): void }).opening({ sent: [], erased: [b.num], highest: 9 }); });
    expect(await whole(id)).not.toContain('Aerials');
    expect((await post(id, a, 'Next')).n).toBe(10);
  });
});

describe('the name that the board writes over a message that is sent on into a conference', () => {
  const HEAD = /\nForwarded message\nFrom: (.+)\n/, QUOTED = /\n> Forwarded message\n> From: (.+)\n/;
  const heads = () => inConf(id, (_, { storage }) => storage.sql.exec('SELECT who, n, name FROM heads ORDER BY n, who').toArray());
  const traces = async (who: Member): Promise<string[]> => runInDurableObject(personAt(env, who.num) as unknown as DurableObjectStub, (_, { storage }) =>
    storage.sql.exec<{ id: string }>("SELECT id FROM traces WHERE place = 'conference' AND id = ?", id).toArray().map((r) => r.id));
  it('leaves with its member, from the post, from the answer that quotes it and from the search, and every other word stays', async () => {
    await write(b, { to: [to(a)], subject: 'Map', body: 'High water' }); await mailed(b, a);
    const made = (await a.ask('POST /api/drafts/answer', {}, { parent: { kind: 'letter', id: (await got(a))[0]!.id }, to: 'forward', quote: true })).body;
    expect((await save(a, draft(made.id, { ...made, to: [{ kind: 'conference', id, name: 'Radio' }], body: `Bo Finch wrote this.${made.body}` }))).status).toBe(200);
    expect((await sendDraft(a, made.id, made.rev + 1)).status).toBe(200);
    await mailed(a);
    const before = (await read(c, 1)).body.body;
    expect(HEAD.exec(before)?.[1]).toBe('Bo Finch');
    await post(id, c, '', { parent: 1, body: `${before.split('\n').map((l) => `> ${l}`).join('\n')}\n\nSeen` }); await settle(id);
    expect(await heads()).toEqual([{ who: b.num, n: 1, name: 'Bo Finch' }, { who: b.num, n: 2, name: 'Bo Finch' }]);
    expect(await traces(b)).toEqual([id]);
    expect(JSON.stringify((await read(c, 1)).body)).not.toContain(b.num);
    expect(await conferenceAt(env, id).forget(id, b.num)).toMatchObject({ gone: 2, more: false });
    await settle(id);
    expect((await read(c, 1)).body.body).toBe(before.replace('From: Bo Finch', 'From: Former member'));
    expect(QUOTED.exec((await read(a, 2)).body.body)?.[1]).toBe('Former member');
    for (const n of [1, 2]) expect(words.get(`${id} ${n}`)?.body).not.toContain('From: Bo Finch');
    expect(await heads()).toEqual([]);
    expect(await whole(id)).not.toContain(b.num);
  });
  const known = async (who: Member): Promise<string[]> => runInDurableObject(personAt(env, who.num) as unknown as DurableObjectStub, (_, { storage }) =>
    storage.sql.exec<{ id: string }>("SELECT id FROM traces WHERE place = 'person'").toArray().map((r) => r.id));
  it('follows the text into the letter of who sends the post on, and into the draft of a post that is refused', async () => {
    const text = `Look.\n\nForwarded message\nFrom: Bo Finch\nDate: today\nSubject: Map\n\nHigh water`, named = { body: text, heads: [{ id: b.num, name: 'Bo Finch' }] };
    await post(id, a, 'Map', named); await settle(id);
    await c.ask('POST /api/drafts/answer', {}, { parent: { kind: 'post', conference: id, n: 1 }, to: 'forward', quote: false }); await mailed(c);
    expect((await drafts(c))[0]?.body).toMatch(/From: Ada Lark\n[\s\S]+From: Bo Finch\n/);
    expect(await known(b)).toContain(c.num);
    await supervise();
    const sent = await post(id, c, 'Again', named); await settle(id);
    expect((await decide(a, sent.n, false, 'Not here')).status).toBe(200); await settle(id);
    expect(told.at(-1)).toMatchObject({ state: 'refused', draft: { body: text }, heads: [{ id: b.num, name: 'Bo Finch' }] });
    expect(await personAt(env, c.num).forget(c.num, b.num)).toMatchObject({ more: false });
    const [left] = await drafts(c);
    expect(left!.body).toContain('From: Former member'); expect(left!.body).not.toContain('Bo Finch');
  });
  it('leaves at once when its member had left before the conference could say that it holds the name, and its line leaves with the text of a post', async () => {
    const body = (name: string) => `Look.\n\nForwarded message\nFrom: ${name}\nDate: today\nSubject: Map\n\nHigh water`, heading = (who: Member) => ({ body: body(who.name), heads: [{ id: who.num, name: who.name }] });
    await runInDurableObject(personAt(env, b.num) as unknown as DurableObjectStub, (_, { storage }) => { eraseHere(storage, b.num, () => 0); });
    // The clock of the runtime may ring before this test does, and the name is then already gone.
    await post(id, a, 'Map', heading(b));
    expect([body('Bo Finch'), body('Former member')]).toContain((await read(c, 1)).body.body);
    await settle(id);
    expect((await read(c, 1)).body.body).toBe(body('Former member'));
    expect(words.get(`${id} 1`)?.body).toBe(body('Former member'));
    expect(await whole(id)).not.toMatch(new RegExp(`${b.num}|Bo Finch`));
    // Once the conference was told of the end, a late message loses the name as it enters.
    await conferenceAt(env, id).forget(id, b.num);
    await post(id, a, 'Late', heading(b));
    expect((await read(c, 2)).body.body).toBe(body('Former member'));
    await post(id, a, 'Sealed', heading(c));
    expect(await heads()).toEqual([{ who: c.num, n: 3, name: 'Cy Wren' }]);
    await conferenceAt(env, id).shut(id, 3, 'seal', '');
    expect(await heads()).toEqual([]);
  });
});

describe('the edge copy', () => {
  it('serves many readers with one question, follows each version, and holds nothing of one person', async () => {
    await supervise(); await post(id, a, 'Rules'); await post(id, b, 'Aerials');
    const { Conference } = await import('../../workers/bbs/src/index'), asked = vi.spyOn(Conference.prototype, 'posts');
    const readers = await Promise.all(Array.from({ length: 6 }, (_, i) => member(`Reader ${i}`))), { v } = await list(readers[0]!);
    for (const who of readers) expect((await list(who, { v })).rows).toHaveLength(2);
    expect(asked).toHaveBeenCalledTimes(1);
    expect(asked.mock.calls[0]![1]).toBe('anyone');
    // The author of a post that waits asks the conference itself.
    expect((await list(b, { v })).rows[1]).toMatchObject({ size: 19 });
    expect(asked).toHaveBeenCalledTimes(2);
    await decide(a, 2, true);
    expect((await list(readers[1]!)).rows[1]).toMatchObject({ state: 'live', size: 19 });
    expect((await list(readers[2]!, { v: v + 1 })).rows[1]).toMatchObject({ state: 'live' });
  });
  it('is never made of a private conference, and stops when one becomes private', async () => {
    await post(id, a, 'Rules');
    const { v } = await list(c);
    await give(a, id, b.num, 'reader'); await a.ask('PUT /api/conferences/:id', { id }, { hidden: true });
    expect((await c.ask('GET /api/conferences/:id/posts', { id })).status).toBe(404);
    expect((await read(c, 1)).status).toBe(404);
    const { Conference } = await import('../../workers/bbs/src/index'), asked = vi.spyOn(Conference.prototype, 'posts');
    for (let i = 0; i < 3; i++) expect((await list(b, { v })).rows).toHaveLength(1);
    expect(asked).toHaveBeenCalledTimes(3);
  });
});

it('the index can be made again from what can be read, page by page', async () => {
  await supervise(); await post(id, a, 'Rules'); await post(id, b, 'Waits'); await post(id, a, 'More');
  expect(await conferenceAt(env, id).wordsFor(id, 0)).toMatchObject({ rows: [{ n: 1 }, { n: 3 }], more: false });
  expect(await conferenceAt(env, id).wordsFor(id, 1)).toMatchObject({ rows: [{ n: 3 }], more: false });
});

it('one post reaches a thousand open lines', async () => {
  operators.add(a.cookie); await a.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' });
  const lines: Open[] = [];
  for (let i = 0; i < 1000; i += 50) lines.push(...(await Promise.all(Array.from({ length: 50 }, () => listen(visitor, id)))));
  const began = performance.now(), done = await post(id, b, 'Aerials'), answered = performance.now() - began;
  await vi.waitFor(() => { expect(lines.every((l) => l.words().length === 1)).toBe(true); }, { timeout: 20_000, interval: 5 });
  console.log(`MEASURE 1000 lines: the post answered in ${answered.toFixed(0)} ms, the last line heard it after ${(performance.now() - began).toFixed(0)} ms`);
  expect(done.n).toBe(1);
  // Each page then waits a moment that grows with the crowd.
  expect(lines.at(-1)!.words()).toEqual([{ say: 'posts', last: 1, v: expect.any(Number) as number, here: 1000 }]);
  for (const { line } of lines) line.close(1000);
});
