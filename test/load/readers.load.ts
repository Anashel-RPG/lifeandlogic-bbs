// follows: proof, edge, view
// How many calls reach the conference and the board when 1, 100 and 2,000 pages of twenty members read the same new thing, by the same machine of the edge.
// « At once »: every page asks in the same instant. « In 3 seconds »: each page waits a random moment first. « With its version »: the page gives the number that its line said.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOARD, boardAt, conferenceAt } from '../../workers/bbs/src/ask';
import { Board, Conference, Desk, Index, Person } from '../../workers/bbs/src/index';
import { DAY, env, member, type Member } from '../kit';
import { dice, fill, rows, say, wordAt } from './kit';

const ID = 'c-load0readers', POSTS = 2_000, SECOND = 1_000, WINDOW = 3 * SECOND, roll = dice(53);
const FOUNDER = { id: 'p_founder', name: 'Night Desk' }, AUTHOR = { id: 'p_plainmember00000', name: 'Plain Member' }, TITLE = 'Fog signals';
const text = (words: number): string => Array.from({ length: words }, () => wordAt(roll(4_000))).join(' ');
type Counted = Readonly<Record<'conference: its face' | 'conference: a page' | 'conference: a post' | 'board: its face' | 'board: the tree' | 'person: the session', number>>;

afterEach(() => { vi.restoreAllMocks(); });

describe('many readers', () => {
  it('of one page, one post and the tree', async () => {
    vi.spyOn(Index.prototype, 'learn').mockReturnValue(true);
    vi.spyOn(Desk.prototype, 'note').mockReturnValue(true);
    vi.spyOn(Person.prototype, 'seat').mockReturnValue(true);
    const c = conferenceAt(env, ID), board = boardAt(env), start = Date.now() - 100 * DAY;
    await board.face(BOARD);
    await c.open(ID, FOUNDER, { name: 'Harbour Watch', about: 'What we see.', parent: null, hidden: false, supervised: false, everyone: 'contributor', visitors: 'reader' });
    const store = c as unknown as DurableObjectStub<Conference>, line = (n: number, body = text(60)): (string | number | null)[] =>
      [n, `d-${n}`, AUTHOR.id, AUTHOR.name, 'plain member', TITLE, 'fog signals', start + n * 60_000, body.length, '', 0, 'live', 1, 1, null, n, null, 0, '', '', null, null, body];
    await fill(store, POSTS, 1_000, (sql, from, to) => {
      rows(sql, 'INTO posts (n, draft, who, name, fold, subject, key, at, size, files, held, state, shown, kept, was, thread, parent, depth, about, why, hand, ends, body)',
        Array.from({ length: to - from }, (_, i) => line(from + i + 1)));
    });
    await runInDurableObject(store, (_, { storage }) => { storage.kv.put('now', { v: POSTS + 1, w: 1, top: POSTS, last: POSTS, at: start + POSTS * 60_000, live: POSTS }); });
    const people: Member[] = [];
    for (let i = 0; i < 20; i++) people.push(await member(`Reader ${i}`));

    const spies = {
      'conference: its face': vi.spyOn(Conference.prototype, 'face'), 'conference: a page': vi.spyOn(Conference.prototype, 'posts'), 'conference: a post': vi.spyOn(Conference.prototype, 'read'),
      'board: its face': vi.spyOn(Board.prototype, 'face'), 'board: the tree': vi.spyOn(Board.prototype, 'tree'), 'person: the session': vi.spyOn(Person.prototype, 'readSession'),
    };
    const counted = (): Counted => Object.fromEntries(Object.entries(spies).map(([name, spy]) => [name, spy.mock.calls.length])) as Counted;
    let made = 0, last = 5_000;
    /** Something new to read: a post in the conference, or a new version of the tree. Gives its number and its version. */
    const news = async (what: 'conference' | 'tree'): Promise<{ n: number; v: number }> => {
      if (what === 'tree') { await board.moved(BOARD, ID, ++last, Date.now()); return { n: 0, v: ((await board.face(BOARD)) as { v: number }).v }; }
      const { n } = await c.post(ID, { id: `load-${++made}`, from: AUTHOR, subject: TITLE, body: text(60), files: [], parent: null, at: Date.now() }) as { n: number };
      return { n, v: ((await c.face(ID)) as { v: number }).v };
    };
    // The conference is one branch of the tree, as its own word made it.
    await vi.waitFor(async () => { expect(JSON.stringify(await board.tree(BOARD))).toContain(ID); }, { timeout: 20_000, interval: 200 });

    const things = [
      ['the first page of a conference, after a new post', 'conference', () => `/api/conferences/${ID}/posts`],
      ['the new post itself', 'conference', (n: number) => `/api/conferences/${ID}/posts/${n}`],
      ['the tree, after a change', 'tree', () => '/api/desk/board'],
    ] as const;
    for (const [thing, kind, path] of things) for (const within of [0, WINDOW]) for (const known of [false, true]) for (const many of [1, 100, 2_000]) {
      const { n, v } = await news(kind), address = `${path(n)}${known ? `?v=${v}` : ''}`;
      await scheduler.wait(1_200); // no copy of this machine is younger than a second
      for (const spy of Object.values(spies)) spy.mockClear();
      // Each request writes a line in the log. Two thousand of them on the screen would take more time than the board itself.
      const muted = [vi.spyOn(console, 'log'), vi.spyOn(console, 'error')].map((spy) => spy.mockImplementation(() => undefined));
      const began = Date.now(), answers = await Promise.all(Array.from({ length: many }, async (_, i) => {
        if (within) await scheduler.wait(roll(within));
        const answer = await people[i % people.length]!.fetch(address), size = (await answer.arrayBuffer()).byteLength;
        return { status: answer.status, size };
      }));
      const ms = Date.now() - began, served = answers.filter((a) => a.status === 200);
      for (const spy of muted) spy.mockRestore();
      // On a slow computer, some of the 2,000 may hear « try again »: the calls are counted all the same.
      if (many < 2_000) expect(served.length, JSON.stringify(answers.find((a) => a.status !== 200))).toBe(many);
      say('fact', { store: 'Readers', what: thing, readers: many, within: within ? 'in 3 seconds' : 'at once', known, ms, served: served.length, bytes: served[0]?.size ?? 0, calls: counted() });
    }
  });
});
