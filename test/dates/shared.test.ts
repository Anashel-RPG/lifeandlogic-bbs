// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt, deskAt } from '../../workers/bbs/src/ask';
import { Conference, Person } from '../../workers/bbs/src/index';
import { env, member, ring, type Member } from '../kit';
import { at, date, list, log, play, put, roles, rows } from './kit';

/** The tree of the board, that the edge copy would give. */
const tree = vi.hoisted(() => ({ now: { v: 1, conferences: [] as object[], rooms: [] } }));
vi.mock('../../workers/bbs/src/board/copies', async (real) => ({ ...(await real<object>()), treeNow: () => Promise.resolve(tree.now) }));

const FEB = ['2027-02-01T05:00:00Z', '2027-03-01T05:00:00Z'] as const;
let a: Member, b: Member, c: string, count = 0;
beforeEach(async () => {
  play(); c = `c-shared${++count}`;
  [a, b] = await Promise.all([member('Ada Lark'), member('Bo Finch')]);
  roles.set(`${c} ${a.num}`, ['read', 'approve']); roles.set(`${c} ${b.num}`, ['read']);
});
afterEach(() => vi.restoreAllMocks());
const place = (conference: string) => vi.spyOn(Person.prototype, 'places').mockReturnValue([{ conference, name: 'Shared', parent: null, last: 0, hidden: true, role: 'reader' }]);

