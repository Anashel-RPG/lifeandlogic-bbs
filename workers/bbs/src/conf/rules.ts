// follows: rule, door
// Who may do what in a conference, and how a post shows itself. Plain decisions: no store, no clock, no network.
import { ROLES, type Can, type Num, type Role, type SortBy } from '../shapes/base';
import type { Branch, NewConference, PostState } from '../shapes/conf';
import { folded } from './letters';
import type { Entry, NewHome } from '../shapes/home';

export type ActIn = keyof Can;
/** What a conference says of its own door. `covered`: the conference around it is closed, so this one is too. */
export interface Open { readonly hidden: boolean; readonly covered: boolean; readonly everyone: Role; readonly visitors: Role }
/** What the board itself may ask for when it makes a conference, and no door ever gives. */
export type Founding = Omit<NewConference, 'kind'> & { readonly kind?: Branch['kind']; readonly everyone?: Role; readonly visitors?: Role; readonly order?: number; readonly covered?: boolean;
  readonly earlier?: Pick<NewConference, 'name' | 'about' | 'icon'>;
  readonly home?: Pick<NewHome, 'entry' | 'theme' | 'art'> };
/** What may be asked of a list. `next` is the number of the last row that the page holds. */
export interface Asks { readonly before?: number; readonly after?: number; readonly thread?: number; readonly next?: number; readonly sort?: SortBy; readonly down?: boolean;
  /** The messages of this member alone. */
  readonly who?: Num;
  /** One folder of a home. `front`: what stands in none. */
  readonly folder?: string }

/** What may be asked of the discussions. `next` is the number of the newest message of the last one that the page holds. */
export interface TalkAsks { readonly down?: boolean; readonly next?: number; readonly folder?: string }

/** The doors of a home come from its one switch, and from nothing else. A word that this code does not know closes it. */
export const doorsOf = (entry: Entry): Pick<Open, 'hidden' | 'everyone' | 'visitors'> => ({ hidden: entry !== 'open', everyone: 'reader', visitors: 'none' });

/** Nobody gives their own BBS the name of the board, whatever the accents, the blanks and the capitals. */
export function borrowed(name: string, board: string): boolean {
  const plain = (text: string): string => folded(text).replace(/[^\p{L}\p{N}]/gu, '');
  return plain(name) === plain(board);
}

const rank = (role: Role): number => ROLES.indexOf(role);
export const atLeast = (role: Role, least: Role): boolean => rank(role) >= rank(least);
export const closed = (o: Open): boolean => o.hidden || o.covered;
/** Every member may read it by default, so one shared copy can serve them. A role given by name can still take one person out. */
export const common = (o: Open): boolean => !closed(o) && atLeast(o.everyone, 'reader');
/** Anybody may read it, with no account. */
export const isPublic = (o: Open): boolean => common(o) && o.visitors === 'reader';

/**
 * The role of whoever asks. `own` is a place given by name, and it always wins over what everybody has, up or down. `staff`: an operator, who has the rights of a controller
 * but for a closed conference that somebody still runs. `run`: whether it has a controller of its own.
 */
export function roleOf(o: Open, who: Num | null, own: Role | null, staff = false, run = true): Role {
  if (who === null && !staff) return isPublic(o) ? 'reader' : 'none';
  if (staff && (!closed(o) || !run)) return 'controller';
  if (own) return own;
  return closed(o) ? 'none' : o.everyone;
}
/** What each role opens. A visitor reads the text alone: a file is for members. */
export const canOf = (role: Role, visitor = false): Can => ({
  list: atLeast(role, 'browser'), read: atLeast(role, 'reader'), download: atLeast(role, 'reader') && !visitor, post: atLeast(role, 'contributor'),
  approve: atLeast(role, 'approver'), remove: atLeast(role, 'moderator'), rights: atLeast(role, 'controller'),
});

/** How much of a post somebody sees: all of it, its title, its place alone, or nothing. `kept`: its text is still here, for 30 days after a removal. */
export type Shows = 'whole' | 'title' | 'place' | 'nothing';
export function showsOf(state: PostState, mine: boolean, can: Can, kept: boolean): Shows {
  switch (state) {
    case 'live': return 'whole';
    case 'pending': return mine || can.approve ? 'whole' : 'title';
    case 'refused': return kept && (mine || can.approve) ? 'whole' : 'nothing';
    case 'folded': return mine || can.remove ? 'whole' : 'place';
    case 'removed': return kept && (mine || can.remove) ? 'whole' : 'place';
  }
}

const RE = /^re(?:\((\d{1,4})\))?:\s*/i;
/** Re: , then Re(2): , then Re(3): . */
export function answerTitle(subject: string): string {
  const found = RE.exec(subject), depth = found ? Number(found[1] ?? 1) + 1 : 1;
  return `${depth === 1 ? 'Re' : `Re(${depth})`}: ${subject.replace(RE, '')}`;
}

/** A small figure made of a member's number and of the conference. Two people may have the same one: the second then asks the conference itself, and gets the same answer. */
export function markOf(conference: string, who: Num): number {
  let h = 0x811c9dc5;
  for (const c of `${conference} ${who}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h;
}
