// follows: simple
// Where the BBS of a member opens: on its splash each time, as a call to it. Its window that is open already comes to the front. Every link to one comes through here, whatever window it was written for.
import { plain } from '../../src/words/links';
import { homes, me } from './store';
import type { Given } from './types';

/** The first page of a BBS is its splash. A window that a reload brings back is inside already. */
export const isInside = (given: Given): boolean => given['in'] === '1' || given['folder'] !== undefined;
export function placeOf(kind: string, given: Given): readonly [kind: string, given: Given] {
  // The address of a BBS by its name. A visitor signs in first, because only a member sees the BBSes. A name that nobody has opens the boards.
  const name = kind === 'home' && !given['id'] ? given['name'] : undefined;
  if (name !== undefined) {
    if (!me()) return [kind, given];
    const one = homes().find((c) => plain(c.name) === plain(name));
    return one ? placeOf('home', { id: one.id }) : ['board', {}];
  }
  const id = given['id'] ?? '';
  if (kind !== 'conf' && (kind !== 'home' || isInside(given))) return [kind, given];
  if (kind === 'conf' && !homes().some((one) => one.id === id)) return [kind, given];
  return ['home', { id }];
}
