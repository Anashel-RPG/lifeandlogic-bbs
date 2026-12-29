// follows: simple
// The agent that a member connects, and what the portal of that agent shows in three folders of a BBS.
import type { At } from './base';

/** What a folder of a BBS shows from the portal. An operator of the board says it, and nobody else. Without it, a folder holds its own messages. */
export const SHELVES = ['stories', 'ideas', 'rewards'] as const;
export type Shelf = (typeof SHELVES)[number];
/** `yes` and `no` answer a story. `up` likes an idea, and `down` takes that back. */
export const MARKS = ['yes', 'no', 'up', 'down'] as const;
export type Mark = (typeof MARKS)[number];
export type Marked = Exclude<Mark, 'down'>;

/** Where the page goes back to: the BBS, its folder, and the file that was open. */
export interface Back { readonly id: string; readonly folder: string; readonly file: string }
/** With a `mark`, the vote that was pressed is cast once the agent is there. */
export interface AskAgent extends Back { readonly mark?: Marked }
export interface AgentView { readonly since: At | null }
/** `cast`: what became of the vote. « unsure »: the portal did not answer, and it may be counted. */
export interface AgentBack extends AgentView { readonly back: Back | null; readonly cast: 'none' | 'done' | 'unsure' | 'terms' | 'refused' }

/** The address of a picture or of a sound, from the `at` of its view. */
export interface Shot { readonly src: string; readonly title: string; readonly by: string; readonly page: string }
export interface Part { readonly label: string; readonly text: string; readonly dur: number; readonly marks: readonly number[]; readonly audio: string; readonly imgs: readonly Shot[] }
/** A document that the voice names, in the part and at the sentence that name it. */
export interface Cite { readonly part: number; readonly at: number; readonly kind: string; readonly paper: string; readonly title: string; readonly lang: string; readonly date: string;
  readonly url: string; readonly note: string }
export interface Place { readonly lat: number; readonly lon: number }
export interface Film { readonly intro: { readonly text: string; readonly dur: number; readonly audio: string }; readonly parts: readonly Part[]; readonly cites: readonly Cite[] }
/** One story, one idea or one reward. `by`: the name of the agent who had the idea. */
export interface PortalFile {
  readonly id: string; readonly name: string; readonly by: string; readonly place: string; readonly year: string; readonly text: string;
  readonly pictures: readonly Shot[]; readonly sources: readonly { readonly label: string; readonly url: string }[]; readonly at: Place | null;
  readonly votes: { readonly yes: number; readonly no: number } | { readonly ups: number }; readonly film: Film | null;
}
/** `mine`: what the agent of this member said, by file. Null with an agent: the portal did not say. `terms`: the agent has accepted the ones of today. */
export interface PortalView { readonly shelf: Shelf; readonly at: string; /** The folder of the projector's room. */ readonly room: string; readonly files: readonly PortalFile[];
  readonly agent: At | null; readonly mine: Readonly<Record<string, Marked>> | null; readonly terms: boolean }
/** `nonce` is made by the page for one press: the same one twice is one vote. */
export interface MarkFile { readonly file: string; readonly mark: Mark; readonly nonce: string }
export interface MarkDone { readonly votes: PortalFile['votes']; readonly mine: Marked | null }
