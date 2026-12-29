// follows: proof, edge
// How many reads of a visitor one machine of the edge answers in a second from its own memory, and how many of them reach an object meanwhile.
// The Worker runs here without a network, so the time is its own work: the door, the copy, the headers and the line of the log.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOARD, boardAt, conferenceAt } from '../../workers/bbs/src/ask';
import { Room } from '../../workers/bbs/src/chat/room';
import { Board, Conference, Desk, Index } from '../../workers/bbs/src/index';
import { DAY, env, visitor } from '../kit';
import { dice, fill, rows, say, wordAt } from './kit';

const ID = 'c-load0visitors', POSTS = 2_000, MANY = 1_000, TIME = 8_000, TOGETHER = 50, roll = dice(71);
const FOUNDER = { id: 'p_founder', name: 'Night Desk' }, AUTHOR = { id: 'p_plainmember00000', name: 'Plain Member' }, TITLE = 'Fog signals';
const words = (n: number): string => Array.from({ length: n }, () => wordAt(roll(4_000))).join(' ');

afterEach(() => { vi.restoreAllMocks(); });

describe('visitors', () => {
  it('read the same pages, second after second', async () => {
    vi.spyOn(Index.prototype, 'learn').mockReturnValue(true);
    vi.spyOn(Desk.prototype, 'note').mockReturnValue(true);
    vi.spyOn(Room.prototype, 'open').mockReturnValue({} as never);
    const c = conferenceAt(env, ID), board = boardAt(env) as unknown as DurableObjectStub<Board>, start = Date.now() - 100 * DAY;
    await board.face(BOARD);
    await fill(board, 1, 1, (sql) => {
      rows(sql, 'INTO branches (id, name, parent, about, icon, kind, open, last, at, place)',
        Array.from({ length: MANY }, (_, i) => [`c-load${String(i).padStart(5, '0')}`, words(2), null, words(12), 'news', 'talk', 1, roll(5_000), Date.now() - roll(DAY), i]));
    });
    await c.open(ID, FOUNDER, { name: 'Harbour Watch', about: 'What we see.', parent: null, hidden: false, supervised: false, everyone: 'contributor', visitors: 'reader' });
    const store = c as unknown as DurableObjectStub<Conference>, line = (n: number, body = words(120)): (string | number | null)[] =>
      [n, `d-${n}`, AUTHOR.id, AUTHOR.name, 'plain member', TITLE, 'fog signals', start + n * 60_000, body.length, '', 0, 'live', 1, 1, null, n, null, 0, '', '', null, null, body];
    await fill(store, POSTS, 1_000, (sql, from, to) => {
      rows(sql, 'INTO posts (n, draft, who, name, fold, subject, key, at, size, files, held, state, shown, kept, was, thread, parent, depth, about, why, hand, ends, body)',
        Array.from({ length: to - from }, (_, i) => line(from + i + 1)));
    });
    await runInDurableObject(store, (_, { storage }) => { storage.kv.put('now', { v: POSTS + 1, w: 1, top: POSTS, last: POSTS, at: start + POSTS * 60_000, live: POSTS }); });
    // The conference is one branch of the tree, as its own word made it.
    await vi.waitFor(async () => { expect(JSON.stringify(await board.tree(BOARD))).toContain(ID); }, { timeout: 20_000, interval: 200 });

    const spies = {
      'board: its face': vi.spyOn(Board.prototype, 'face'), 'board: the tree': vi.spyOn(Board.prototype, 'tree'), 'conference: its face': vi.spyOn(Conference.prototype, 'face'),
      'conference: what it is': vi.spyOn(Conference.prototype, 'view'), 'conference: a page': vi.spyOn(Conference.prototype, 'posts'), 'conference: a post': vi.spyOn(Conference.prototype, 'read'),
    };
    const pages = [
      ['a message, as a page', `/c/${ID}/1900`], ['a conference, as a page', `/c/${ID}`], ['the list of 1,000 conferences, as a page', '/conferences'],
      ['the tree, for the page of the app', '/api/desk/board'], ['the first list of a conference, for the page of the app', `/api/conferences/${ID}/posts`],
      ['the same list, with the version that a line said', `/api/conferences/${ID}/posts?v=${POSTS + 1}`],
    ] as const;
    const talk = { log: console.log, error: console.error };
    for (const [what, path] of pages) {
      const first = await visitor.fetch(path), bytes = (await first.arrayBuffer()).byteLength;
      expect(first.status, path).toBe(200);
      for (const spy of Object.values(spies)) spy.mockClear();
      let reads = 0, wrong = 0, most = 0, inSecond = 0, second = 0;
      // Each request writes one line in the log. The screen of this computer would take more time than the board.
      Object.assign(console, { log: () => undefined, error: () => undefined });
      const began = Date.now();
      try {
        for (let waves = 0; Date.now() - began < TIME && waves < 20_000; waves++) {
          const all = await Promise.all(Array.from({ length: TOGETHER }, async () => { const answer = await visitor.fetch(path); await answer.arrayBuffer(); return answer.status; }));
          reads += all.length;
          wrong += all.filter((status) => status !== 200).length;
          const now = Math.floor((Date.now() - began) / 1_000);
          if (now !== second) { most = Math.max(most, inSecond); inSecond = 0; second = now; }
          inSecond += all.length;
          await scheduler.wait(0);
        }
      } finally { Object.assign(console, talk); }
      const ms = Date.now() - began;
      expect(wrong, path).toBe(0);
      say('fact', { store: 'Visitors', what, reads, ms, second: Math.round((reads * 1_000) / ms), best: most, bytes,
        calls: Object.fromEntries(Object.entries(spies).map(([name, spy]) => [name, spy.mock.calls.length])) });
    }
  });
});
