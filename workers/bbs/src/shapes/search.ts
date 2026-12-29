// follows: simple
import type { At, Num, Target } from './base';

export interface Ask { readonly q: string; readonly where: 'all' | 'mail' | 'conferences' | 'files' | 'here'; readonly conference?: string }
/** The page displays `place` as « Bulletin Boards › Harbour Watch » for « Conferences › Harbour Watch ». The `piece` shows text around the match.
 * The page uses the author number in `from` to hide results from blocked members. */
export interface Hit { readonly target: Target; readonly who: string; readonly from?: Num | null; readonly subject: string; readonly place: string; readonly at: At;
  readonly piece: string }
/** The newest first. `late`: a place did not answer in time, so something may be missing. */
export interface Found { readonly q: string; readonly hits: readonly Hit[]; readonly more: boolean; readonly late?: true }
