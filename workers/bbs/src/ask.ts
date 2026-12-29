// follows: owner, door, ceiling
// Where each object lives. A name comes from a session or from a number that the object itself checks, and never says anything about a person.
import { env as settings } from 'cloudflare:workers';
import { ask } from '#hub-core/door/private';
import type { Refusal } from '#hub-core/door/refusal';
import { nameOf } from '#hub-core/object/name';

type Env = Cloudflare.Env;
/** The one account of what belongs to the whole board. */
export const BOARD = 'board';
export const personAt = (env: Env, num: string) => env.PEOPLE.getByName(nameOf(num));
export const conferenceAt = (env: Env, id: string) => env.CONFERENCES.getByName(nameOf(id));
export const roomAt = (env: Env, id: string) => env.ROOMS.getByName(nameOf(id));
export const boardAt = (env: Env) => env.BOARDS.getByName(BOARD);
export const directoryAt = (env: Env) => env.DIRECTORIES.getByName('directory');
export const wordsAt = (env: Env) => env.INDEXES.getByName('words-1');
export const deskAt = (env: Env) => env.DESKS.getByName('desk');
export const accessAt = (env: Env) => env.ACCESSES.getByName(nameOf(BOARD, 'access'));
export const watchAt = (env: Env) => env.WATCHES.getByName('watch');

/** Conference IDs start with c- and room IDs with r-. The board generates 20 characters after the prefix and accepts 4 to 40 lowercase letters or digits. */
export const CONFERENCE = /^c-[a-z0-9]{4,40}$/;
export const ROOM = /^r-[a-z0-9]{4,40}$/;
/** A folder in the BBS of a member. */
export const FOLDER = /^f-[a-z0-9]{4,40}$/;
export const newId = (kind: 'c' | 'r' | 'f'): string => `${kind}-${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}`;

/** A wait for a neighbour, in seconds. The setting `PATIENCE` is 1 on Cloudflare, and more on a slow computer that runs the tests. */
export const patient = (seconds: number): number => seconds * Math.max(1, Number(settings.PATIENCE) || 1);
/** Calls to an object default to five seconds before PATIENCE applies. A refusal becomes an exception with the same error word. */
export const from = <P extends PromiseLike<unknown>>(call: () => P, seconds = 5): Promise<Exclude<Awaited<P>, Refusal>> =>
  ask(async () => await call(), patient(seconds)) as Promise<Exclude<Awaited<P>, Refusal>>;
