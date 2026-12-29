// follows: simple
// The refusals of a decision, and the names of the reasons, as the letters write them. A test compares the two, because the letters are too heavy for the page.
import type { Reason } from '../../src/shapes/ops';

export const REASON: Readonly<Record<Reason, string>> = {
  spam: 'Spam or advertising', harass: 'Harassment or threat', hate: 'Hate', illegal: 'Illegal content', copyright: 'Copyright',
  child: 'Sexual or violent picture of a child', underage: 'Person under 16', other: 'Another reason',
};

/** Why the board refuses a decision about an item or a member. */
export const REFUSED = {
  old: 'The text of this item has left the board. It cannot come back. You can still close the report.',
  barred: 'This member is barred. A suspension would open their address again. To do so, end the bar first, in Members.',
  kept: 'This member is an operator. Take the address out of the operators of the board first.',
} as const;
