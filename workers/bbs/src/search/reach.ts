// follows: rule, door
// Where a search may look, and how a place is written. No store, no network and no clock.
import type { Place } from '../inside';
import type { Role } from '../shapes/base';
import type { Tree } from '../shapes/conf';

export const MOST = 40;
/** What one question to the Index brings at most. */
export const limitTo = (most: number): number => Math.min(Math.max(Math.trunc(most) || 1, 1), 200);
const OPENS: Readonly<Record<Role, boolean>> = { none: false, browser: false, reader: true, contributor: true, approver: true, moderator: true, controller: true };

interface Known { readonly name: string; readonly parent: string | null }
/** `named`: every conference whose name this person may see. `open`: those whose posts they may read. */
export interface Reach { readonly named: ReadonlyMap<string, Known>; readonly open: ReadonlySet<string> }

/**
 * What everybody sees, then the places of this member. A visitor (`places` null) reads and sees only what is marked open. A role of one's own decides over the board's.
 * This list only spares useless questions: each result is asked again to its conference.
 */
export function reachOf(tree: Tree, places: readonly Place[] | null): Reach {
  const named = new Map<string, Known>(), open = new Set<string>();
  for (const { id, name, parent, open: all } of tree.conferences) if (all || places) { named.set(id, { name, parent }); open.add(id); }
  for (const { conference, name, parent, role } of places ?? []) {
    if (role === 'none') named.delete(conference); else named.set(conference, { name, parent });
    if (OPENS[role]) open.add(conference); else open.delete(conference);
  }
  return { named, open };
}

/** The way from the top, by its names. It stops under a conference that this person cannot see. */
function wayTo({ named }: Reach, conference: string): readonly string[] {
  const way: string[] = [];
  for (let at: string | null = conference; at !== null && named.has(at) && !way.includes(at); at = named.get(at)!.parent) way.unshift(at);
  return way;
}
export const placeOf = (reach: Reach, conference: string): string => ['Conferences', ...wayTo(reach, conference).map((id) => reach.named.get(id)!.name)].join(' › ');
/** One conference and those inside it. One that is closed gives the same nothing as one that never existed. */
export const inside = (reach: Reach, conference: string): readonly string[] => [...reach.open].filter((id) => wayTo(reach, id).includes(conference));
