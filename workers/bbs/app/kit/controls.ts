// follows: simple
// The controls of the model. Each one has a name, a role and a state, and works with the keyboard. The classes are those of app/looks/README.md.
import { h, on, say, type Kid } from './dom';
import { stays } from './drawn';
import { glyph } from './icons';
import { word } from './port';
import { LISTS } from './sayings';
import type { Win } from './types';

export { iconGrid, rowList, treeList } from './lists';
export type { Column, List, Lists, Row, Sort } from './lists';
let ids = 0;
const newName = (): string => `k${++ids}`;

interface Press { readonly main?: boolean; readonly class?: string; readonly disabled?: boolean; readonly press?: (e: MouseEvent) => void; readonly data?: Readonly<Record<string, string>>;
readonly label?: string }
/** `go` is the command that the shell runs. With `press` the act is yours, and the shell does not hear it. */
export function button(go: string, label: Kid, { main, class: name, disabled, press, data, label: spoken }: Press = {}): HTMLButtonElement {
  const node = h('button', { type: 'button', class: [main ? 'default' : '', name].filter(Boolean).join(' '), data: { go, ...data }, disabled: disabled ?? false, 'aria-label': spoken }, label);
  if (press) node.addEventListener('click', (e) => { e.stopPropagation(); press(e); });
  return node;
}
export const form = (...kids: readonly Kid[]): HTMLElement => h('div', { class: 'form' }, kids);
export const bar = (...kids: readonly Kid[]): HTMLElement => h('div', { class: 'bar' }, kids);
export const note = (...kids: readonly Kid[]): HTMLElement => h('p', { class: 'note' }, kids);
export const panelhead = (icon: string, title: string, under?: Kid): HTMLElement => h('div', { class: 'panelhead' }, glyph(icon), h('div', {}, h('b', {}, title), under ? h('p', {}, under) : null));

interface Field { readonly type?: 'text' | 'email' | 'search' | 'date' | 'time' | 'number'; readonly max?: number; readonly required?: boolean; readonly hint?: string; readonly auto?: string;
readonly keyboard?: string; readonly disabled?: boolean }
/** A hint is read with its field. */
function labelled(label: string, entry: HTMLElement, hint?: string): HTMLLabelElement {
  const node = h('label', {}, label, entry), id = newName();
  if (hint) { entry.setAttribute('aria-describedby', id); node.append(h('small', { id }, hint)); }
  return node;
}
export const field = (name: string, label: string, value = '', { type = 'text', max, required, hint, auto = 'off', keyboard, disabled = false }: Field = {}): HTMLLabelElement =>
  labelled(label, h('input', { name, type, value, maxlength: max, required, autocomplete: auto, inputmode: keyboard, disabled }), hint);
/** `bare`: the text takes the whole width and its label is only read aloud, as in a message. */
export function area(name: string, label: string, value = '', { max, required, bare }: { readonly max?: number; readonly required?: boolean; readonly bare?: boolean } = {}): HTMLElement {
  const text = h('textarea', { name, value, maxlength: max, required, 'aria-label': bare ? label : undefined });
  return bare ? text : h('label', { class: 'tall' }, label, text);
}
export const check = (name: string, label: Kid, checked = false, disabled = false): HTMLLabelElement => h('label', { class: 'choice' }, h('input', { type: 'checkbox', name, checked, disabled }),
  label);

export type Option = readonly [value: string, label: string, more?: string];
/** One choice of several. The browser takes two groups of the same name for one, whatever window they stand in: the empty form of each group keeps it apart, and sends nothing. */
export function oneOf(name: string, label: string, options: readonly (readonly [value: string, ...words: readonly Kid[]])[], value: string, look = ''): HTMLElement {
  const own = newName();
  return h('fieldset', { class: `choices ${look}`.trim() }, h('legend', {}, label), h('form', { id: own, hidden: true, on: { submit: (e: Event) => { e.preventDefault(); } } }),
    options.map(([v, ...words]) => h('label', { class: 'choice' }, h('input', { type: 'radio', name, value: v, form: own, checked: v === value }), words)));
}
export const radios = (name: string, label: string, options: readonly Option[], value = ''): HTMLElement =>
  oneOf(name, label, options.map(([v, words, more]) => [v, h('span', {}, words, more ? h('small', {}, more) : null)] as const), value);
export const choice = (name: string, label: string, options: readonly Option[], value = '', hint?: string): HTMLLabelElement =>
  labelled(label, h('select', { name, value }, options.map(([v, words]) => h('option', { value: v }, words))), hint);
