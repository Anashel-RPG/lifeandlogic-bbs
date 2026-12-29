// follows: owner, need
import type { Step } from '#hub-core/steps';
import { ConferenceDates } from '../dates/conference';
import { CONFERENCE_LATER } from '../later';

/** Conference appends later steps after all layers to preserve the order of released steps. */
export class Conference extends ConferenceDates {
  static override readonly STEPS: readonly Step[] = [...ConferenceDates.STEPS, ...CONFERENCE_LATER];
}
