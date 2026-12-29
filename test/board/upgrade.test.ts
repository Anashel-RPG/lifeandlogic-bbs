// follows: proof, owner
import { runInDurableObject } from 'cloudflare:test';
import { expect, it, vi } from 'vitest';
import { BOARD, boardAt, conferenceAt, from } from '../../workers/bbs/src/ask';
import { firstConferences, itself } from '../../workers/bbs/src/board/first';
import { env } from '../kit';

it('the board keeps a live thread, a custom description and a closed room as it upgrades', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  const board = boardAt(env), by = itself(env), all = firstConferences(env), games = 'c-gamesandstories', custom = 'c-oldboards', secret = 'c-madebymembers';
  const prior = (id: string) => ({ ...all[id]!, ...all[id]!.earlier! });
  const at = (id: string) => conferenceAt(env, id);
  await runInDurableObject(board, (_, s) => { s.storage.kv.put('opened', { conferences: 1, news: 2 }); });
  await from(() => at(games).open(games, by, { ...prior(games), order: 3 }));
  await from(() => at(games).post(games, { from: by, id: 'earlier-post', subject: 'Before the upgrade', body: 'An old thread', files: [], parent: null, at: Date.now() }));
  await from(() => at(custom).open(custom, by, { ...prior(custom), about: 'A custom purpose' }));
  await from(() => at(secret).open(secret, by, { ...prior(secret), hidden: true, visitors: 'none' }));
  await board.face(BOARD);
  await vi.waitFor(async () => {
    const tree = await from(() => board.tree(BOARD));
    expect(tree.conferences.find((c) => c.id === games)).toMatchObject({ name: 'Games', order: 4, last: 1, icon: 'topic-games' });
    expect(tree.conferences.find((c) => c.id === custom)).toMatchObject({ about: 'A custom purpose', name: 'The Old Boards' });
    expect(tree.conferences.some((c) => c.id === secret)).toBe(false);
    expect(tree.conferences.filter((c) => c.parent === 'c-languages')).toHaveLength(6);
  }, { timeout: 15000 });
  const before = await from(() => at(games).view(games, null));
  await from(() => at(games).open(games, by, all[games]!));
  expect(await at(games).view(games, null)).toEqual(before);
  expect(await at(games).read(games, null, 1)).toMatchObject({ subject: 'Before the upgrade', body: 'An old thread' });
  expect(await at(secret).view(secret, null)).toHaveProperty('refused');
  vi.restoreAllMocks();
}, 30000);