type Entry = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const entries = (inside: ParentNode): readonly Entry[] => [...inside.querySelectorAll<Entry>('input[name],textarea[name],select[name]')];
/** What the person typed, by the name of the field. A box is true or false. */
export function values(inside: ParentNode): Readonly<Record<string, string | boolean>> {
  const out: Record<string, string | boolean> = {};
  for (const entry of entries(inside)) {
    if (entry instanceof HTMLInputElement && entry.type === 'checkbox') out[entry.name] = entry.checked;
    else if (entry instanceof HTMLInputElement && entry.type === 'radio') { if (entry.checked) out[entry.name] = entry.value; else out[entry.name] ??= ''; }
    else out[entry.name] = entry.value;
  }
  return out;
}
/** The fault of one field: written under it, read aloud, with the focus on it. An empty sentence takes it away. */
export function wrong(inside: ParentNode, name: string, sentence: string): void {
  const entry = entries(inside).find((e) => e.name === name);
  if (!entry) return;
  const old = entry.parentElement?.querySelector<HTMLElement>('.wrong'), told = (entry.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== old?.id);
  old?.remove();
  if (sentence) {
    const id = newName(), line = h('span', { class: 'wrong', id }, sentence);
    // Under the words of a box, and never between the box and its words.
    if (/^[cr].*[xo]$/.test(entry.type)) (entry.nextElementSibling ?? entry.parentElement)?.append(line); else entry.after(line);
    told.push(id);
    entry.focus();
  }
  entry.setAttribute('aria-describedby', told.join(' '));
  entry.setAttribute('aria-invalid', String(Boolean(sentence)));
  say(sentence);
}

export const table = (label: string, heads: readonly Kid[], rows: readonly (readonly Kid[])[]): HTMLTableElement => h('table', { 'aria-label': label },
  h('tbody', {}, h('tr', {}, heads.map((t) => h('th', { scope: 'col' }, t))), rows.map((cells) => h('tr', {}, cells.map((c) => h('td', {}, c))))));

/** The two bands between the title and the content, and the words at the bottom. `brief`: what a phone says in place of the summary and of the bottom. Called again, it changes only what it is given. */
export function bands(win: Win, { tools, summary, bottom, brief }: { readonly tools?: string; readonly summary?: readonly [left: Kid, right?: Kid]; readonly bottom?: string; readonly brief?: string }): void {
  const own = (name: string): HTMLElement | null => win.frame.querySelector<HTMLElement>(`:scope > .${name}`);
  if (tools !== undefined && own('toolbar')?.dataset.tools !== tools) {
    const names = tools.split(/\s+/).filter(Boolean), buttons = names.map((name) => { const { label, icon } = word(name);
    return h('button', { type: 'button', class: 'tool', 'aria-label': label, data: { go: name } }, glyph(icon, { place: 'toolbar' })); });
    own('toolbar')?.remove();
    if (buttons.length) {
      const node = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': LISTS.commands, data: { tools } }, buttons);
      oneStop(node, buttons, win.signal);
      (own('summary') ?? win.body).before(node);
    }
  }
  if (summary) {
    // The model writes two plain spaces' width between its words: the sheet's own gap does it here.
    const node = own('summary') ?? h('div', { class: 'summary' }), next = h('div', {}, summary[0], summary[1] === undefined ? null : h('span', {}, summary[1]));
    const had = [...node.childNodes], parts = stays<ChildNode>(had, [...next.childNodes], (a, b) => a.isEqualNode(b));
    parts.forEach((part, i) => { const old = had[i]; if (!old) node.append(part); else if (old !== part) old.replaceWith(part); });
    for (const old of had.slice(parts.length)) old.remove();
    if (!node.isConnected) win.body.before(node);
  }
  const foot = win.frame.querySelector('.bottom > span');
  if (bottom !== undefined && foot) foot.textContent = bottom;
  if (brief !== undefined) win.brief(brief);
}
/** One stop for Tab in a group of buttons, and the arrow keys inside it. */
export function oneStop(group: HTMLElement, buttons: readonly HTMLElement[], signal: AbortSignal): void {
  const stop = (one: HTMLElement | undefined): void => { for (const b of buttons) b.tabIndex = b === one ? 0 : -1; };
  stop(buttons.find((b) => b.getAttribute('aria-selected') === 'true') ?? buttons[0]);
  on(group, 'focusin', (e) => { const one = buttons.find((b) => b === e.target); if (one) stop(one); }, signal);
  on(group, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const at = buttons.indexOf(document.activeElement as HTMLElement), n = buttons.length, step = /^Arrow[RD]/.test(e.key) ? 1 : /^Arrow/.test(e.key) ? n - 1 : 0;
    const to = step ? (at + step) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (at < 0 || to < 0) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[to]?.focus();
  }, signal);
}

/** The line under the icons. The shell gives it its role, the drag, the arrow keys and its memory. */
export const divider = (): HTMLElement => h('div', { class: 'divider' });

export interface Tabs { readonly node: HTMLElement; show(id: string): void; readonly shown: () => string }
/** `chose` draws the panel. An arrow key shows the next tab at once. */
export function tabs(label: string, all: readonly (readonly [id: string, label: string])[], value: string, chose: (id: string) => void, signal: AbortSignal): Tabs {
  let now = value;
  const buttons = all.map(([id, words]) => h('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': id === value, data: { tab: id } }, words)), node = h('div', { class: 'tabs',
    role: 'tablist', 'aria-label': label }, buttons);
  oneStop(node, buttons, signal);
  const show = (id: string): void => { now = id; for (const b of buttons) { b.setAttribute('aria-selected', String(b.dataset.tab === id)); b.tabIndex = b.dataset.tab === id ? 0 : -1; } };
  const press = (e: Event): void => { const id = (e.target as Element).closest<HTMLElement>('[data-tab]')?.dataset.tab; if (!id || id === now) return; show(id); chose(id); };
  on(node, 'click', press, signal);
  on(node, 'focusin', press, signal);
  return { node, show, shown: () => now };
}
