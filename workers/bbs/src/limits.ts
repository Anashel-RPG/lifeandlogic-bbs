// follows: setting, ceiling
// How often something may be done. The figures are in the settings, `LIMITS` of wrangler.jsonc, and these are their names.
import type { DoorLimits } from '#hub-core/door/count';

/** `burst` at once, then one more each `seconds`. What comes too fast waits and leaves by itself: nobody is refused. */
export interface Bucket { readonly burst: number; readonly seconds: number }
export interface Limits {
  /** The counted ways in, by the name in the table of doors. */
  readonly doors: Readonly<Record<string, DoorLimits>>;
  /** Letters that the board may send in a day. */
  readonly letters: number;
  /** Posts and private messages, during the first day of a member, then after it. */
  readonly posts: { readonly first: Bucket; readonly after: Bucket };
  /** New people that a member of less than a week may write to in a day. The rest waits. */
  readonly correspondents: number;
  readonly talk: Bucket;
  /** Bytes: one file, one member. */
  readonly file: number;
  readonly space: number;
  /** Reports by so many members of more than a week fold an item until an operator decides. */
  readonly fold: number;
}
