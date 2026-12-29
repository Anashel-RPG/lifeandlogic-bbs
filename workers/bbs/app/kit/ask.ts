// follows: simple, quiet
// The question window, the question before what was typed is lost, and the sentence of a refusal in the window where it happened.
import { troubleOf, wordsFor } from './api';
import { values } from './controls';
import { h } from './dom';
import { ASK } from './sayings';
import type { Win } from './types';
import { guardOf, printOf, type Guard } from './unsaved';

export interface Question {
  readonly title: string;
  readonly text: string;
  /** `[value, label]`, in the order of the buttons. */
  readonly choices: readonly (readonly [value: string, label: string])[];
  /** The button that Enter presses. By default the last one, and never the dangerous one. */
  readonly main?: string;
  /** The choice that loses something: it never has the focus first. */
  readonly danger?: string;
}

let count = 0;
/** Gives the value of the choice, or null after Escape. The browser keeps the focus inside, and gives it back. */
export function ask({ title, text, choices, main, danger }: Question): Promise<string | null> {
  return new Promise((ok) => {
    const safe = choices.filter(([value]) => value !== danger), first = main ?? safe.at(-1)?.[0], id = `ask-${++count}`;
    const buttons = choices.map(([value, label]) => h('button', { type: 'button', class: value === first ? 'default' : '', data: { choice: value, go: value }, on: { click: () => end(value) } },
      label));
    const box = h('dialog', { class: 'question', role: 'alertdialog', 'aria-labelledby': `${id}-title`, 'aria-describedby': `${id}-text` },
      h('section', { class: 'window active', id: 'w-question', data: { win: 'question' } },
        h('div', { class: 'title' }, h('b', { id: `${id}-title` }, h('span', {}, title))),
        h('div', { class: 'content' }, h('div', { class: 'form' }, h('p', { id: `${id}-text` }, text), h('div', { class: 'bar' }, buttons)))));
    let over = false;
    function end(value: string | null): void {
      if (over) return;
      over = true;
      box.close();
      box.remove();
      ok(value);
    }
    box.addEventListener('cancel', (e) => { e.preventDefault(); end(null); });
    box.addEventListener('close', () => end(null));
    // The letter keys and the clicks of the board behind do not hear what happens here.
    for (const event of ['click', 'dblclick', 'keydown', 'pointerdown', 'contextmenu'] as const) box.addEventListener(event, (e) => e.stopPropagation());
    (document.getElementById('stage') ?? document.body).append(box);
    box.showModal();
    (buttons.find((b) => b.dataset.choice === first) ?? buttons[0])?.focus();
  });
}

/** « Open another website? » Yes opens the address beside the board. It says whether the person went. */
export async function visit(name: string, address: string): Promise<boolean> {
  const to = new URL(address);
  if (await ask({ title: ASK.away, text: ASK.awayText(name, to.host), choices: [['no', ASK.no], ['yes', ASK.yes]] }) !== 'yes') return false;
  h('a', { href: to.href, target: '_blank', rel: 'noopener noreferrer' }).click();
  return true;
}

export interface Unsaved extends Pick<Guard, 'changed' | 'leaving'> {
  /** Closes the window with no question: what was typed is saved. */
  close(): Promise<boolean>;
}
const guards = new WeakMap<HTMLElement, Guard>();
/** Whether something typed in this window is not saved. Undefined when the window never called `unsaved`. */
export const unsavedIn = (body: HTMLElement): boolean | undefined => guards.get(body)?.changed();
/** « Something was typed here »: closing, Escape and Sign Out ask first. Call it once the fields have their first values, and again when the window draws its fields again.
 *  `more`: what was chosen outside the fields, such as names or a picture. The other words are those of the question. */
export function unsaved(win: Win, { more = () => '', ...own }: { readonly more?: () => string } & Readonly<Partial<Record<keyof typeof ASK.unsaved, string>>> = {}): Unsaved {
  const words = { ...ASK.unsaved, ...own }, read = (): string => {
    const typed = { ...values(win.body) };
    // A word to search is nothing to save.
    for (const one of win.body.querySelectorAll<HTMLInputElement>('input[type=search][name]')) delete typed[one.name];
    return printOf(typed, more());
  };
  const guard = guardOf(read, async () =>
    (await ask({ title: words.title, text: words.text, choices: [['leave', words.leave], ['stay', words.stay]], danger: 'leave' })) === 'leave');
  guards.set(win.body, guard);
  return { changed: guard.changed, leaving: guard.leaving, close() { guard.done(); return win.close(); } };
}

const passing = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
/** A word that passes: it leaves the line of the window after five seconds, unless something else is written there by then. */
export function tellBriefly(win: Win, sentence: string, ms = 5_000): void {
  clearTimeout(passing.get(win.frame));
  win.status(sentence);
  passing.set(win.frame, setTimeout(() => { if (win.frame.querySelector(':scope > .status')?.textContent === sentence) win.status(''); }, ms));
}

/** Written in the window and read aloud. A window that closed meanwhile says nothing. A fault of our own code is also thrown, for the fault reporter. */
export function tellTrouble(win: Win, error: unknown, own?: Readonly<Partial<Record<string, string>>>): void {
  if (win.signal.aborted) return;
  win.status(wordsFor(error, own));
  if (!troubleOf(error)) void Promise.reject(error);
}
