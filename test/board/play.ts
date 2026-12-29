// follows: proof
// What the tests of the board share: branches, open lines, and the board alone while its neighbours are played.
import { runInDurableObject } from 'cloudflare:test';
import { vi } from 'vitest';
import { openLine } from '#hub-core/object/lines';
import { boardAt } from '../../workers/bbs/src/ask';
import { lobbyAt, rightsOf } from '../../workers/bbs/src/board/lobby';
import { Room } from '../../workers/bbs/src/chat/room';
import { Conference } from '../../workers/bbs/src/leave/conference';
import type { Branch } from '../../workers/bbs/src/shapes/conf';
import { env, HOST, HOUR } from '../kit';

let n = 0;
export const newConf = (): string => `c-test${String(++n).padStart(6, '0')}`;
export const branch = (more: Partial<Branch> = {}): Branch => ({
  id: newConf(), name: 'Harbour', parent: null, about: 'Boats', icon: 'news', kind: 'talk', open: true, last: 0, at: 1, order: 9, ...more,
});

/** The opening day is played: the conferences and the room answer yes, and their calls are kept. */
export function neighbours() {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  return {
    nest: vi.spyOn(Conference.prototype, 'nest').mockReturnValue({ covered: false }),
    open: vi.spyOn(Conference.prototype, 'open').mockReturnValue({} as never), post: vi.spyOn(Conference.prototype, 'post').mockResolvedValue({ n: 1, state: 'live' }),
    room: vi.spyOn(Room.prototype, 'open').mockReturnValue({} as never), fix: vi.spyOn(Conference.prototype, 'fix').mockReturnValue(true),
  };
}
/** The setting `OPENING`, as the object `board` reads it. */
export const opening = (how: 'open' | 'closed'): Promise<void> => runInDurableObject(boardAt(env), (object) => { (object as unknown as { env: object }).env = { ...env, OPENING: how }; });

export interface Ear { readonly line: WebSocket; readonly heard: { say: string; v?: number; closed?: string; id?: string; here?: number; at: number }[]; readonly closed: number[] }
export function ear(answer: Response): Ear {
  const line = answer.webSocket!, heard: Ear['heard'] = [], closed: number[] = [];
  line.addEventListener('message', (e) => { const text = String(e.data); if (text.startsWith('{')) heard.push({ ...(JSON.parse(text) as { say: string }), at: Date.now() }); });
  line.addEventListener('close', (e) => { closed.push(e.code); });
  line.accept();
  return { line, heard, closed };
}
/** A line in one lobby, as the door opens it once it has read the rights. */
export const seated = async (lobby: string, person: string, closed: readonly string[] = [], session = 'a'.repeat(64)): Promise<Ear> =>
  ear(await openLine(lobbyAt(env, lobby), new Request(`${HOST}/api/lobby`, { headers: { upgrade: 'websocket' } }),
    { account: lobby, person, rights: rightsOf(session, closed), until: Date.now() + HOUR }));
