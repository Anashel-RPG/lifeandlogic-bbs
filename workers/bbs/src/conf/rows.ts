// follows: simple, owner, need
// The rows of the posts, and how each one reads for whoever asks.
import type { Step } from '#hub-core/steps';
import type { Decided, Stored } from '../inside';
import { REMOVED, type Can, type FileRef, type Num, type PersonRef, type SortBy } from '../shapes/base';
import type { Post, PostRow, PostState } from '../shapes/conf';
import type { Act } from '../shapes/mail';
import { showsOf, type Shows } from './rules';

const GONE = 500;
/**
 * `who`: the author, '' for the board itself, null once the account is gone. `draft`: the id that the sender gave, the same one once.
 * `fold` and `key`: what the lists are sorted by.
 * `shown`: a plain reader finds it in the list. `kept`: its text is here. `was`: what it goes back to (`Was`). `hand`: who removed it. `ends`: when its text leaves.
 */
export interface Row extends Record<string, SqlStorageValue> {
  n: number; draft: string | null; who: string | null; name: string; fold: string; subject: string; key: string; at: number; size: number; files: string; held: number;
  state: PostState; shown: number; kept: number;
  was: Was | null; thread: number; parent: number | null; depth: number; about: string; why: string; hand: Hand | null; ends: number | null; body: string; folder: string | null;
}
/** `both`: its author removed it, and then the operator did. The operator decides, and what they open is still the author's to put back. */
export type Hand = 'author' | 'moderator' | 'operator' | 'both' | 'seal' | 'hold';
/** Where a held post goes back to, whole. It stands in `was`, as text. */
type Held = Pick<Row, 'state' | 'was' | 'hand' | 'why' | 'ends'>;
export const holdOf = ({ state, was, hand, why, ends }: Row): Was => JSON.stringify({ state, was, hand, why, ends } satisfies Held) as Was;
export const heldIn = (row: Row): Held => JSON.parse(row.was!) as Held;
/** Among the newest numbers, those that no reader can open and that none will. A folded one can open again, and it is new then for who has not read it. */
export function goneIn(sql: SqlStorage, top: number): readonly number[] {
  const first = Math.max(1, top - GONE + 1);
  const here = new Set(sql.exec<{ n: number }>("SELECT n FROM posts WHERE n >= ? AND state IN ('live', 'pending', 'folded')", first).toArray().map((r) => r.n));
  return Array.from({ length: top - first + 1 }, (_, i) => first + i).filter((n) => !here.has(n));
}
/** What is written of an act, for the author and for the log. */
export interface By { readonly who: PersonRef; readonly why: string; readonly act: Act }
export type Told = Omit<Decided, 'draft' | 'heads' | 'conference' | 'name' | 'n'>;
/** Where a post was before it was folded or removed. One that was folded and is then removed says both: that it goes back folded, and what is under the fold. */
export type Was = PostState | 'folded-pending';
export const foldedIn = (was: Was | null): boolean => was === 'folded' || was === 'folded-pending';
/** What is under a fold or a removal. */
export const underOf = (was: Was | null): 'live' | 'pending' | 'refused' =>
  was === 'pending' || was === 'folded-pending' ? 'pending' : was === 'refused' || was === 'removed' ? 'refused' : 'live';
export const withFold = (under: Was | null): Was => underOf(under) === 'pending' ? 'folded-pending' : 'folded';
/** What the row keeps when its state changes. */
export function wasOf({ state, was }: Pick<Row, 'state' | 'was'>, next: PostState): Was | null {
  if (next === 'folded') return state === 'removed' ? underOf(was) : state;
  if (next !== 'removed' && next !== 'refused') return null;
  return state === 'folded' ? withFold(was) : state === 'removed' ? was : state;
}
export interface ActRow extends Record<string, SqlStorageValue> { n: number; act: Act; who: string | null; name: string; at: number; note: string }

