// follows: simple
// « Choose an Icon », for a BBS or for one of its folders. It gives the name of the drawing to the window that asked, or nothing.
import { bar, button, field, form } from '../kit/controls';
import { h, on } from '../kit/dom';
import { open } from '../kit/port';
import type { Drawn, Screen, Win } from '../kit/types';
import { iconBank } from '../desk/bank';
import { PICK } from './words';

let give: ((icon: string | null) => void) | null = null;
export function pickIcon(now: string, from: Element | null): Promise<string | null> {
  give?.(null);
  return new Promise((ok) => { give = ok; void open('pick-icon', { icon: now }, { from }); });
}
function fill(win: Win): Drawn {
  const mine = give, done = (icon: string | null): void => { mine?.(icon); if (give === mine) give = null; void win.close(); };
  const find = field('q', PICK.find, '', { type: 'search' }), term = find.querySelector('input')!, bank = iconBank(win.signal, () => done(bank.icon())), chosen = h('b');
  bank.changed = () => { chosen.textContent = bank.label(); };
  on(term, 'input', () => bank.find(term.value), win.signal);
  win.signal.addEventListener('abort', () => { mine?.(null); }, { once: true });
  win.body.append(form(h('div', { class: 'icon-tools' }, find), bank.node, bank.pages, bar(chosen, h('span', { class: 'grow' }), button('close', PICK.cancel),
    button('assign-icon', PICK.use, { main: true, press: () => done(bank.icon()) }))));
  bank.reveal(win.given['icon'] ?? '');
  return { focus: () => term.focus({ preventScroll: true }) };
}
export const pick: Screen = { kind: 'pick-icon', box: [160, 92, 620, 500], title: PICK.title, passing: true, fill };
