// follows: quiet, binding
// The operator is called when a count is reached. One line for each kind of trouble, with what to do.
import { ask } from '#hub-core/door/private';
import { failed } from '#hub-core/log';
import type { Sentence } from '#hub-core/log/alerts';
import { patient, watchAt } from '../ask';

const CALLS = {
  PLACE_SLOWED: {
    says: 'One place has asked for sign-in links up to its limit. Its next requests wait, and everybody else signs in as usual.',
    repair: 'Nothing, unless it lasts. Look at the reports and at the new accounts of today.',
  },
  LETTERS_USED_UP: {
    says: 'The letters of today are used up. The members who are signed in go on, and new links wait.',
    repair: 'Raise « letters » in the settings, up to 100,000 a day, when the mail service allows it. Or wait for tomorrow. An operator still receives links.',
  },
} as const satisfies Readonly<Record<string, Sentence>>;

/** One try. It never throws: the person who signs in does not wait for the operator. */
export async function callOperator(env: Cloudflare.Env, code: keyof typeof CALLS, subject: string, count: number): Promise<void> {
  try {
    await ask(async () => watchAt(env).report('watch', { ...CALLS[code], code, subject, count, at: Date.now(), act: crypto.randomUUID() }), patient(5), 'watch');
  } catch (e) { failed('NEIGHBOUR_SILENT', e, { kind: code }); }
}
