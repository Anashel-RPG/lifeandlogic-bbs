// follows: proof, door, owner
// The line of the lobby, when its session or a place in a closed conference ends while it opens. The word of that end reaches the lobby before the line is there, so the door asks a second time.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { refuse } from '#hub-core/door/refusal';
import { BOARD, boardAt } from '../../workers/bbs/src/ask';
import { lobbyAt, lobbyOf } from '../../workers/bbs/src/board/lobby';
import { PersonDesk } from '../../workers/bbs/src/desk/person';
import { Person } from '../../workers/bbs/src/index';
import { env, member, type Member } from '../kit';
import { ear, neighbours, newConf } from './play';

const SOON = { timeout: 20_000 }, place = (conference: string) => ({ conference, name: 'Closed', parent: null, last: 0, hidden: true, role: 'reader' as const });
const knock = (who: Member) => who.fetch('/api/lobby', { headers: { upgrade: 'websocket' } });
/** The lines of this member that are open in their lobby. */
const open = (who: Member): Promise<number> =>
  runInDurableObject(lobbyAt(env, lobbyOf(env, who.num)), (_, state) => state.getWebSockets(`line:${who.num}`).filter((line) => line.readyState === 1).length);
beforeEach(async () => { neighbours(); await boardAt(env).face(BOARD); }, 60_000);
afterEach(() => { vi.restoreAllMocks(); });

describe('the line of the lobby', { timeout: 60_000 }, () => {
  it('is closed when a place in a closed conference ended while it opened, and the page comes back with the places of now', async () => {
    const a = await member('Ada Lark'), closed = newConf();
    vi.spyOn(PersonDesk.prototype, 'places').mockImplementationOnce(() => [place(closed)]).mockImplementation(() => []);
    const answer = await knock(a);
    expect(answer.status).toBe(101);
    const line = ear(answer);
    await vi.waitFor(() => { expect(line.closed).toEqual([4401]); }, SOON);
    expect(await open(a)).toBe(0);
    const next = ear(await knock(a));
    expect([await open(a), next.closed]).toEqual([1, []]);
  });
  it('is closed when its session ended while it opened, and the page has to sign in', async () => {
    const a = await member('Ada Lark');
    vi.spyOn(Person.prototype, 'speaks').mockImplementationOnce(() => refuse('SIGN_IN'));
    expect((await knock(a)).status).toBe(401);
    expect(await open(a)).toBe(0);
  });
  it('stays open when the same places come in another order', async () => {
    const a = await member('Ada Lark'), [one, two] = [place(newConf()), place(newConf())];
    vi.spyOn(PersonDesk.prototype, 'places').mockImplementationOnce(() => [one, two]).mockImplementation(() => [two, one]);
    const line = ear(await knock(a));
    expect([await open(a), line.closed]).toEqual([1, []]);
  });
});
