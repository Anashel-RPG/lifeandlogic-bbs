// follows: proof, view
// An open page writes in its own tree what a lobby says moved. It must then have the tree that the board would give, and ask for a whole tree only when something else changed.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { movedTree } from '../../workers/bbs/app/kit/moves';
import { BOARD, boardAt } from '../../workers/bbs/src/ask';
import { Board } from '../../workers/bbs/src/board/board';
import type { News } from '../../workers/bbs/src/board/hall';
import type { RoomRow, Tree } from '../../workers/bbs/src/shapes/conf';
import { branch, neighbours } from '../board/play';
import { env } from '../kit';

interface Bell { readonly last: number; readonly tree: number | null; readonly crowd: number }
const board = () => boardAt(env), tree = async () => (await board().tree(BOARD)) as Tree, words: News[] = [];
const inside = <T>(work: (object: Board, storage: DurableObjectStorage) => T) => runInDurableObject(board(), (object, { storage }) => work(object as Board, storage));
const bellIn = ({ kv }: DurableObjectStorage): Bell => kv.get<Bell>('bell') ?? { last: 0, tree: null, crowd: 0 };
const bell = (change: Partial<Bell>) => inside((_, storage) => { storage.kv.put('bell', { ...bellIn(storage), ...change }); });
/** The alarm rings no sooner than twenty seconds from now, so that each test says when the lobbies hear. */
const hold = () => bell({ last: Date.now(), crowd: 128_000 });
/** What waits is said now, by the board's own alarm. */
const say = async () => {
  await inside((object, storage) => {
    const now = bellIn(storage);
    storage.kv.put('bell', { ...now, last: 0, tree: now.tree === null ? null : Date.now() });
    (object as unknown as { wakeFor(job: string): void }).wakeFor('news');
  });
  const said = () => inside((_, storage) => { const { last, tree: due } = bellIn(storage); return last !== 0 || due === null; });
  await vi.waitFor(async () => { expect(await said()).toBe(true); }, { timeout: 20_000, interval: 20 });
  await hold();
};
/** A page that opened now, and does with each word what app/kit/lines.ts does. */
const page = async () => {
  let has = await tree(), asked = 0, heard = words.length;
  return {
    async hears() {
      for (; heard < words.length; heard++) {
        const { v, moves } = words[heard]!;
        has = (moves && movedTree(has, v, moves)) ?? has;
        if (has.v < v) { asked++; has = await tree(); }
      }
      return { has, asked };
    },
  };
};
const room = (here: number): RoomRow => ({ id: 'r-moves', name: 'A quiet one', about: '', here });

beforeEach(async () => {
  neighbours();
  words.length = 0;
  vi.spyOn(Board.prototype, 'hear').mockImplementation((lobby, news) => { if (lobby === 'lobby-00') words.push(news); return 0; });
  await hold();
});
afterEach(async () => { vi.restoreAllMocks(); await bell({ last: 0, crowd: 0 }); });

it('a page that hears what moved has the tree of the board, and asks only when something else changed', async () => {
  const [a, b, c] = [branch(), branch(), branch()];
  for (const one of [a, b, c]) await board().plant(BOARD, one);
  await board().room(BOARD, 'r-moves', room(0));
  await say();
  const open = await page();
  for (const [one, last, at] of [[a, 4, 50], [a, 5, 60], [b, 2, 55]] as const) await board().moved(BOARD, one.id, last, at);
  for (const here of [1, 2, 3]) await board().room(BOARD, 'r-moves', room(here));
  await say();
  expect(await open.hears()).toEqual({ asked: 0, has: await tree() });
  await board().moved(BOARD, c.id, 1, 70); await board().plant(BOARD, branch());
  await say();
  expect(await open.hears()).toEqual({ asked: 1, has: await tree() });
  await board().moved(BOARD, c.id, 2, 80);
  await say();
  expect(await open.hears()).toEqual({ asked: 1, has: await tree() });
});
it('what moves while the lobbies hear is in the next word', async () => {
  const [a, b] = [branch(), branch()];
  for (const one of [a, b]) await board().plant(BOARD, one);
  await say();
  const open = await page();
  await board().moved(BOARD, a.id, 1, 50);
  let moved = false;
  // The first lobby hears slowly: it answers when the other conference has moved.
  vi.mocked(Board.prototype.hear).mockImplementation((async (lobby: string, news: News) => {
    if (lobby === 'lobby-00') { words.push(news); while (!moved) await scheduler.wait(20); }
    return 0;
  }) as never);
  const saying = say();
  await vi.waitFor(() => { expect(words).toHaveLength(2); }, { timeout: 10_000, interval: 20 });
  await board().moved(BOARD, b.id, 7, 60);
  moved = true;
  await saying; await say();
  expect(words.map((w) => w.moves?.posts.map(([id, last]) => [id, last]))).toEqual([undefined, [[a.id, 1]], [[b.id, 7]]]);
  expect(await open.hears()).toEqual({ asked: 0, has: await tree() });
});
it('a page that missed a word asks for the tree, and so does each page when more than fifty things moved', async () => {
  const many = Array.from({ length: 51 }, () => branch());
  for (const one of many) await board().plant(BOARD, one);
  await say();
  const slept = await tree();
  await board().moved(BOARD, many[0]!.id, 1, 50); await say();
  await board().moved(BOARD, many[1]!.id, 1, 60); await say();
  const { v, moves } = words.at(-1)!;
  expect(movedTree(slept, v, moves!)).toBeNull();
  const open = await page();
  for (const one of many) await board().moved(BOARD, one.id, 2, 70);
  await say();
  expect(words.at(-1)!.moves).toBeUndefined();
  expect(await open.hears()).toEqual({ asked: 1, has: await tree() });
});
