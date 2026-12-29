// follows: simple
import type { At, Can, FileRef, PersonRef, Role } from './base';
import type { BoardDress, Entry, HomeCard, HomeView } from './home';
import type { Parent } from './mail';

/** One conference in the board's tree. The tree holds what everybody may see, and never a closed one. A BBS that one asks to join (`home.entry`) shows its card alone.
 *  `last`: number of the newest post that readers can open. */
export interface Branch { readonly id: string; readonly name: string; readonly parent: string | null; readonly about: string; readonly icon: string;
  readonly kind: 'talk' | 'news' | 'library' | 'home'; readonly open: boolean; readonly last: number; readonly at: At; readonly order: number;
  readonly home?: HomeCard }
export interface RoomRow { readonly id: string; readonly name: string; readonly about: string; readonly here: number }
/** The edge copy that every Desktop reads. `v` grows at each change. */
export interface Tree { readonly v: number; readonly conferences: readonly Branch[]; readonly rooms: readonly RoomRow[];
  /** What the operator chose for the whole board. Absent: it is as it came. */
  readonly dress?: BoardDress }

export interface ConferenceView extends Omit<Branch, 'home'> { readonly home?: HomeView; readonly hidden: boolean; readonly supervised: boolean; readonly role: Role; readonly can: Can;
  readonly everyone: Role; readonly visitors: Role; readonly count: number; readonly pending: number; readonly made: At; readonly by: PersonRef }
export interface NewConference { readonly name: string; readonly about: string; readonly parent: string | null; readonly hidden: boolean;
  readonly supervised: boolean; readonly kind?: 'talk' | 'library'; readonly icon?: string }
export type ConferenceChange = Partial<Omit<NewConference, 'parent' | 'kind'>> & { readonly everyone?: Role; readonly visitors?: Role; readonly entry?: Entry };
export interface RightRow { readonly who: PersonRef; readonly role: Role; readonly at: At }

export type PostState = 'live' | 'pending' | 'refused' | 'removed' | 'folded';
/** One line of a conference. A pending post shows its title and opens for nobody but its author and those who approve. */
export interface PostRow { readonly n: number; readonly from: PersonRef; readonly subject: string; readonly at: At; readonly size: number; readonly files: number;
  readonly state: PostState; readonly thread: number; readonly parent: number | null; readonly depth: number;
  /** The folder of a home where it stands. Absent: its first window. */
  readonly folder?: string }
export interface Post extends PostRow { readonly body: string; readonly attached: readonly FileRef[]; readonly why?: string; readonly answers?: Parent }
/** The posts of one conference, newest number last. `v` names the edge copy. */
export interface Posts { readonly v: number; readonly last: number; readonly rows: readonly PostRow[]; readonly more: boolean;
  /** The key of the next page of a sorted list, given back as `next`. */
  readonly next?: string | null;
  /** The newest numbers that nobody can open any more: the page marks them read, so that the count of the unread stays true. */
  readonly gone?: readonly number[] }
/** One discussion: the message at its head, its newest answers (three at most, the newest first), how many answers it has, and the numbers of the newest fifty. */
export interface Talk { readonly topic: PostRow; readonly last: readonly PostRow[]; readonly answers: number; readonly newest: readonly number[] }
export interface Talks { readonly v: number; readonly last: number; readonly rows: readonly Talk[]; readonly more: boolean; readonly next: string | null; readonly gone?: readonly number[] }
/** Older answers of one discussion, the newest first. */
export interface Answers { readonly rows: readonly PostRow[]; readonly more: boolean }
/** The people and the discussions that the letters of the filter name, the most recent first. `count`: how many messages each one has here. */
export interface Proposals { readonly people: readonly { readonly who: PersonRef; readonly count: number }[];
  readonly subjects: readonly { readonly thread: number; readonly subject: string; readonly count: number }[] }
/** What the operators of the board announce in one conference, the newest first, twenty at most. `unread` is always false for a visitor. */
export interface Notice { readonly n: number; readonly subject: string; readonly body: string; readonly from: PersonRef; readonly at: At; readonly unread: boolean }
export interface Notices { readonly v: number; readonly rows: readonly Notice[] }
export interface NewNotice { readonly subject: string; readonly body: string }
/** A message and what it answers, the nearest first. `more`: the last of them answers another one still. */
export interface Above { readonly post: Post; readonly above: readonly Post[]; readonly more: boolean }
export interface Decide { readonly n: number; readonly yes: boolean; readonly why?: string }