export const POSTS: readonly Step[] = [
  { name: 'posts', sql: `CREATE TABLE posts (n INTEGER PRIMARY KEY, draft TEXT, who TEXT, name TEXT NOT NULL, fold TEXT NOT NULL, subject TEXT NOT NULL, key TEXT NOT NULL,
      at INTEGER NOT NULL, size INTEGER NOT NULL,
      files TEXT NOT NULL, held INTEGER NOT NULL, state TEXT NOT NULL, shown INTEGER NOT NULL, kept INTEGER NOT NULL, was TEXT,
      thread INTEGER NOT NULL, parent INTEGER, depth INTEGER NOT NULL,
      about TEXT NOT NULL, why TEXT NOT NULL, hand TEXT, ends INTEGER, body TEXT NOT NULL);
    CREATE UNIQUE INDEX posts_draft ON posts (who, draft); CREATE INDEX posts_who ON posts (who, n);
    CREATE INDEX posts_fold ON posts (fold, n); CREATE INDEX posts_size ON posts (size, n); CREATE INDEX posts_key ON posts (key, n); CREATE INDEX posts_at ON posts (at, n);
    CREATE INDEX posts_thread ON posts (thread, n); CREATE INDEX posts_state ON posts (state, n); CREATE INDEX posts_parent ON posts (parent) WHERE parent IS NOT NULL;
    CREATE INDEX posts_held ON posts (n) WHERE held > 0; CREATE INDEX posts_ends ON posts (ends) WHERE ends IS NOT NULL` },
  // What was done with each post, and by whom.
  { name: 'acts', sql: `CREATE TABLE acts (n INTEGER NOT NULL, act TEXT NOT NULL, who TEXT, name TEXT NOT NULL, at INTEGER NOT NULL, note TEXT NOT NULL);
    CREATE INDEX acts_n ON acts (n, at); CREATE INDEX acts_who ON acts (who)` },
  // Messages that their author took back before they arrived.
  { name: 'taken', sql: 'CREATE TABLE taken (who TEXT NOT NULL, draft TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (who, draft)) WITHOUT ROWID' },
];
/** What a list reads: every column but the texts, so that a page of very long posts stays small. */
export const LISTED = 'n, who, name, fold, subject, key, at, size, held, state, shown, kept, was, thread, parent, depth, hand, folder';
/** The column of each heading. Two rows that are equal follow their numbers. */
export const ORDER: Readonly<Record<SortBy, 'fold' | 'size' | 'key' | 'at'>> = { who: 'fold', size: 'size', subject: 'key', at: 'at' };

/**
 * The rows whose size or title is closed to this reader. A list that is sorted by it holds them apart, in the order of their numbers: their place among the others would tell what is hidden.
 * `states`: the rows to look at. `open`: which of them this reader sees whole, with `?` for their number.
 */
export function veilOf(sort: SortBy, can: Can): { readonly states: string; readonly open: string } | null {
  if (sort !== 'size' && sort !== 'subject') return null;
  const open = ["(who IS ? AND kept = 1 AND hand IS NOT 'hold')", ...(can.approve ? ["state = 'pending'"] : []),
    ...(can.remove ? ["state = 'folded'", "(state = 'removed' AND kept = 1 AND hand IS NOT 'hold')"] : [])];
  return { states: `state IN ('folded', 'removed'${sort === 'size' ? ", 'pending', 'refused'" : ''})`, open: open.join(' OR ') };
}

/** What a page sees of a file. Its place in the bucket stays here. The print of a file that is closed to them would let a short text be found by trying. */
const refOf = ({ key: _, print, ...file }: Stored, path: string, opens: boolean): FileRef => ({ ...file, print: opens ? print : '', path });
export const filesOf = (row: Pick<Row, 'files'>): readonly Stored[] => (row.files ? JSON.parse(row.files) as Stored[] : []);
const PLACE: Readonly<Record<Hand | 'folded', string>> = {
  author: REMOVED, moderator: 'Message removed by a moderator', operator: 'Message removed by the operator', both: 'Message removed by the operator',
  seal: 'Message removed by the operator', hold: 'Message removed by the operator',
  folded: 'Message closed after a report',
};
/** An empty or missing member number never proves authorship, even when the post has no author number. */
export const mineOf = (row: Pick<Row, 'who'>, who: Num | null): boolean => who !== null && who !== '' && row.who === who;
/** A visitor sees what is live, and the place of what was removed. A title that waits for a yes is for members. */
export function seenBy(row: Row, who: Num | null, can: Can): Shows {
  const shows = showsOf(row.state, mineOf(row, who), can, row.kept === 1 && row.hand !== 'hold'); // a held post is closed to its author and to the moderators too
  if (shows === 'place' && !row.shown) return 'nothing';
  return shows === 'title' && who === null && !can.post ? 'nothing' : shows;
}
export function rowOf(row: Row, shows: Shows): PostRow {
  const { n, at, state, thread, parent, depth } = row, whole = shows === 'whole';
  const subject = shows === 'place' ? PLACE[state === 'folded' ? 'folded' : row.hand ?? 'author'] : row.subject;
  // The board itself has a name and no number. So does somebody who left.
  const from = { id: row.who || null, name: row.name }, folder = row.folder ? { folder: row.folder } : {};
  return { n, from, subject, at, size: whole ? row.size : 0, files: whole ? row.held : 0, state, thread, parent, depth, ...folder };
}
/**
 * The reason of a decision goes with a post that is away, which its author and those who decide read alone. Once it is back, the reason is in their letter and in the History.
 * `opens`: whether the files are open too.
 */
export function postOf(conference: string, row: Row, shows: Shows, opens: boolean): Post {
  const whole = shows === 'whole';
  return {
    ...rowOf(row, shows), body: whole ? row.body : '', attached: whole ? filesOf(row).map((f) => refOf(f, `/files/c/${conference}/${row.n}/${f.id}`, opens)) : [],
    ...(whole && row.state !== 'live' && row.why && { why: row.why }), ...(row.parent !== null && { answers: { kind: 'post' as const, conference, n: row.parent } }),
  };
}
