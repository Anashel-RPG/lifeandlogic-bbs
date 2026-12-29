// follows: simple, need, quiet
// The filter of a conference: a field, and under it the people and the discussions that its letters name. On a phone one button opens the field in its place. What they keep in the list is in kept.ts.
import type { Proposals } from '../../src/shapes/conf';
import { button } from '../kit/controls';
import { h, on, say } from '../kit/dom';
import { glyph } from '../kit/icons';
import { isBlocked } from '../kit/store';
import type { Win } from '../kit/types';
import { number } from '../kit/words';
import { FILTER } from './words';

/** One person or one discussion, as it was chosen. `count`: how many messages it has here. */
export interface Pick { readonly name: string; readonly count: number; readonly only: { readonly who: string } | { readonly thread: number } }
interface World {
  /** On a phone the button and its field stand after this one. */
  readonly after: HTMLElement;
  ask(letters: string): Promise<Proposals>;
  /** The letters changed. None: the filter is off. */
  typed(letters: string): void;
  picked(one: Pick): void;
  /** The proposals came, or they left. */
  turned(): void;
}
export interface Filter {
  /** `asks`: the board looks. `offers`: something can be chosen. */
  readonly state: () => 'asks' | 'offers' | 'none';
  /** Writes in the field, and tells nobody. */
  put(text: string): void;
  /** Takes the filter off. */
  clear(): void;
}
const LEAST = 2, REST = 250;
let ids = 0;

