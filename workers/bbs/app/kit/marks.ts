// follows: rule
// How far a person has read. The count is a subtraction, and nobody writes to each member at each post. No page, no network and no clock here.
import type { Mark, MarkChange } from '../../src/shapes/desk';

export const NONE = (conference: string): Mark => ({ conference, upto: 0, read: [], unread: [] });
const sorted = (list: Iterable<number>): number[] => [...new Set(list)].sort((a, b) => a - b);
/** Below or at the read mark, only unread posts are exceptions. Above it, only read posts are exceptions. */
export const isRead = (mark: Mark, n: number): boolean => (n <= mark.upto ? !mark.unread.includes(n) : mark.read.includes(n));

/** The last number, minus what the mark says is read. */
export function unreadIn(mark: Mark, last: number): number {
  const read = new Set(mark.read.filter((n) => n > mark.upto && n <= last)), back = new Set(mark.unread.filter((n) => n <= Math.min(mark.upto, last)));
  return Math.max(0, last - mark.upto) - read.size + back.size;
}

/** The first unread number after `after`, then from the beginning. */
export function nextUnreadIn(mark: Mark, last: number, after = 0): number | null {
  const from = (low: number): number | null => {
    const back = mark.unread.filter((n) => n > low && n <= Math.min(mark.upto, last)), read = new Set(mark.read);
    if (back.length) return Math.min(...back);
    for (let n = Math.max(low, mark.upto) + 1; n <= last; n++) if (!read.has(n)) return n;
    return null;
  };
  return from(after) ?? (after > 0 ? from(0) : null);
}

/** `all` first, then the posts read, then those marked unread. */
export function applied(mark: Mark, { all, read = [], unread = [] }: MarkChange): Mark {
  let upto = Math.max(mark.upto, all ?? 0);
  const ahead = new Set(mark.read.filter((n) => n > upto)), back = new Set(mark.unread.filter((n) => n > (all ?? 0)));
  for (const n of read) if (n <= upto) back.delete(n); else ahead.add(n);
  for (const n of unread) if (n <= upto) back.add(n); else ahead.delete(n);
  while (ahead.delete(upto + 1)) upto++;
  return { conference: mark.conference, upto, read: sorted(ahead), unread: sorted(back) };
}

/** Two changes of one conference in one, the later one winning. 
 *  Each number that was read stays named, even when « all » covers it or when it is marked unread after: the board writes the first reading of a post from it. */
export function joined(first: MarkChange | undefined, then: MarkChange): MarkChange {
  if (!first) return then;
  const all = Math.max(first.all ?? 0, then.all ?? 0);
  const read = new Set(first.read), unread = new Set(first.unread?.filter((n) => n > (then.all ?? 0)));
  for (const n of then.read ?? []) { read.add(n); unread.delete(n); }
  for (const n of then.unread ?? []) unread.add(n);
  return { conference: then.conference, ...(all ? { all } : {}), ...(read.size ? { read: sorted(read) } : {}), ...(unread.size ? { unread: sorted(unread) } : {}) };
}
