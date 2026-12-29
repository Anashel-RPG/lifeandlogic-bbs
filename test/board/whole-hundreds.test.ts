// follows: proof, quiet
// Every line hears about how many others there are, in whole hundreds. A member who does not show when they are online moves nothing.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { lobbyAt } from '../../workers/bbs/src/board/lobby';
import { env } from '../kit';
import { neighbours, seated } from './play';

beforeEach(() => { neighbours(); });
afterEach(() => { vi.restoreAllMocks(); });

it('the figure is a whole hundred, and it stays the same when one more member arrives', async () => {
  const lobby = 'lobby-09', one = await seated(lobby, 'p_first'), said: (number | undefined)[] = [];
  const hear = async (v: number) => {
    expect(await lobbyAt(env, lobby).hear(lobby, { v, moved: true, closed: [], notices: [], release: null })).toBeGreaterThan(0);
    await vi.waitFor(() => { expect(one.heard.some((word) => word.v === v)).toBe(true); }, { timeout: 10_000 });
    said.push(one.heard.find((word) => word.v === v)!.here);
  };
  await hear(101);
  await seated(lobby, 'p_unseen');
  await hear(102);
  expect(said).toEqual([100, 100]);
}, 30_000);
