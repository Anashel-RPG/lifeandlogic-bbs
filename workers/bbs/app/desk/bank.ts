// follows: simple
// The drawings of the board, fifteen on a page, found by a word. The window that shows them says what the chosen one is for.
import { button, oneStop } from '../kit/controls';
import { h, on } from '../kit/dom';
import { glyph } from '../kit/icons';
import { pageOf, roleOf, sheetOf } from './rules';
import { SAY } from './words';

export interface Bank {
  readonly node: HTMLElement; readonly pages: HTMLElement;
  readonly icon: () => string; readonly label: () => string;
  /** Another drawing is chosen. */
  changed: () => void;
  find(word: string): void;
  /** Opens the page of this drawing, with no word looked for. */
  reveal(key: string): void;
}
/** `took`: a double press takes the drawing at once. */
export function iconBank(signal: AbortSignal, took: () => void): Bank {
  let term = '', drawing = '', page = 0, drawn = new AbortController();
  const node = h('div', { class: 'icon-bank', role: 'group', 'aria-label': SAY.drawings }), count = h('b', { 'aria-live': 'polite' });
  const back = button('back-icons', SAY.previous, { press: () => turn(-1) }), next = button('more-icons', SAY.next, { press: () => turn(1) });
  function mark(): void {
    for (const b of node.querySelectorAll<HTMLElement>('[data-icon]')) b.setAttribute('aria-pressed', String(b.dataset['icon'] === drawing));
    bank.changed();
  }
  function draw(): void {
    const sheet = sheetOf(term, page);
    page = sheet.page;
    drawn.abort();
    drawn = new AbortController();
    const buttons = sheet.rows.map((r) => h('button', { type: 'button', class: 'bare', data: { icon: r.key } }, glyph(r.key), h('span', {}, r.label)));
    node.replaceChildren(...(buttons.length ? buttons : [h('p', {}, SAY.nothing)]));
    oneStop(node, buttons, drawn.signal);
    const own = buttons.find((b) => b.dataset['icon'] === drawing);
    if (own) for (const b of buttons) b.tabIndex = b === own ? 0 : -1;
    count.textContent = SAY.pages(sheet.count, sheet.page + 1, sheet.last + 1);
    // A button that goes off would lose the focus: the other one takes it.
    const here = document.activeElement;
    back.disabled = sheet.page === 0; next.disabled = sheet.page === sheet.last;
    if (here === back && back.disabled) next.focus(); else if (here === next && next.disabled) back.focus();
    mark();
  }
  const turn = (by: number): void => { page += by; draw(); };
  on(node, 'click', (e) => { const key = (e.target as Element).closest<HTMLElement>('[data-icon]')?.dataset['icon']; if (key) { drawing = key; mark(); } }, signal);
  on(node, 'dblclick', (e) => { if ((e.target as Element).closest('[data-icon]')) took(); }, signal);
  signal.addEventListener('abort', () => drawn.abort(), { once: true });
  const bank: Bank = {
    node, pages: h('div', { class: 'bar browse' }, count, back, next), icon: () => drawing, label: () => roleOf(drawing).label, changed: () => {},
    find(word) { term = word; page = 0; draw(); }, reveal(key) { term = ''; drawing = key; page = pageOf(key); draw(); },
  };
  return bank;
}
