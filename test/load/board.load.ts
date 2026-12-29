// follows: proof, view, edge
// The board with 1,000 conferences and 40 rooms, and its 16 lobbies: what a change of the tree costs, and what a lobby of 8,000 open lines does with one word.
import { evictDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openLine } from '#hub-core/object/lines';
import { BOARD, boardAt } from '../../workers/bbs/src/ask';
import type { News } from '../../workers/bbs/src/board/hall';
import { lobbies, lobbyAt, rightsOf } from '../../workers/bbs/src/board/lobby';
import { Room } from '../../workers/bbs/src/chat/room';
import { Board, Conference } from '../../workers/bbs/src/index';
import type { Branch, Tree } from '../../workers/bbs/src/shapes/conf';
import { DAY, env, HOST, HOUR } from '../kit';
import { dice, fill, jobOf, measured, nightly, rows, say, small, wordAt } from './kit';

const MANY = 1_000, ROOMS = 40, EACH = 50, FULL = 8_000, roll = dice(31);
const idOf = (i: number): string => `c-load${String(i).padStart(5, '0')}`;
const words = (n: number): string => Array.from({ length: n }, () => wordAt(roll(4_000))).join(' ');
const branch = (i: number, more: Partial<Branch> = {}): Branch =>
  ({ id: idOf(i), name: words(2), parent: i % 5 ? idOf(i - (i % 5)) : null, about: words(12), icon: 'news', kind: 'talk', open: true,
    last: roll(5_000), at: Date.now() - roll(DAY), order: i, ...more });
const zipped = async (text: string): Promise<number> => (await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).byteLength;

afterEach(() => { vi.restoreAllMocks(); });

/** One open line in a lobby, as the door opens it. Counts the bytes that it hears. */
async function line(lobby: string, person: string, heard: { words: number; bytes: number }): Promise<void> {
  const answer = await openLine(lobbyAt(env, lobby), new Request(`${HOST}/api/lobby`, { headers: { upgrade: 'websocket' } }),
    { account: lobby, person, rights: rightsOf('a'.repeat(64), []), until: Date.now() + HOUR });
  const socket = answer.webSocket!;
  socket.addEventListener('message', (e) => { const text = String(e.data); if (text.startsWith('{')) { heard.words++; heard.bytes += text.length; } });
  socket.accept();
}

describe('the board', () => {
  it('with 1,000 conferences, and its lobbies', async () => {
    // The opening day asks the first conferences to begin. They are played, because they are measured in their own file.
    vi.spyOn(Conference.prototype, 'open').mockReturnValue({} as never);
    vi.spyOn(Conference.prototype, 'post').mockResolvedValue({ n: 1, state: 'live' });
    vi.spyOn(Conference.prototype, 'fix').mockReturnValue(true);
    vi.spyOn(Room.prototype, 'open').mockReturnValue({} as never);
    const board = boardAt(env) as unknown as DurableObjectStub<Board>;
    await board.face(BOARD);
    await fill(board, 1, 1, (sql) => {
      const all = Array.from({ length: MANY }, (_, i) => branch(i));
      rows(sql, 'INTO branches (id, name, parent, about, icon, kind, open, last, at, place)', all.map((b) => [b.id, b.name, b.parent, b.about, b.icon, b.kind, 1, b.last, b.at, b.order]));
      rows(sql, 'INTO rooms (id, name, about, here)', Array.from({ length: ROOMS }, (_, i) => [`r-load${i}`, words(2), words(6), roll(50)]));
    });
    const all = lobbies(env), heard = { words: 0, bytes: 0 };
    for (const lobby of all) await Promise.all(Array.from({ length: EACH }, (_, i) => line(lobby, `p_${lobby}${i}`, heard)));

    const calls = vi.spyOn(Board.prototype, 'hear');
    const figures = await measured('Board', board, async ({ ask, object }) => {
      object.plant(BOARD, branch(1, { name: 'Harbour' }));
      await ask('its face', (o) => o.face(BOARD));
      const tree = await ask('its tree, after a change', (o) => o.tree(BOARD)) as Tree, text = JSON.stringify(tree);
      expect(tree.conferences.length).toBeGreaterThanOrEqual(MANY);
      say('fact', { store: 'Board', what: 'the whole tree, which a page downloads when it opens', conferences: tree.conferences.length, bytes: text.length, zipped: await zipped(text) });
      await ask('its tree, asked again', (o) => o.tree(BOARD));
      await ask('a post arrived in a conference', (o) => o.moved(BOARD, idOf(7), 5_001, Date.now()));
      await ask('the same number again', (o) => o.moved(BOARD, idOf(7), 5_001, 1));
      await ask('a conference is made', (o) => o.plant(BOARD, branch(MANY + 1)));
      await ask('somebody enters a room', (o) => o.room(BOARD, 'r-load3', { id: 'r-load3', name: 'Quiet corner', about: '', here: 9 }));
      await ask('a notice for everybody', (o) => o.notice(BOARD, 'load-notice', 'The board sleeps tonight from two to three.'));
      // What was told above is heard, and the board is quiet. Then its own alarm tells the lobbies, as on any day.
      await scheduler.wait(12_000);
      heard.words = heard.bytes = 0;
      calls.mockClear();
      const lines = all.length * EACH;
      await ask('a post and a notice, until every line has heard', async (o) => {
        o.moved(BOARD, idOf(7), 5_002, Date.now());
        o.notice(BOARD, 'load-second', 'The board is back.');
        await vi.waitFor(async () => { expect(await jobOf(o, 'news')()).toBeNull(); expect(heard.words).toBe(lines * 2); }, { timeout: 30_000, interval: 250 });
      });
      say('fact', { store: 'Board', what: 'a post and a notice, told to the open lines', lobbies: all.length, lines, calls: calls.mock.calls.length, words: heard.words, bytes: heard.bytes });
      await ask('the count of the night', (o) => jobOf(o, 'ceiling')());
    });
    await measured('Board', board, (bench) => nightly(bench, env.COPIES));
    for (const name of ['its face', 'its tree, asked again', 'a post arrived in a conference', 'a notice for everybody']) small(figures.find((f) => f.ask === name), 100);
  });

  it('a lobby with 8,000 open lines', async () => {
    const lobby = 'lobby-05', heard = { words: 0, bytes: 0 }, at = lobbyAt(env, lobby) as unknown as DurableObjectStub<Board>;
    const news: News = { v: 9, moved: true, closed: [], notices: [], release: null };
    let open = 0;
    for (const many of [1_000, FULL]) {
      const already = open === 0 ? await at.hear(lobby, news) as number : open;
      for (let i = already; i < many; i += 100) await Promise.all(Array.from({ length: Math.min(100, many - i) }, (_, j) => line(lobby, `p_full${i + j}`, heard)));
      open = many;
      await evictDurableObject(at);
      await measured('Lobby', at, async ({ ask, object }) => {
        await ask(`one word to ${many.toLocaleString('en-US')} lines, asleep a moment before`, (o) => o.hear(lobby, news));
        const times: number[] = [];
        for (let i = 0; i < 5; i++) { await scheduler.wait(200); const began = performance.now(); object.hear(lobby, news); times.push(performance.now() - began); }
        say('fact', { store: 'Lobby', what: 'one word, awake', lines: many, ms: Math.round(times.sort((a, b) => a - b)[2]! * 10) / 10 });
      });
    }
    expect(await at.hear(lobby, news)).toBe(FULL);
  });
});
