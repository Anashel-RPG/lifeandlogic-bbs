// follows: simple
import type { At, PersonRef } from './base';

export type Answer = 'waiting' | 'yes' | 'no' | 'maybe';
/** A meeting. `starts` and `ends` are moments; `zone` is the one of the person who made it. A whole day has `day` and no hour:
 *  the page places it by `day`, the same for every reader, and `starts` to `ends` only counts its days, from midnight to midnight in universal time.
 *  `id` is the page's own for its author, and `<id>.<number of the author>` for a guest, `<id>.<conference>` in a shared calendar. A guest sees their own answer alone. */
export interface DateRow { readonly id: string; readonly title: string; readonly place: string; readonly note: string; readonly starts: At; readonly ends: At;
  readonly day: string | null; readonly zone: string; readonly colour: number; readonly by: PersonRef; readonly mine: boolean; readonly answer: Answer;
  readonly guests: readonly { readonly who: PersonRef; readonly answer: Answer }[]; readonly conference: string | null }
/** `invite` is the whole list of the guests, by their numbers: a guest who is no longer in it hears that the date is cancelled for them. A shared date has none.
 *  `colour` is 0 to 7. A date lasts 100 days at most. */
export interface NewDate { readonly id: string; readonly title: string; readonly place: string; readonly note: string; readonly starts: At; readonly ends: At;
  readonly day: string | null; readonly zone: string; readonly colour: number; readonly invite: readonly string[]; readonly conference?: string | null }
