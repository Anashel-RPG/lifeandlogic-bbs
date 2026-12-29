// follows: owner, vault, ceiling
// The places outside a member's object that their end visits. Each one bears being visited twice, and says how many things it removed.
import { Refused } from '#hub-core/door/refusal';
import { emptyFolder, type Emptied, type Place } from '#hub-core/object/erase';
import { conferenceAt, deskAt, directoryAt, from, personAt, roomAt, wordsAt } from '../ask';
import { leaveLobby } from '../board/lobby';
import type { Num } from '../shapes/base';
import type { Trace } from '../sign/person';

type Env = Cloudflare.Env;
/** Where a walk along the traces stands: the last one that was asked, and those that did not answer. A visit that is cut goes on from there. */
export interface Stand { readonly at: string; readonly silent: readonly string[] }
export interface Walk { read(name: string): Stand; write(name: string, stand: Stand): void; next(place: Trace, after: string, most: number): readonly string[];
  /** Before the first step: after an older state came back, the traces are not all there. */
  again(place: Trace, signal: AbortSignal): Promise<void> }
const TOGETHER = 6, WALK = 20_000;
export const folderOf = (num: Num): string => `exports/${num}/`;

/** Until this thing holds nothing more. What does not exist, or belongs to somebody who left, holds nothing. */
async function whole(ask: () => Promise<Emptied>, signal: AbortSignal): Promise<number> {
  for (let gone = 0; ;) {
    signal.throwIfAborted();
    let page: Emptied;
    try { page = await ask(); } catch (e) { if (e instanceof Refused && e.word === 'NOT_FOUND') return gone; throw e; }
    if (page.more && !page.gone) throw new Error('some are left and none was removed');
    gone += page.gone;
    if (!page.more) return gone;
  }
}
/**
 * Every thing of one kind that the traces name, a few at a time. `one` finishes a thing whole.
 * A thing that does not answer holds back none of the others: the walk passes it, and comes back to it alone until it answers. Only then is this place finished.
 */
function along(name: string, place: Trace, walk: Walk, one: (id: string, signal: AbortSignal) => Promise<number>): Place {
  return async (_who, signal) => {
    await walk.again(place, signal);
    const late = Date.now() + WALK, began = walk.read(name);
    let { at, silent } = began, gone = 0, why: unknown = null;
    const ask = async (ids: readonly string[]): Promise<string[]> => {
      const said = await Promise.allSettled(ids.map((id) => one(id, signal)));
      signal.throwIfAborted();
      return ids.filter((_, i) => { const it = said[i]!; if (it.status === 'fulfilled') { gone += it.value; return false; } why = it.reason; return true; });
    };
    for (let ids = walk.next(place, at, TOGETHER); ids.length && Date.now() <= late; ids = walk.next(place, at, TOGETHER)) {
      silent = [...silent, ...await ask(ids)];
      at = ids.at(-1)!;
      walk.write(name, { at, silent });
    }
    // Each one that was silent before this visit is asked once more. Those that still are go to the end of the line.
    for (let left = at === began.at ? silent.length : 0; left > 0 && Date.now() <= late; left -= TOGETHER) {
      const ids = silent.slice(0, Math.min(left, TOGETHER)), still = await ask(ids);
      silent = [...silent.slice(ids.length), ...still];
      walk.write(name, { at, silent });
    }
    if (!silent.length && !walk.next(place, at, 1).length) { walk.write(name, { at: '', silent: [] }); return { gone, more: false }; }
    if (gone) return { gone, more: true };
    throw why ?? new Error('the walk goes on at the next try');
  };
}

/** `name`: what the account was called, for the reasons that an operator typed. Nothing of it is left once the desk has answered. */
export function placesOf(env: Env, num: Num, walk: Walk, name: () => string): Readonly<Record<string, Place>> {
  const rooms = along('rooms', 'room', walk, (id, signal) => whole(() => from(() => roomAt(env, id).forget(id, num), 10), signal));
  return {
    conferences: along('conferences', 'conference', walk, (id, signal) => whole(() => from(() => conferenceAt(env, id).forget(id, num), 10), signal)),
    // The line of the Desktop is in the lobby. It closes with the rooms.
    rooms: async (who, signal) => { await leaveLobby(env, num); return rooms(who, signal); },
    people: along('people', 'person', walk, async (id, signal) => (id === num ? 0 : whole(() => from(() => personAt(env, id).forget(id, num), 10), signal))),
    directory: () => from(() => directoryAt(env).forget('directory', num), 10),
    words: () => from(() => wordsAt(env).forget('words-1', num), 10),
    desk: () => from(() => deskAt(env).forget('desk', num, name()), 10),
    exports: () => emptyFolder(env.FILES, folderOf(num)),
  };
}
