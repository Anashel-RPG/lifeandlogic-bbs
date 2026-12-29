// follows: shape, owner, release
// The tables that came after the first release. An object compares the steps that it has run with its whole list, in order: a new step stands at the very end, here, whatever layer needs it.
// A released step never changes, and nothing goes between two of them.
import type { Step } from '#hub-core/steps';
import { ASIDE, ASKS, FOLDERS, GIVER, HEADS, NOTICES } from './conf/late';
import { DESK_ICONS, NOTICES_READ } from './desk/late';
import { HEARD, LENT } from './files/late';
import { MAIL_LOOKS } from './mail/late';

/** For a member. In the order of their arrival. */
export const PERSON_LATER: readonly Step[] = [LENT, HEARD, MAIL_LOOKS, DESK_ICONS, NOTICES_READ];
/** For a conference. In the order of their arrival. */
export const CONFERENCE_LATER: readonly Step[] = [GIVER, ASIDE, HEADS, FOLDERS, ASKS, NOTICES];
