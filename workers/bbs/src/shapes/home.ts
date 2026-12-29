// follows: simple
// The BBS of a member: one conference of the kind « home », with its folders inside it and a dress of its own.
import { SHELVES } from './agent';
import type { At, FileRef, Num, PersonRef } from './base';

/** How somebody gets in. `open`: every member reads it, and joins to write. `ask`: its card alone shows, and those who run it say yes. `invite`: nobody else knows that it exists. */
export const ENTRIES = ['open', 'ask', 'invite'] as const;
export type Entry = (typeof ENTRIES)[number];
/** The colours of its windows. `reader`: those of whoever looks. */
export const THEMES = ['reader', 'harbour', 'forest', 'brick', 'plum', 'sand', 'night'] as const;
export type Theme = (typeof THEMES)[number];
/** What its splash screen shows: its own icon on its own colours, or one of the pictures of the board. */
export const ARTS = ['icon', 'harbour'] as const;
export type Art = (typeof ARTS)[number];
export interface Dress { readonly theme: Theme; readonly art: Art }
/** `picture`: the number of an upload of this member, null to take the one of now away. Without it, the picture stays as it is. */
export interface DressChange extends Dress { readonly picture?: string | null }
/** What everybody may know of it, before they join. `picture` fills its welcome, at its door and in the view of the BBS. */
export interface HomeCard extends Dress { readonly entry: Entry; readonly by: PersonRef; readonly picture?: FileRef;
  /** When it was made, and how many people are in it. Absent on a card that was written before the board said so. */ readonly made?: At; readonly members?: number;
  /** An operator made one of its folders show the portal: its icon stands on the background of every member. */ readonly portal?: true }

/** What a folder shows in the place of messages: a part of the portal, or `events`, the shared calendar of this very BBS. */
export const SHOWS = [...SHELVES, 'events'] as const;
export type Shows = (typeof SHOWS)[number];
/** A folder of a home, up to three deep. `parent` null: it stands in the first window. Their order is the one of the list. */
export interface Folder { readonly id: string; readonly name: string; readonly icon: string; readonly parent: string | null;
  /** What it shows in the place of messages. */ readonly shelf?: Shows }
/** `last`: the newest post that readers can open in it, 0 for none. */
export interface FolderRow extends Folder { readonly last: number }
/** `asks`: how many people wait for a yes, for those who run it. `front`: the newest post that is in no folder. */
export interface HomeView extends HomeCard { readonly folders: readonly FolderRow[]; readonly front: number; readonly asks?: number }

export interface NewHome extends Dress { readonly name: string; readonly about: string; readonly entry: Entry; readonly icon?: string }
/** With an `id`, that folder changes. Without one it is new. `parent`: a folder, or `front` for the first window.
 * `before` moves it in front of another one of the same place, and `last` puts it at the end. `shelf`: an operator says what it shows, and `none` gives it its messages back. */
export interface FolderChange { readonly id?: string; readonly name?: string; readonly icon?: string; readonly parent?: string; readonly before?: string; readonly shelf?: Shows | 'none' }
/** What somebody finds at the door of a home, before its first window. `state`: they are in it, they wait for an answer, or neither. */
export interface HomeDoor { readonly id: string; readonly name: string; readonly about: string; readonly icon: string; readonly home: HomeCard; readonly state: 'in' | 'asked' | 'out' }
export interface AskRow { readonly who: PersonRef; readonly at: number }
export interface AskAnswer { readonly person: Num; readonly yes: boolean }
/** What the operator chose for the whole board. Without it, the board is as it came. `words`: a line under its name on the splash screen. */
export interface BoardDress { readonly theme: Theme; readonly words: string }