describe('the calendar of a conference', () => {
  it('who may approve writes in it, and each member with a place reads it in their own calendar', async () => {
    const made = await put(a, 'meet', { conference: c });
    expect(made.body).toMatchObject({ id: `meet.${c}`, conference: c, mine: true, by: { id: a.num, name: 'Ada Lark' } });
    place(c);
    expect((await list(b, ...FEB)).map((d) => [d.id, d.mine])).toEqual([[`meet.${c}`, false]]);
    expect(await list(b, '2027-03-01T05:00:00Z', '2027-04-01T05:00:00Z')).toEqual([]);
    expect(await list(b, ...FEB, { conference: c })).toHaveLength(1);
    expect(await rows(a.num, "SELECT id FROM traces WHERE place = 'conference'")).toEqual([{ id: c }]);
  });
  it('a reader writes nothing there, and who has no place finds nothing', async () => {
    await put(a, 'meet', { conference: c });
    expect((await put(b, 'mine', { conference: c })).status).toBe(404);
    expect((await b.ask('DELETE /api/dates/:id', { id: `meet.${c}` })).status).toBe(404);
    const stranger = await member('Cy Wren'), none = { error: 'NOT_FOUND' };
    expect((await stranger.ask('GET /api/dates/:id', { id: `meet.${c}` })).body).toEqual(none);
    expect((await stranger.ask('GET /api/dates/:id', { id: 'meet.c-nothing' })).body).toEqual(none);
    expect((await stranger.ask('GET /api/dates', {}, { from: 0, to: 1, conference: c })).body).toEqual(none);
    place(c); // a place that ended a moment ago
    expect(await list(stranger, ...FEB)).toEqual([]);
  });
  it('the right is asked again in the same act as the writing', async () => {
    const refused = await conferenceAt(env, c).setDate(c, { id: b.num, name: 'Bo Finch' }, 'direct', { ...date(), day: null });
    expect(refused).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('the date of somebody else needs the right to remove, keeps its author, and is written in the log', async () => {
    await put(a, 'meet', { conference: c });
    roles.set(`${c} ${b.num}`, ['read', 'approve']);
    expect((await put(b, `meet.${c}`, { title: 'Taken', conference: c })).status).toBe(404);
    roles.set(`${c} ${b.num}`, ['read', 'approve', 'remove']);
    expect((await put(b, `meet.${c}`, { title: 'Moved', conference: c })).body).toMatchObject({ title: 'Moved', by: { id: a.num } });
    expect((await b.ask('DELETE /api/dates/:id', { id: `meet.${c}` })).status).toBe(200);
    await ring(conferenceAt(env, c), deskAt(env));
    expect(log.map(({ who, act, on }) => [who, act, on])).toEqual([[b.num, 'date changed', `meet.${c}`], [b.num, 'date removed', `meet.${c}`]]);
    expect(await list(a, ...FEB, { conference: c })).toEqual([]);
  });
  it('a shared date has no guests, and does not move to another calendar', async () => {
    expect((await put(a, 'meet', { conference: c, invite: [b.num] })).body.why).toBe('invite');
    expect((await put(a, `meet.${c}`, { conference: 'c-other' })).body.why).toBe('conference');
  });
  it('the board writes the opening date once, and every member has the news in their calendar', async () => {
    const news = `c-news${count}`, opening = date({ id: 'opening', title: 'Opening', conference: news });
    tree.now = { v: 1, rooms: [], conferences: [{ id: news, kind: 'news', open: true }, { id: c, kind: 'news', open: false }] };
    vi.spyOn(Conference.prototype, 'may').mockReturnValue('reader');
    for (const title of ['Opening', 'Again']) expect(await conferenceAt(env, news).fix(news, { id: null, name: 'The board' }, { ...opening, title })).toBe(true);
    expect(await list(b, ...FEB)).toMatchObject([{ id: `opening.${news}`, title: 'Opening', by: { id: null, name: 'The board' }, mine: false }]);
    tree.now = { ...tree.now, conferences: [] };
  });
  it('the dates of somebody who left go, and the copy of an account has them after the posts', async () => {
    await put(a, 'meet', { conference: c });
    const first = await conferenceAt(env, c).copyFor(c, a.num, null) as unknown as { next: string | null }, second = await conferenceAt(env, c).copyFor(c, a.num, first.next);
    expect([first.next, second]).toMatchObject(['dates:', { rows: [{ kind: 'date', value: { title: 'Tea and modems' } }], next: null }]);
    expect(await conferenceAt(env, c).forget(c, a.num)).toEqual({ gone: 1, more: false });
    expect(await conferenceAt(env, c).forget(c, a.num)).toEqual({ gone: 0, more: false });
    expect(await list(b, ...FEB, { conference: c })).toEqual([]);
  });
  it('the dates and the counts of the downloads end with their conference', async () => {
    await put(a, 'meet', { conference: c });
    expect(await runInDurableObject(conferenceAt(env, c), (object, { storage }) => {
      storage.sql.exec("INSERT INTO download_counts (n, file, times) VALUES (1, 'f-1', 3)");
      storage.transactionSync(() => (object as unknown as { ending(): void }).ending());
      return ['dates', 'download_counts'].map((table) => storage.sql.exec(`SELECT 1 FROM ${table}`).toArray().length);
    })).toEqual([0, 0]);
  });
  /** 500 dates of the board, all at the same moment. */
  const fill = () => runInDurableObject(conferenceAt(env, c), (_, state) => void state.storage.sql.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 500)
    INSERT INTO dates SELECT 'many-' || i, NULL, 'Board', 'T', '', '', ?, ?, NULL, 'UTC', 0 FROM n`, date().starts, date().starts));
  it('a page that ends among the shared dates goes on just after', async () => {
    await fill();
    place(c);
    for (const [id, starts] of [['first', date().starts - 1000], ['last', date().starts + 1000]] as const) await put(a, id, { starts });
    const ask = async (next?: string) => (await a.ask('GET /api/dates', {}, { from: at(FEB[0]), to: at(FEB[1]), ...(next ? { next } : {}) })).body, one = await ask(), two = await ask(one.next!);
    const ids = [...one.rows, ...two.rows].map((d) => d.id);
    expect([one.rows.length, two.rows.length, two.next, new Set(ids).size, ids[0], ids.at(-1)]).toEqual([500, 2, null, 502, 'first', 'last']);
  });
  it('is full at 500 dates', async () => {
    await fill();
    expect((await put(a, 'more', { conference: c })).body).toEqual({ error: 'CLOSED', why: 'full' });
  });
});
