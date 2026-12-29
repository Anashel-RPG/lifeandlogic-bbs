// follows: view, simple
// What moved on the board, written in the tree that a page already has.
import type { Tree } from '../../src/shapes/conf';
import type { Moves } from '../../src/shapes/lines';

/** The tree at the version `v`. Null when this one is older than the moves begin, so that something else may be missing, or when it is not older than `v`. */
export function movedTree(had: Tree, v: number, { from, posts, rooms }: Moves): Tree | null {
  if (had.v < from || had.v >= v) return null;
  const moved = new Map(posts.map(([id, last, at]) => [id, { last, at }])), here = new Map(rooms.map(([id, many]) => [id, many]));
  return { ...had, v, conferences: had.conferences.map((c) => ({ ...c, ...moved.get(c.id) })), rooms: had.rooms.map((r) => ({ ...r, here: here.get(r.id) ?? r.here })) };
}
