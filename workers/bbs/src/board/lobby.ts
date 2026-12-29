// follows: owner, edge, door
// Where the line of a Desktop is, and what it may hear. `lobby-00` and the next ones share the lines by a print of the member's number.
import { openLine, type Seat } from '#hub-core/object/lines';
import { nameOf } from '#hub-core/object/name';
import { from, personAt } from '../ask';
import type { Num } from '../shapes/base';

type Env = Cloudflare.Env;
const HOUR = 3_600_000;
/** A line lives 12 hours at most. Its page comes back by itself, and the rights are read again. */
const LIFE = 12 * HOUR;
/** The closed conferences that one line can hear of: what is written on a line has 16,384 bytes. The page learns of the others at its next question. */
const CLOSED_MOST = 500;

export const lobbies = (env: Env): readonly string[] => Array.from({ length: Math.max(1, Math.floor(Number(env.LOBBIES) || 1)) }, (_, i) => `lobby-${String(i).padStart(2, '0')}`);
/** All screens of a member use the same lobby as long as the number of lobbies stays the same. */
export function lobbyOf(env: Env, num: Num): string {
  let print = 0x811c9dc5;
  for (let i = 0; i < num.length; i++) print = Math.imul(print ^ num.charCodeAt(i), 0x01000193) >>> 0;
  const all = lobbies(env);
  return all[print % all.length]!;
}
export const lobbyAt = (env: Env, lobby: string) => env.BOARDS.getByName(nameOf(lobby));

const SESSION = 'session:';
/** What the seat of a line holds: its session, then the closed conferences where this member has a place now. */
export const rightsOf = (session: string, closed: readonly string[]): string[] => [SESSION + session, ...closed.slice(0, CLOSED_MOST)];
export const tagsOf = (seat: Seat): string[] => seat.rights.filter((r) => r.startsWith(SESSION));
export const tagOf = (session: string): string => SESSION + session;

/** Opens the line of this session. The rights are read here, by us, and nothing of the request but its number goes through. */
export async function openLobby(env: Env, request: Request, num: Num, session: { readonly id: string; readonly ends: number }): Promise<Response> {
  const mine = async (): Promise<string[]> => (await from(() => personAt(env, num).places(num))).filter((p) => p.hidden && p.role !== 'none').map((p) => p.conference).sort();
  const closed = await mine(), lobby = lobbyOf(env, num);
  const opened = await openLine(lobbyAt(env, lobby), request, { account: lobby, person: num, rights: rightsOf(session.id, closed), until: Math.min(session.ends, Date.now() + LIFE) });
  if (opened.status !== 101) return opened;
  // A session or a place that ended meanwhile told the lobby to close this line before it was open. Nobody would close it later.
  try {
    const [now] = await Promise.all([mine(), from(() => personAt(env, num).speaks(num, session.id))]);
    if (String(now) !== String(closed)) await leaveLobby(env, num, session.id);
  } catch (e) { await leaveLobby(env, num, session.id); throw e; }
  return opened;
}
/** Closes the lines of this member in the lobby, or those of one session: a place changed, or a session ended. The page comes back by itself while it still may. */
export async function leaveLobby(env: Env, num: Num, session?: string): Promise<void> {
  const lobby = lobbyOf(env, num);
  await from(() => lobbyAt(env, lobby).quit(lobby, num, session ?? null));
}
