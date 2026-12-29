// follows: owner, need
// What came after the first release of this layer. It imports nothing of the layers: `later.ts` puts it at the end of the whole list.
import type { Step } from '#hub-core/steps';

/** The names of one letter, which leave with each version of a draft, and the letters that have not left yet, which each opening of the Desktop counts. */
export const MAIL_LOOKS: Step = {
  name: 'mail-looks',
  sql: `CREATE INDEX named_letter ON named (letter); CREATE INDEX copies_wait ON copies (letter) WHERE state IN ('files', 'later')`,
};
