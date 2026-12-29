// follows: need, rule
// What the filter keeps in the list: the messages that are here and answer to the letters, or every message of one person or of one discussion.
import { begins, folded, titleKey } from '../../src/conf/letters';
import type { PostRow } from '../../src/shapes/conf';
import type { Sort } from '../kit/lists';
import { NEWEST, type Feed } from './feed';

/** `feed`: what was chosen, asked of the board. Without it, the letters alone. */
export interface Kept { readonly name: string; readonly count: number; readonly feed: Feed | null; sort: Sort }
export const lettersOf = (name: string): Kept => ({ name, count: 0, feed: null, sort: NEWEST });

/** How many messages the filter found. The board said it with the proposal, and once every row is here, the rows say it. */
export function countOf({ feed, count }: Kept, rows: readonly PostRow[]): number {
  const here = rows.filter((row) => row.state === 'live').length;
  return feed?.more ? Math.max(count, here) : here;
}

const KEY: Readonly<Record<string, (row: PostRow) => string | number>> = { who: (row) => folded(row.from.name), size: (row) => row.size, subject: (row) => titleKey(row.subject), at: (row) => row.at };
/** The live messages with a word of their name or of their title that begins with these letters, each one once. */
export function matches(rows: readonly PostRow[], text: string, { by, down }: Sort): readonly PostRow[] {
  const letters = folded(text), key = KEY[by] ?? KEY['at']!, way = down ? -1 : 1;
  const found = new Map(rows.filter((row) => row.state === 'live' && (begins(folded(row.from.name), letters) || begins(titleKey(row.subject), letters))).map((row) => [row.n, row]));
  return [...found.values()].sort((a, b) => { const [x, y] = [key(a), key(b)]; return way * (x < y ? -1 : x > y ? 1 : a.n - b.n); });
}
