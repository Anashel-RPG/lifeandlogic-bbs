// follows: rule, ceiling
// How far a member has read one conference: everything up to `upto`, but for `unread`, and after it nothing, but for `read`. No store and no clock here.
import type { Mark, MarkChange } from '../shapes/desk';

/** How many single posts one mark names. Over it, the oldest flags of all give way: a post that was left unread long ago counts as read. */
export const SINGLES = 5_000;
export const NOTHING = (conference: string): Mark => ({ conference, upto: 0, read: [], unread: [] });
const sorted = (list: Iterable<number>): number[] => [...list].sort((a, b) => a - b);

/** `all` first, then the single posts, then the fold. */
export function applied(mark: Mark, { all = 0, read = [], unread = [] }: Omit<MarkChange, 'conference'>, most = SINGLES): Mark {
  let upto = Math.max(mark.upto, all);
  const ahead = new Set(mark.read.filter((n) => n > upto)), back = new Set(mark.unread.filter((n) => n > all));
  for (const n of read) if (n <= upto) back.delete(n); else ahead.add(n);
  for (const n of unread) if (n <= upto) back.add(n); else ahead.delete(n);
  while (ahead.delete(upto + 1)) upto++;
  return folded({ conference: mark.conference, upto, read: sorted(ahead), unread: sorted(back) }, most);
}

/** The same posts read, written with fewer numbers: `upto` goes up to a post that was read, and what was skipped on the way becomes `unread`. */
export function folded(mark: Mark, most = SINGLES): Mark {
  const { upto, read, unread } = mark, count = read.length;
  if (count + unread.length <= most) return mark;
  let to = 0, best = count;
  read.forEach((n, i) => { const cost = n - upto - (i + 1) + (count - i - 1); if (cost < best) { best = cost; to = i + 1; } });
  // Still too many: the newest half of what was read ahead stays as it is, and the newest flags have the rest of the room.
  const tight = best + unread.length > most;
  if (tight) to = Math.max(to, count - Math.floor(most / 2));
  const top = to ? read[to - 1]! : upto, ahead = read.slice(to), room = tight ? most - ahead.length : Infinity, seen = new Set(read.slice(0, to)), back: number[] = [];
  for (let n = top; n > upto && back.length < room; n--) if (!seen.has(n)) back.push(n);
  for (let i = unread.length - 1; i >= 0 && back.length < room; i--) back.push(unread[i]!);
  return { conference: mark.conference, upto: top, read: ahead, unread: back.reverse() };
}
