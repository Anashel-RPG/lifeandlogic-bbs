// follows: simple, owner
// What one object of the board gives to another. The page never sees these shapes: `key` and the numbers of a print stay on the server.
import type { Hold } from '#hub-core/session/access';
import type { Addressee, At, FileType, Num, PersonRef, Role, Standing } from './shapes/base';
import type { Draft, Act as Did, Parent, Priority } from './shapes/mail';
import type { PostState } from './shapes/conf';

/** What a session says at each request. `hold` is what the list of operators gave at the sign-in, null for everybody else, and nobody but `ops/gate.ts` reads it. */
export interface Here { readonly name: string; readonly standing: Standing; readonly hold: Hold | null }

/** A file as it is kept. `key` is its place in the bucket FILES. */
export interface Stored { readonly id: string; readonly key: string; readonly name: string; readonly size: number; readonly type: FileType; readonly print: string; readonly about?: string }

/** A picture that a member lent to a BBS, and the name of the mark on it. */
export interface Lent { readonly place: string; readonly file: Stored }
/** A letter on its way to one person. The id is the same for everybody who gets it. No blind copy is ever written here. */
export interface Incoming {
  readonly id: string; readonly from: PersonRef; readonly to: readonly Addressee[]; readonly cc: readonly Addressee[]; readonly subject: string; readonly body: string;
  readonly files: readonly Stored[]; readonly parent: Parent | null; readonly priority: Priority; readonly at: At;
  readonly invitation?: { readonly kind: 'date' | 'room'; readonly id: string };
  /** From the board itself or its operator: no block stops it. */
  readonly board?: true;
  /** Whose names the board wrote inside the text, over a message that was sent on. It serves the end of their accounts, and no reader ever sees this list. */
  readonly heads?: readonly PersonRef[];
}
/** What somebody did with a letter or a post, for the person who sent it. */
export interface Happened { readonly id: string; readonly act: Did; readonly who: PersonRef; readonly at: At; readonly note?: string }

/** What a person sends to a conference. `id` is the draft's: the same one twice gives the same number. */
export interface NewPost { readonly id: string; readonly from: PersonRef; readonly subject: string; readonly body: string;
  readonly files: readonly Stored[]; readonly parent: number | null; readonly at: At; readonly about?: string; readonly folder?: string;
  /** Whose names the board wrote in the text, over a message that was sent on. */
  readonly heads?: readonly PersonRef[];
  /** An operator writes: the door asked the list of operators at the sending. */
  readonly staff?: true }
export interface Posted { readonly n: number; readonly state: PostState }
/** What became of a post, for its author. When it is refused, `draft` gives the text back. */
export interface Decided { readonly conference: string; readonly name: string; readonly n: number; readonly state: PostState; readonly why: string;
  readonly by: PersonRef; readonly at: At; readonly draft?: Draft;
  /** Whose names stand in that text, over a message that was sent on. */
  readonly heads?: readonly PersonRef[] }
/** Words of somebody who left went out of a post. `body`: the text as it is now, for the copy that its author kept and for the one of a report. */
export interface Reworded { readonly conference: string; readonly n: number; readonly body: string }

/**
 * The place of a member in a closed conference, or a role of their own in an open one. `by`: who gave it last. `alone`: the one controller, when there is exactly one.
 * These two serve the choice of a member who blocked somebody. No page ever gets them.
 */
export interface Place { readonly conference: string; readonly name: string; readonly parent: string | null; readonly last: number; readonly hidden: boolean; readonly role: Role;
  readonly by?: Num | null; readonly alone?: Num | null }

/** What a report shows to the operator, and nothing around it that nobody reported, but for a conference or a room. `after`: this one came after the reported one. */
export interface Item { readonly about: PersonRef; readonly at: At; readonly title: string; readonly text: string;
  readonly around: readonly { readonly who: string; readonly text: string; readonly after?: true }[]; readonly files: readonly Stored[] }
/** What the operator decides for one item: it folds, it opens again, it is taken away, or it is sealed for the law. */
/** `hold`: closed for everybody with its words, until the operator tells the police (`seal`) or says that the report was a mistake (`free`). `free` opens nothing else. */
export type Shut = 'fold' | 'open' | 'remove' | 'seal' | 'hold' | 'free';

/** One line of the operator's log. `who` is a number or « board ». */
export interface Trail { readonly who: string; readonly act: string; readonly on: string; readonly why: string; readonly at: At }
/**
 * One page of what an object holds of a person, for the copy of their account. Each row gives its own files, in the order in which its value names them:
 * two members can have a file with the same number, so a number alone says nothing. `files` of the page: those that no row names.
 */
export interface Part { readonly rows: readonly { readonly kind: string; readonly value: unknown; readonly files?: readonly Stored[] }[]; readonly files: readonly Stored[];
  readonly next: string | null }
/** The line of a member in the Directory. Null in `online`: this person does not show it. */
export interface DirectoryLine { readonly name: string; readonly location: string; readonly chat: boolean; readonly online: boolean | null }
/** The words of one post, for the Index. The text itself is not kept there. */
export interface Words { readonly conference: string; readonly n: number; readonly from: Num | null; readonly subject: string; readonly body: string; readonly at: At;
  /** Names and descriptions of its files, one to a line. */
  readonly files?: string }
