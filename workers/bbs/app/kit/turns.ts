// follows: rule
// The row of messages that wait to leave: in what order, and what an answer does to the first one. No page, no network and no clock here.
import type { Draft } from '../../src/shapes/mail';

/** One message that waits. `at` is when the person pressed Send. The server gives the time at which it really leaves. */
export interface Waiting {
  readonly id: string;
  readonly title: string;
  readonly to: string;
  readonly at: number;
  readonly state: 'waiting' | 'leaving' | 'returned';
  /** Why it came back: a key of the door, or its word. */
  readonly why: string;
  /** How many times the service failed on it. */
  readonly failed: number;
  readonly draft: Draft;
  /** The board already holds this very text, under `draft.rev`. */
  readonly saved: boolean;
  /** False: this browser refused to keep it, and the message lives as long as the page. */
  readonly kept?: boolean;
}
/** « gone »: it left. « again »: it keeps its place, and everything behind it waits. « returned »: the person decides, and the next one goes. */
export type After = 'gone' | 'again' | 'returned';
export interface Answered { readonly kind: 'offline' | 'slow' | 'refused' | 'fault'; readonly code: string }
/** A service that fails six times on one message must not hold the others for ever. */
export const TRIES = 6;

export const waitingFor = (draft: Draft, at: number, saved = false): Waiting =>
  ({ id: draft.id, title: draft.subject, to: [...draft.to, ...draft.cc, ...draft.bcc].map((a) => a.name).join(', '), at, state: 'waiting', why: '', failed: 0, draft, saved });

/** Sending the same draft again updates its text in place. It keeps the original send time unless the message comes back to the writer. */
export function added(row: readonly Waiting[], one: Waiting): readonly Waiting[] {
  const was = row.find((w) => w.id === one.id);
  return was ? row.map((w) => (w === was ? (was.state === 'returned' ? one : { ...one, at: was.at }) : w)) : [...row, one];
}
export const first = (row: readonly Waiting[]): Waiting | null => row.find((w) => w.state !== 'returned') ?? null;
export const stillWaiting = (row: readonly Waiting[]): number => row.filter((w) => w.state !== 'returned').length;
/** What the shelf of this device answered for one message. */
export const shelved = (row: readonly Waiting[], id: string, kept: boolean): readonly Waiting[] => row.map((w) => (w.id === id ? { ...w, kept } : w));
/** The messages that only this page has: they are lost when it closes. */
export const onlyHere = (row: readonly Waiting[]): number => row.filter((w) => w.kept === false).length;

/** What would be deleted with the session: the messages that have not left this device, and the drafts that the board does not have. */
export interface Owed { readonly messages: number; readonly drafts: number }
/** The row of the page and the shelf of the device can both name the same message. */
export const owedOf = (rows: readonly { readonly id: string }[], drafts: number): Owed => ({ messages: new Set(rows.map((w) => w.id)).size, drafts });
/** Whether there is something to ask about: more than what the person already said yes to. */
export const isMore = (now: Owed, told: Owed = { messages: 0, drafts: 0 }): boolean => now.messages > told.messages || now.drafts > told.drafts;
/** Only service faults count toward the six failures that return a message to its writer, so time offline cannot exhaust the retries. */
export function after(one: Waiting, trouble: Answered | null): After {
  if (!trouble) return 'gone';
  if (trouble.kind === 'offline' || trouble.kind === 'slow') return 'again';
  if (trouble.kind === 'fault') return one.failed + 1 >= TRIES ? 'returned' : 'again';
  // « Wait » and « sign in » are about the moment, not about the message.
  return trouble.code === 'WAIT' || trouble.code === 'SIGN_IN' ? 'again' : 'returned';
}
/** A random delay spreads requests after a broadcast. With `chance` between 0 and 1, the window targets 5,000 requests a second and ranges from half a second to 20 seconds.
 * If the board omits its size, the window lasts three seconds. */
export const spread = (here: number | undefined, chance: number): number => chance * (here === undefined ? 3_000 : Math.min(20_000, Math.max(500, here / 5)));
/** How long a line that fell waits before its first new try, after the few seconds of the library. A release cuts every line at once, and a lobby takes 1,000 openings a second:
 *  100,000 lines come back over 30 seconds, so about 200 a second for each of 16 lobbies. A small board waits nothing that is felt. A page that never heard the size takes up to 10. */
export const comeback = (here: number | undefined, chance: number): number => chance * (here === undefined ? 10_000 : Math.min(30_000, here * 0.3));
export function settled(row: readonly Waiting[], id: string, how: After, why = '', fault = false): readonly Waiting[] {
  if (how === 'gone') return row.filter((w) => w.id !== id);
  return row.map((w) => (w.id === id ? { ...w, state: how === 'again' ? 'waiting' as const : 'returned' as const, why: how === 'again' ? '' : why, failed: w.failed + (fault ? 1 : 0) } : w));
}