export function filterOf(win: Win, world: World): Filter {
  const { signal, frame } = win, id = `filter-${++ids}`;
  const field = h('input', { id: `${id}-field`, class: 'query', type: 'text', name: 'filter', maxlength: 80, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'search', role: 'combobox',
    'aria-label': FILTER.name, 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id });
  const menu = h('div', { id, class: 'suggest proposals', role: 'listbox', 'aria-label': FILTER.found, hidden: true }), off = button('erase-filter', '×', { class: 'bare erase', label: FILTER.clear, press: () => clear() });
  const node = h('div', { class: 'filter' }, h('label', { for: field.id }, FILTER.name), h('div', { class: 'query-box' }, field, h('div', { class: 'clear-box' }, off), menu));
  const opener = button('open-filter', [glyph('search', { place: 'toolbar' }), FILTER.name], { class: 'open-filter', press: () => { spread(true); field.focus({ preventScroll: true }); } }), phone = matchMedia('(max-width:699.98px)');
  let timer = 0, turn = 0, at = -1, all: readonly Pick[] = [], state: 'asks' | 'offers' | 'none' = 'none', enter = false;
  /** The field takes the row of a phone, or gives it back. Its cross closes it there, also with nothing written. */
  function spread(yes: boolean): void { opener.parentElement?.classList.toggle('filtering', yes); cross(); }
  function cross(): void { off.hidden = !field.value && !phone.matches; field.placeholder = phone.matches ? FILTER.hint : ''; }

  const lines = (): HTMLElement[] => [...menu.querySelectorAll<HTMLElement>('[role=option]')];
  function shut(): void {
    menu.hidden = true; at = -1;
    field.setAttribute('aria-expanded', 'false'); field.removeAttribute('aria-activedescendant');
  }
  function light(index: number): void {
    if (!all.length) return;
    menu.hidden = false; at = index;
    // Down to the end of the window, so that a thumb reaches the last one over the keyboard.
    menu.style.maxHeight = phone.matches ? `${Math.min(420, win.body.getBoundingClientRect().bottom - field.getBoundingClientRect().bottom - 4)}px` : '';
    field.setAttribute('aria-expanded', 'true');
    lines().forEach((one, i) => { one.setAttribute('aria-selected', String(i === at)); if (i === at) one.scrollIntoView({ block: 'nearest' }); });
    if (at < 0) field.removeAttribute('aria-activedescendant'); else field.setAttribute('aria-activedescendant', `${id}-${at}`);
  }
  function group(title: string, icon: string, from: number, some: readonly Pick[]): HTMLElement | null {
    return some.length ? h('div', { role: 'group', 'aria-label': title }, h('b', { 'aria-hidden': 'true' }, title), some.map((one, i) =>
      h('div', { id: `${id}-${from + i}`, class: 'proposal', role: 'option', 'aria-selected': 'false', data: { index: from + i } }, glyph(icon), h('span', {}, one.name), h('small', {}, number(one.count))))) : null;
  }
  /** What was asked before this moment is about other letters. */
  function forget(): number { clearTimeout(timer); all = []; enter = false; shut(); return ++turn; }
  async function ask(letters: string, mine: number): Promise<void> {
    let got: Proposals = { people: [], subjects: [] };
    // Without an answer the letters still keep the messages that are here.
    try { got = await world.ask(letters); } catch (e) { if (signal.aborted) return; if (mine === turn) win.status(FILTER.alone); void e; }
    if (mine !== turn || signal.aborted) return;
    const people = got.people.flatMap(({ who, count }): Pick[] => (who.id === null || isBlocked(who.id) ? [] : [{ name: who.name, count, only: { who: who.id } }]));
    const subjects = got.subjects.map(({ thread, subject, count }): Pick => ({ name: subject || FILTER.untitled, count, only: { thread } }));
    all = [...people, ...subjects]; state = all.length ? 'offers' : 'none';
    menu.replaceChildren(...[group(FILTER.people, 'user', 0, people), group(FILTER.subjects, 'message', people.length, subjects)].filter((one) => one !== null));
    if (enter && all.length) { choose(0); return; }
    enter = false;
    if (document.activeElement === field) light(-1);
    if (all.length) say(FILTER.offers(all.length));
    world.turned();
  }
  function typed(): void {
    const mine = forget(), letters = field.value.trim();
    spread(true);
    state = letters.length >= LEAST ? 'asks' : 'none';
    if (letters.length >= LEAST) timer = window.setTimeout(() => void ask(letters, mine), REST);
    world.typed(letters);
  }
  function choose(index: number): void {
    const one = all[index];
    if (!one) return;
    put(one.name);
    world.picked(one);
  }
  function put(text: string): void { forget(); state = 'none'; field.value = text; spread(Boolean(text)); }
  function clear(): void {
    if (field.value) { put(''); world.typed(''); } else spread(false);
    (phone.matches ? opener : field).focus({ preventScroll: true });
  }

  on(field, 'input', typed, signal);
  on(field, 'focus', () => light(-1), signal);
  on(field, 'blur', shut, signal);
  // The field keeps the focus, so the list is still there when the press ends.
  on(menu, 'pointerdown', (e) => e.preventDefault(), signal);
  on(menu, 'mousedown', (e) => e.preventDefault(), signal);
  on(menu, 'click', (e) => { const one = (e.target as Element).closest<HTMLElement>('[role=option]'); if (one) choose(Number(one.dataset.index)); }, signal);
  on(field, 'keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = all.length, step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (e.key === 'Escape' && field.value) clear();
    else if (step && n) light(step > 0 ? (at + 1) % n : at <= 0 ? n - 1 : at - 1);
    // Enter with nothing chosen takes the first one, also when the board is still looking.
    else if (e.key === 'Enter' && n) choose(Math.max(0, at));
    else if (e.key === 'Enter' && state === 'asks') enter = true;
    else return;
    e.preventDefault(); e.stopPropagation();
  }, signal);
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });

  // At the end of the tools, or under them where they are not shown. On a phone, in the one row over the list.
  const tools = frame.querySelector<HTMLElement>(':scope > .toolbar');
  world.after.after(opener);
  function settle(): void {
    cross();
    const inside = tools !== null && getComputedStyle(tools).display !== 'none', had = document.activeElement === field, before = phone.matches ? opener : inside ? tools.lastElementChild : tools ?? win.body.previousElementSibling;
    if (before === node || before === node.previousElementSibling && node.isConnected) return;
    before?.after(node);
    if (had) field.focus({ preventScroll: true });
  }
  const watch = new ResizeObserver(settle);
  if (tools) watch.observe(tools);
  phone.addEventListener('change', settle, { signal });
  signal.addEventListener('abort', () => watch.disconnect(), { once: true });
  settle();
  return { state: () => state, put, clear };
}
