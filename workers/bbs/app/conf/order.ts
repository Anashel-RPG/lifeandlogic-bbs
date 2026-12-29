// follows: rule, need
// What decides, with no page and no network: the way through a discussion, and who may do what to a message.
import type { Can, Role, SortBy } from '../../src/shapes/base';
import type { ConferenceChange, ConferenceView, Post, PostRow, RightRow } from '../../src/shapes/conf';
import { spread } from '../kit/turns';
import { LIST, POST } from './words';

// ── Who may do what to a message ──
export interface Who { readonly id: string | null; readonly can: Can }
type Seen = Pick<PostRow, 'from' | 'state' | 'size'>;
const mine = (row: Seen, who: Who): boolean => who.id !== null && row.from.id === who.id;
/** The board gives the size of a text to those who may read it. Of a message that was removed or folded, the others see the place alone. */
const whole = (row: Seen): boolean => row.size > 0;
/** What waits and what was refused open only for their author and for those who approve. */
export function opens(row: Seen, who: Who): boolean {
  if (row.state === 'live') return who.can.read;
  if (row.state === 'removed' || row.state === 'folded') return who.can.read && whole(row);
  return mine(row, who) || who.can.approve;
}
/** Why a message stays closed, in words. Null: it opens. A controller gives the right to read. Nobody who has it is sent there for a message that was closed after a report. */
export function whyClosed(row: Seen, who: Who): string | null {
  if (opens(row, who)) return null;
  if (row.state === 'pending') return LIST.waits;
  if (row.state === 'folded' && who.can.read) return POST.reported;
  return row.state === 'live' || row.state === 'folded' ? LIST.closed : LIST.gone;
}
export const approves = (row: Seen, who: Who): boolean => row.state === 'pending' && who.can.approve;
export const removes = (row: Seen, who: Who): boolean => (row.state === 'live' || row.state === 'folded' || row.state === 'pending') && (who.can.remove || mine(row, who));
export const restores = (row: Seen, who: Who): boolean => row.state === 'removed' && whole(row) && (who.can.remove || (who.can.post && mine(row, who)));
/** The one who removed it puts it back. A moderator always wrote a reason, and an author never does. */
export const undoes = (post: Seen & Pick<Post, 'why'>, who: Who): boolean => restores(post, who) && mine(post, who) !== Boolean(post.why);
/** Three ways to answer. The author who left has no mail box, and an answer to the conference needs the right to post. */
export function answers(row: Seen, who: Who, to: 'sender' | 'conference' | 'all' | 'forward'): boolean {
  if (who.id === null || !opens(row, who) || (row.state !== 'live' && row.state !== 'folded')) return false;
  return to === 'forward' || (to === 'sender' ? row.from.id !== null : who.can.post);
}

/** The next message of the same discussion that opens for this person, or the one before, in the order in which they were written. Null: there is none. */
export function stepIn(rows: readonly PostRow[], n: number, way: 1 | -1, who: Who): number | null {
  const thread = rows.find((row) => row.n === n)?.thread, all = rows.filter((row) => row.thread === thread && (row.n - n) * way > 0 && opens(row, who)).map((row) => row.n);
  return thread === undefined || !all.length ? null : way > 0 ? Math.min(...all) : Math.max(...all);
}

// ── Roles ──
/** What a role opens, as the contract says it. The server decides: the page only shows it. */
export function canOf(role: Role): Can {
  const rank = ['none', 'browser', 'reader', 'contributor', 'approver', 'moderator', 'controller'].indexOf(role);
  return { list: rank >= 1, read: rank >= 2, download: rank >= 2, post: rank >= 3, approve: rank >= 4, remove: rank >= 5, rights: rank >= 6 };
}
/** Somebody always runs a conference, so its last controller cannot leave it. */
export const runsAlone = (people: readonly RightRow[], id: string | null): boolean => {
  const run = people.filter((r) => r.role === 'controller');
  return run.length === 1 && id !== null && run[0]!.who.id === id;
};
export const whoIn = (id: string | null, view: Pick<ConferenceView, 'can'>): Who => ({ id, can: view.can });

// ── Pages ──
/** How long a window waits before it asks again, in milliseconds. Every reader hears the same word in the same instant, so the moment grows with their number.
 *  What this person just did shows at once. `acted`: when they did it. `chance` is from 0 to 1. `here`: about how many hear it. A small conference does not say it. */
export const pause = (acted: number, now: number, chance: number, here = 0): number => (now - acted < 1_000 ? 0 : spread(here, chance));
/** Somebody took « Private » away, and the conference is still private: the one around it is. */
export const staysClosed = (asked: ConferenceChange, now: Pick<ConferenceView, 'hidden'>): boolean => asked.hidden === false && now.hidden;
export const isSort = (key: string): key is SortBy => key === 'who' || key === 'size' || key === 'subject' || key === 'at';
