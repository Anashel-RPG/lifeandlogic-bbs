// follows: simple
import type { At, FileType, Num, PersonRef, Target } from './base';

export const REASONS = ['spam', 'harass', 'hate', 'illegal', 'copyright', 'child', 'underage', 'other'] as const;
export type Reason = (typeof REASONS)[number];
export interface NewReport { readonly id: string; readonly target: Target; readonly reason: Reason; readonly note: string }
/** What the person who reported sees. */
export interface ReportSlip { readonly id: string; readonly number: string; readonly at: At; readonly reason: Reason; readonly state: 'open' | 'closed';
  readonly answer: string | null; readonly answered: At | null }
/** `free`: the report for the law was a mistake. Only for a sealed case, before the police are told. */
export type Verdict = 'nothing' | 'remove' | 'restore' | 'fold' | 'suspend' | 'ban' | 'seal' | 'free';
/** What the operator sees. `item` is only what was reported, with what surrounds it in a conference or a room, and only
 * in the answer that opens the case. `after`: it came after the reported one. A sealed case has no item. */
export interface Case { readonly id: string; readonly number: string; readonly target: Target; readonly reason: Reason; readonly note: string;
  readonly by: PersonRef; readonly about: PersonRef; readonly at: At; readonly count: number; readonly state: 'open' | 'closed' | 'sealed';
  readonly item: { readonly title: string; readonly text: string; readonly around: readonly { readonly who: string; readonly text: string; readonly after?: true }[];
  readonly files: readonly { readonly name: string; readonly path: string }[] } | null;
  /** The item is folded now, by the operator or by the reports of three members. */
  readonly folded?: true;
  /** The item is removed now, by the operator. */
  readonly removed?: true;
  /** The item was sealed for the law with another case. Nothing of it is here any more: this case closes with « nothing », « suspend » or « ban ». */
  readonly withheld?: true;
  /** The words of the item have left the place where they were, so nothing can show it again. */
  readonly left?: true;
  /** The words, the notes and the files left this case, because it was decided long ago (`WORDS_DAYS` of ops/cases.ts). */
  readonly aged?: true;
  /** The last decision, once there is one. */
  readonly decided?: { readonly verdict: Verdict; readonly why: string; readonly at: At; readonly who: string };
  readonly sealed?: SealedFacts }
/** What is said of a sealed item, so that nobody opens it to know what it is. The legal time starts at `noticed`. `given`: the one copy for the police, and its SHA-256.
 * Until `again`, the operator who took it can take the same bytes again, because a download can break. */
/** `held`: the police are not told yet, and the words are still in their place, closed. The operator can say that the report was a mistake. */
export interface SealedFacts { readonly held?: true; readonly noticed: At | null; readonly ends: At | null; readonly given: { readonly at: At; readonly print: string; readonly again: At } | null;
  readonly files: readonly { readonly type: FileType; readonly size: number; readonly print: string }[] }
/** `noticed`: when the police received the notice, for a case that is already sealed. */
export interface Decision { readonly verdict: Verdict; readonly why: string; readonly days?: number; readonly noticed?: At }
export interface MemberRow { readonly id: Num; readonly name: string; readonly joined: At; readonly seen: At; readonly standing: string; readonly reports: number }
/** `erase` ends the account of a suspended member, as their own deletion does: the same receipt, the same letter. It comes with `sure: true`. */
export interface MemberAct { readonly act: 'suspend' | 'restore' | 'ban' | 'erase'; readonly why: string; readonly days?: number; readonly sure?: true }
export interface Notice { readonly text: string; readonly mail: boolean }
export interface BoardSettings { readonly signUps: boolean; readonly holdNew: boolean }
/** A conference where posts wait for an approval. `unled`: it is private and nobody runs it any more, so an operator does. */
export interface Waiting { readonly conference: string; readonly name: string; readonly pending: number; readonly unled?: true }
export interface TrailRow { readonly at: At; readonly who: string; readonly act: string; readonly on: string; readonly why: string }
export interface OpsView { readonly settings: BoardSettings; readonly open: number; readonly pending: number; readonly members: number; readonly online: number;
  readonly letters: { readonly today: number; readonly most: number }; readonly alerts: readonly { readonly at: At; readonly what: string }[];
  /** Whether a listener counts this board. Without one, the console does not name the telemetry. */
  readonly counted: boolean }

// ── The telemetry: what the board did, in counts that name nobody ──
export const PAGES_OF = ['requests', 'objects', 'files'] as const;
export type TelemetryPage = (typeof PAGES_OF)[number];
export const RANGES = ['hour', 'day', 'days'] as const;
/** Sixty minutes, ninety-six quarters of an hour, or ninety days. */
export type TelemetryRange = (typeof RANGES)[number];
/** The columns of a graph: when each one begins, the last one still running. `since`: when the count began. A column before it is null, and a zero is a zero. */
export interface TelemetryFrame { readonly range: TelemetryRange; readonly columns: readonly At[]; readonly since: At | null; readonly at: At }
/** `half`: half of them ended within so many milliseconds. `slow`: where the slowest tenth begins. Null when nothing was timed. */
export interface TelemetryDoor { readonly door: string; readonly n: number; readonly bad: number; readonly half: number | null; readonly slow: number | null }
export interface TelemetryRequests { readonly page: 'requests'; readonly frame: TelemetryFrame; readonly n: readonly (number | null)[]; readonly bad: readonly (number | null)[];
  readonly total: TelemetryDoor; readonly doors: readonly TelemetryDoor[]; readonly releases: readonly { readonly at: At; readonly tag: string }[] }
/** `many` and `held` (rows) come from the census of the night. Null: nobody knows, because the class has no copy or no night has passed. */
export interface TelemetryClass { readonly name: string; readonly many: number | null; readonly held: number | null; readonly calls: number; readonly read: number; readonly wrote: number }
export interface TelemetryObjects { readonly page: 'objects'; readonly frame: TelemetryFrame; readonly night: string | null; readonly classes: readonly TelemetryClass[] }
export interface TelemetryPile { readonly name: string; readonly n: number; readonly bytes: number }
/** Each night has the two buckets. `night` is the last one, as « 2026-12-27 ». */
export interface TelemetryFiles { readonly page: 'files'; readonly night: string | null; readonly buckets: readonly TelemetryPile[]; readonly purposes: readonly TelemetryPile[];
  readonly types: readonly TelemetryPile[]; readonly copies: readonly TelemetryPile[];
  readonly nights: readonly { readonly day: string; readonly files: number; readonly copies: number; readonly filesBytes: number; readonly copiesBytes: number }[] }
export type Telemetry = TelemetryRequests | TelemetryObjects | TelemetryFiles;
/** One line of the census, from the board to the listener. `held`: rows for an object, bytes for a file. */
export interface TelemetryNight { readonly list: 'objects' | 'files' | 'copies'; readonly place: string; readonly kind: string; readonly n: number; readonly held: number }
