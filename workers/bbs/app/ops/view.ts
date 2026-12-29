// follows: simple, quiet
// What the windows of this area share: the wait, the fault with its second try, an empty list, a state in words.
import { EMPTY } from '../desk/opening';
import { wordsFor } from '../kit/api';
import { button, wrong } from '../kit/controls';
import { h, on } from '../kit/dom';
import { glyph } from '../kit/icons';
import { me } from '../kit/store';
import type { Win } from '../kit/types';
import { VIEW } from './words';

export const myNumber = (): string => me()?.id ?? '';
export const isStaff = (): boolean => { const who = me(); return who?.standing === 'member' && who.operator; };
export const badge = (state: string, words: string): HTMLElement => h('span', { class: 'badge', data: { state } }, words);
export const pairs = (...rows: readonly (readonly [string, Parameters<typeof h>[2]] | null)[]): HTMLElement =>
  h('dl', { class: 'pairs' }, rows.map((row) => (row ? [h('dt', {}, row[0]), h('dd', {}, row[1])] : null)));
export const busy = (words: string = VIEW.busy): HTMLElement => h('div', { class: 'busy', role: 'status' }, h('i', {}, h('b')), h('span', {}, words));
export function empty(name: 'reports' | 'cases' | 'pending' | 'log' | 'members', icon: string, act = true, other = ''): HTMLElement {
  const { says, act: words, go } = EMPTY[name];
  return h('div', { class: 'empty' }, glyph(icon), h('p', {}, other || says), act ? button(go, words) : null);
}
export const rest = (words: string, press: () => void): HTMLElement => h('div', { class: 'rest' }, button('more', words, { press }));

/** Puts the focus on a row that has just come, without choosing it. */
export function land(node: HTMLElement | null | undefined): void {
  if (!node) return;
  if (!node.hasAttribute('tabindex')) node.tabIndex = -1;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: 'nearest' });
}
export const rowAt = (place: ParentNode, item: string): HTMLElement | null => place.querySelector<HTMLElement>(`[data-item="${CSS.escape(item)}"]`);

/** Plain paragraphs. An address that somebody reported is never a link here. */
export const lines = (text: string): HTMLElement => h('div', {}, text.split(/\n+/).filter((one) => one.trim()).map((one) => h('p', {}, one)));
/** What was wrong goes away as soon as the person types again. */
export function forgives(inside: HTMLElement, signal: AbortSignal): void {
  on(inside, 'input', () => { for (const entry of inside.querySelectorAll<HTMLInputElement>('[aria-invalid=true]')) wrong(inside, entry.name, ''); }, signal);
}

/** Fills a place once its answer is there. A window that closed meanwhile draws nothing. A fault says what happened and tries again on one press. */
export async function filled<T>(win: Win, place: HTMLElement, ask: () => Promise<T>, draw: (got: T) => void): Promise<void> {
  place.replaceChildren(busy());
  try {
    const got = await ask();
    if (!win.signal.aborted) draw(got);
  } catch (e) {
    if (win.signal.aborted) return;
    place.replaceChildren(h('div', { class: 'fault', role: 'alert' }, h('p', {}, wordsFor(e)), button('retry', VIEW.again, { press: () => { void filled(win, place, ask, draw); } })));
  }
}
