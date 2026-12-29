// follows: simple, quiet
// A window that the board did not answer yet says why, with « Try Again » under the sentence.
import { troubleOf, wordsFor } from '../kit/api';
import { button } from '../kit/controls';
import { h } from '../kit/dom';
import type { Win } from '../kit/types';
import { PROFILE } from './words';

/** The focus stays in the window. A fault of our own code is thrown, for the fault reporter. */
export function noAnswer(win: Win, error: unknown, press: () => void, own?: Readonly<Partial<Record<string, string>>>): void {
  if (!troubleOf(error)) throw error;
  const again = button('retry', PROFILE.again, { press }), held = win.body.contains(document.activeElement);
  win.status('');
  win.body.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(error, own)), again));
  if (held) again.focus({ preventScroll: true });
}
