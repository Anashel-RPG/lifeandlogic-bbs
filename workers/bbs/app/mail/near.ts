// follows: edge, simple
// The names that this device knows without the board: the conferences of the tree, and the people of the messages that were open.
import type { Addressee } from '../../src/shapes/base';
import type { Suggestion } from '../../src/shapes/mail';
import { conferences, me } from '../kit/store';
import { begins, has } from './pick';
import { letters } from './read';

export function near(typed: string): readonly Suggestion[] {
  const all: Suggestion[] = [], mine = me()?.id, add = ({ kind, id, name }: Addressee): void => {
    const one = { kind, id, name };
    if (id && id !== mine && begins(name, typed) && !has(all, one)) all.push({ ...one, hint: '' });
  };
  for (const { id, name } of conferences()) add({ kind: 'conference', id, name });
  for (const { from, to, cc } of letters.values()) {
    if (from.id?.startsWith('p_')) add({ kind: 'person', id: from.id, name: from.name });
    for (const a of [...to, ...cc]) add(a);
  }
  return all.slice(0, 8);
}
