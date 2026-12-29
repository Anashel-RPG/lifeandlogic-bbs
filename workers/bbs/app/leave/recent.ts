// follows: door, quiet
// The copy and the end of an account ask for a sign-in of today. The board decides: here the page says it before the person has typed anything.
import { button } from '../kit/controls';
import { h, say } from '../kit/dom';
import { open } from '../kit/port';
import { me } from '../kit/store';
import type { Win } from '../kit/types';
import { HOURS, RECENT } from './words';

export const recent = (): boolean => { const who = me(); return who !== null && Date.now() - who.signedIn < HOURS * 3_600_000; };
/** The sentence and the way to a new link, which comes back to this window. */
export function renew(win: Win, kind: string): void {
  win.body.querySelector('.banner')?.remove();
  const again = button('login', RECENT.act, { press: () => { void open('login', { next: `/#open=${kind}` }); } });
  win.body.prepend(h('div', { class: 'banner', role: 'alert' }, h('p', {}, RECENT.text), again));
  say(RECENT.text);
  again.focus();
}
