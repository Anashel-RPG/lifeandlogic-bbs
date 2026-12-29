// follows: simple
// The member, lobby, conference and room each have a stream. Most updates tell the page what to fetch. Only chat sends the message text.
import type { Num, PersonRef } from './base';
import type { Line } from './chat';
import type { Me } from './sign';

/** GET /api/line: my own line. Each word names what to ask again. */
export type MineSays =
  | { readonly say: 'mail'; readonly unread: number }        // GET /api/mail, or the count alone
  | { readonly say: 'desk' }                                 // settings, shortcuts, marks: GET /api/desk
  | { readonly say: 'rights'; readonly conference: string }  // GET /api/conferences/:id
  | { readonly say: 'dates' }
  | { readonly say: 'invited'; readonly id: string }         // GET /api/invitations
  | { readonly say: 'report' }                               // GET /api/reports
  | { readonly say: 'export' }
  /** And the line closes. « again »: this browser signed in again, so its page stays and its line opens again. */
  | { readonly say: 'over'; readonly why: 'signed-out' | 'again' | 'deleted' }
  /** With the reason and the end: no session is left to ask for them, so the page that is open reads them here. Nobody else has a line where this is said. */
  | { readonly say: 'over'; readonly why: 'suspended'; readonly suspended: NonNullable<Me['suspended']> };

/** GET /api/lobby: what concerns the whole board. `v` is the version of the tree, `closed` the closed conferences of this person that moved.
 *  `here`: about how many lines of the whole board hear these words now. Each page then waits a random moment that grows with it,
 *  and keeps the figure for the day when every line falls at once. */
export type LobbySays =
  | { readonly say: 'board'; readonly v: number; readonly closed?: string; readonly here?: number; readonly moves?: Moves }
  | { readonly say: 'notice'; readonly id: string; readonly here?: number }
  | { readonly say: 'release'; readonly release: number; readonly here?: number };

/** All that changed in the tree since the version `from`: the last number and the hour of each conference that has a new post, and how many people are in a room now. `v`: what each made.
 *  A page whose tree is not older than `from` writes them in it and asks nothing. When anything else changed, the word carries no moves, and each page asks for the tree. */
export interface Moves {
  readonly from: number;
  readonly posts: readonly (readonly [conference: string, last: number, at: number, v: number])[]; readonly rooms: readonly (readonly [room: string, here: number, v: number])[];
}

/** GET /api/conferences/:id/line. `here`: about how many lines hear these words now, as in the lobby. It is said from a hundred lines on: a small figure would tell who is there. */
export type ConferenceSays =
  | { readonly say: 'posts'; readonly last: number; readonly v: number; readonly here?: number }
  | { readonly say: 'changed'; readonly n: number; readonly v: number; readonly here?: number }
  | { readonly say: 'announced'; readonly v: number; readonly here?: number }
  | { readonly say: 'about'; readonly here?: number };

/** On GET /api/rooms/:id/line?after=41 the room first sends missed lines once each, within the last 5,000 line numbers. Live chat follows. */
export type RoomSays =
  | { readonly say: 'lines'; readonly lines: readonly Line[] }
  | { readonly say: 'here'; readonly here: readonly PersonRef[] }
  | { readonly say: 'gone'; readonly n: number }             // a line that was removed
  | { readonly say: 'over' };
/** The only words that a page sends on a line. Everything that writes goes by a door. */
export type PageSays = { readonly say: 'here' };
export type { Num };
