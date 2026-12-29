// follows: simple, owner
// What the operator's desk asks of a member's object and of the shared ones, in one place, so that each question is written once.
import { isRefusal, Refused, type Refusal } from '#hub-core/door/refusal';
import { conferenceAt, directoryAt, from, personAt, roomAt } from '../ask';
import type { Item, Shut } from '../inside';
import type { Addressee, At, Lang, Num, Standing, Target } from '../shapes/base';

type Env = Cloudflare.Env;
/** `to`: the people that a letter shows, or the conference of a post. */
export type Whole = Item & { readonly to?: readonly Addressee[] };
/** Who this is, for the console: never an address. `joined` is 0 for an account that nobody finished. */
export interface Card { readonly name: string; readonly lang: Lang; readonly standing: Standing; readonly until: At | null; readonly joined: At; readonly seen: At }
export interface Roll { readonly rows: readonly { readonly id: Num; readonly name: string }[]; readonly next: string | null; readonly members: number; readonly online: number }

export const cardOf = (env: Env, num: Num): Promise<Card> => from(() => personAt(env, num).card(num));
/** Whether this member is an operator now. It throws when the list of the operators is silent. */
export const operates = (env: Env, num: Num): Promise<boolean> => from(() => personAt(env, num).operates(num));
export const shutProfile = async (env: Env, num: Num, how: Shut): Promise<true | Refusal> => personAt(env, num).shutProfile(num, how);
export const rollOf = (env: Env, q: string, next: string | null, most?: number): Promise<Roll> => from(() => directoryAt(env).roll('directory', q, next, most));
export const postOf = (env: Env, id: string, n: number, who?: Num): Promise<Item> => from(() => conferenceAt(env, id).postFor(id, n, who));
export const lineOf = (env: Env, room: string, n: number, who?: Num): Promise<Item> => from(() => roomAt(env, room).lineFor(room, n, who));
/** The picture of a welcome leaves when another one takes its place: what stands there then is another thing. */
const having = <T extends Item>(target: Target, item: T): T | null => (target.kind === 'file' && !item.files.some((one) => one.id === target.file) ? null : item);
/**
 * A reported post or line as its own place has it now, or the post that a reported file is in. That place alone knows whether the words are still there.
 * Null: they have left, on their day, or with their author, their conference or their room. A profile that the operator removed was emptied at once. Undefined: nothing says it.
 */
export async function placed(env: Env, target: Target, removed: boolean): Promise<Item | null | undefined> {
  if (target.kind === 'profile') return removed ? null : undefined;
  const at = target.kind === 'file' ? target.in : target;
  try {
    return 'conference' in at ? having(target, await postOf(env, at.conference, at.n)) : 'room' in at ? await lineOf(env, at.room, at.n) : undefined;
  } catch (e) {
    if (e instanceof Refused && e.word === 'NOT_FOUND') return null;
    throw e;
  }
}
/** The whole post or letter that was reported, or that a reported file is in, with its title, its words, its files and where it went. A seal takes all of it away from the
 * board, so the sealed case keeps all of it. Null: it is a line or a profile, or it is not there any more. */
export async function wholeOf(env: Env, target: Target, by: Num | null): Promise<Whole | null> {
  const place = target.kind === 'file' ? target.in : target.kind === 'letter' ? { letter: target.id } : target.kind === 'post' ? target : null;
  try {
    if (!place) return null;
    if (!('letter' in place)) return having(target, await postOf(env, place.conference, place.n));
    return by ? await from(() => personAt(env, by).letterFor(by, place.letter)) : null;
  } catch (e) {
    if (e instanceof Refused && e.word === 'NOT_FOUND') return null;
    throw e;
  }
}
/** The author's own copy of a post that is held, sealed or free again: the letter that they sent, with its words and its files. */
export const sealPosted = (env: Env, num: Num, conference: string, n: number, how: 'seal' | 'hold' | 'free'): Promise<true | Refusal> =>
  personAt(env, num).sealPosted(num, conference, n, how);

/** An answer of another object in a piece of owed work. What is not there any more has nothing left to do, and everything else is tried again. False: it was not there. */
export function done(answer: unknown): boolean {
  if (!isRefusal(answer)) return true;
  if (answer.refused === 'NOT_FOUND') return false;
  throw new Error(`the neighbour answered ${answer.refused}`);
}
