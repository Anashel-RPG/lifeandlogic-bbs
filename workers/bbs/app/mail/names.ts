// follows: simple, quiet
// To, Cc and Bcc: each name is a label that can be taken away, and the board proposes the names while one types.
// A name leaves the field at Enter, at a mark or when the field is left. Its label waits for the board, and the next name is typed meanwhile.
import type { Addressee } from '../../src/shapes/base';
import type { Suggestion } from '../../src/shapes/mail';
import { call, isOff, troubleOf, wordsFor } from '../kit/api';
import { h, on, replace, say } from '../kit/dom';
import { online, reachable } from '../kit/cell';
import { cut, Labels, type Answer } from '../kit/naming';
import type { Win } from '../kit/types';
import { near } from './near';
import { begins, has, meant } from './pick';
import { NAMES } from './words';

export interface Names {
  readonly node: HTMLElement;
  get(): { readonly names: readonly Addressee[]; readonly typed: string };
  set(names: readonly Addressee[], typed: string): void;
  give(names: readonly Addressee[]): void;
  /** Makes a label of what is typed, and waits for the labels that wait. False: a name is to be chosen or corrected, and the field says it, or the person typed again meanwhile. */
  settle(): Promise<boolean>;
  wrong(sentence: string): void;
  focus(): void;
}
type Words = { readonly [K in keyof typeof NAMES]: (typeof NAMES)[K] extends string ? string : (typeof NAMES)[K] };
/** What another window has of its own. `only`: who can be named there. `hint`: a line under the field, read with it. */
export interface Own { readonly only?: (one: Suggestion) => boolean; readonly words?: Partial<Words>; readonly hint?: string }
let ids = 0;

export function namesField(win: Win, field: string, label: string, changed: () => void, { only = () => true, words, hint }: Own = {}): Names {
  const W: Words = { ...NAMES, ...words }, id = `names-${++ids}`, listId = `${id}-list`, hintId = `${id}-hint`, { signal } = win;
  /** The label whose names the list shows. */
  let found: readonly Suggestion[] = [], lit = -1, turn = 0, timer = 0, asks: number | undefined, own = '';
  const input = h('input', { id, name: field, type: 'text', role: 'combobox', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', 'aria-label': label,
    'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': listId });
  const box = h('div', { class: 'names' }, input), node = h('label', { for: id }, label, box),
    list = h('ul', { class: 'suggest', role: 'listbox', id: listId, data: { choose: field }, 'aria-label': W.found(label), hidden: true });
  // Inside the box and under its field: the sheets place it.
  box.append(list);
  if (hint) node.append(h('small', { id: hintId }, hint));
  /** What a reader program reads with the field. */
  const describe = (more: string): void => {
    const all = [hint ? hintId : '', more].filter(Boolean).join(' ');
    if (all) input.setAttribute('aria-describedby', all); else input.removeAttribute('aria-describedby');
  };
  describe('');

  const labels = new Labels<Addressee>({
    same: (a, b) => a.kind === b.kind && a.id === b.id,
    async look(typed): Promise<Answer<Addressee>> {
      try {
        const who = meant(typed, await search(typed));
        return 'one' in who ? { one: bare(who.one) } : 'several' in who ? { wrong: 'several', say: who.several.length === 1 ? W.part(typed, who.several[0]!.name) : W.several(typed), from: who.several } : { wrong: 'nobody', say: W.nobody(typed) };
      } catch (e) {
        if (signal.aborted || !troubleOf(e)) throw e;
        return { wrong: 'later', say: isOff(e) ? W.offline(typed) : wordsFor(e) };
      }
    },
    failed(e) { if (!signal.aborted) void Promise.reject(e); return { wrong: 'later', say: signal.aborted ? '' : wordsFor(e) }; },
    changed(now) {
      if (signal.aborted) return;
      draw();
      if (now) { if ('one' in now) say(W.added(now.one.name)); else { offer(); say(now.say); } }
      tell();
      if (!laying) changed();
    },
  });
  let told = false, laying = false, drawn: ReadonlyMap<string, HTMLElement> = new Map();
  /** Under the field: what the window says of it, or what is wrong with each label. */
  const tell = (): void => {
    const { open } = labels, sentence = own || open.map((l) => l.say).filter(Boolean).join(' ');
    node.querySelector('.wrong')?.remove();
    for (const n of [box, input]) if (sentence) n.setAttribute('aria-invalid', 'true'); else n.removeAttribute('aria-invalid');
    describe('');
    if (open.some((l) => l.state === 'nobody')) box.dataset.state = 'unknown'; else delete box.dataset.state;
    if (told) { told = false; win.status(''); }
    if (!sentence) return;
    // The list of names stands where this sentence would be: the window says it.
    if (!list.hidden) { told = true; win.status(sentence); return; }
    node.append(h('span', { class: 'wrong', id: `${id}-wrong` }, sentence));
    describe(`${id}-wrong`);
  };
  const wrong = (sentence: string): void => { own = sentence; tell(); if (sentence) say(sentence); };
  const draw = (): void => {
    const at = document.activeElement?.closest<HTMLElement>('.name'), held = at && box.contains(at) ? at.dataset.label : undefined;
    const next = labels.list.map((l) => {
      const mark = `${l.key} ${'one' in l ? '' : l.state}`, was = drawn.get(mark);
      if (was) return [mark, was] as const;
      const name = 'one' in l ? l.one.name : l.typed, off = h('button', { type: 'button', 'aria-label': W.remove(name), data: { off: l.key } });
      return [mark, 'one' in l ? h('span', { class: 'name', data: { label: l.key, item: `${l.one.kind === 'person' ? 'person' : 'conf'}:${l.one.id}` } }, h('span', {}, name), off) :
        h('span', { class: 'name', data: { label: l.key, state: l.state } }, l.state === 'pending' ? h('span', {}, name) :
          h('span', { role: 'button', tabindex: '0', 'aria-label': W.correct(name), data: { correct: l.key } }, name), off)] as const;
    });
    // A label that did not change keeps its place in the page: a press that has begun on it still arrives.
    const all = new Map<string, HTMLElement>(next);
    for (const [mark, old] of drawn) if (!all.has(mark)) old.remove();
    drawn = all;
    next.forEach(([, one], i) => { if (box.children[i] !== one) box.insertBefore(one, box.children[i] ?? null); });
    if (held && !box.contains(document.activeElement)) (box.querySelector<HTMLElement>(`[data-label="${held}"] :is([data-correct],button)`) ?? input).focus({ preventScroll: true });
  };
  const close = (): void => { turn++; clearTimeout(timer); found = []; lit = -1; asks = undefined; list.hidden = true; list.replaceChildren(); input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant'); };
  const add = (all: readonly Addressee[], key?: number): void => {
    own = '';
    const fresh = labels.add(all.map(bare), key);
    if (fresh.length) say(W.added(fresh.map((a) => a.name).join(', ')));
  };
  const take = (one: Suggestion | undefined): void => {
    if (!one) return;
    const key = asks;
    if (key === undefined) input.value = '';
    close(); add([one], key); changed(); input.focus({ preventScroll: true }); offer(); tell();
  };
  const remove = (key: number): void => {
    const gone = labels.remove(key);
    if (!gone) return;
    own = '';
    say(W.removed('one' in gone ? gone.one.name : gone.typed));
    input.focus({ preventScroll: true });
  };
  /** The letters in the field become labels, and the field is free for the next name. */
  const enter = (): void => {
    const { names, rest } = cut(input.value), all = [...names, rest.trim()].filter(Boolean);
    close();
    input.value = '';
    if (!all.length) return;
    own = '';
    labels.put(all);
    changed();
  };
  /** Back in the field, to be corrected. The letters that stood there become a label of their own. */
  const correct = (key: number): void => {
    enter();
    const one = labels.remove(key);
    if (!one || 'one' in one) return;
    input.value = one.typed; changed(); input.focus({ preventScroll: true }); input.setSelectionRange(one.typed.length, one.typed.length); propose();
  };

  const light = (i: number): void => {
    lit = i;
    [...list.children].forEach((li, n) => { li.setAttribute('aria-selected', String(n === i)); if (n === i) li.scrollIntoView({ block: 'nearest' }); });
    if (i >= 0) input.setAttribute('aria-activedescendant', `${listId}-${i}`); else input.removeAttribute('aria-activedescendant');
  };
  const show = (rows: readonly Suggestion[], key?: number): void => {
    const all = rows.filter((r) => !has(labels.found, r));
    if (!all.length) { close(); return; }
    found = all; asks = key;
    replace(list, found.map((r, i) => h('li', { role: 'option', id: `${listId}-${i}`, 'aria-selected': 'false',
      data: { at: i, item: `${r.kind === 'person' ? 'person' : 'conf'}:${r.id}` } }, h('span', {}, r.name), h('small', {}, r.hint || (r.kind === 'conference' ? W.conference : '')))));
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    light(-1);
    say(W.count(found.length));
  };
  const search = (q: string): Promise<readonly Suggestion[]> => call('GET /api/address', {}, { q }, { signal }).then((p) => p.rows.filter(only), (e: unknown) => {
    // Without the board, a name that this device knows is enough.
    const here = isOff(e) ? near(q).filter(only) : [];
    if (here.length) return here;
    throw e;
  });
  const propose = (): void => {
    clearTimeout(timer);
    const q = input.value.trim(), mine = ++turn;
    if (!q) { close(); return; }
    timer = window.setTimeout(() => {
      search(q).then((rows) => { if (mine === turn && document.activeElement === input) show(rows); }, (e: unknown) => { if (!signal.aborted && !troubleOf(e)) throw e; });
    }, 140);
  };
  /** The names that a label can mean, when the person is here and types nothing. */
  const offer = (): void => {
    const one = labels.open.find((l) => l.state === 'several');
    if (one && list.hidden && !input.value && document.activeElement === input) show(one.from as readonly Suggestion[], one.key);
  };
  const settle = async (): Promise<boolean> => {
    enter();
    labels.again();
    const good = await labels.settle();
    if (labels.open.some((l) => l.state === 'several') && !input.value) { input.focus({ preventScroll: true }); offer(); tell(); }
    return good && !input.value.trim();
  };

  on(input, 'input', (e) => {
    e.stopPropagation();
    own = '';
    const { inputType, isComposing } = e as InputEvent, { names, rest } = cut(input.value);
    // Every name of a list that is pasted is whole. While one types, the name after the last mark is not.
    if (/[;,\n\t]/.test(input.value) && !isComposing) { if (inputType === 'insertFromPaste') enter(); else { input.value = rest; labels.put(names); } }
    changed();
    propose();
    tell();
  }, signal);
  on(input, 'keydown', (e) => {
    // Ctrl+Enter sends the message, from here too.
    if (e.isComposing || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) return;
    const last = found.length - 1;
    if (e.key === 'ArrowDown' && found.length) { e.preventDefault(); light(lit >= last ? 0 : lit + 1); }
    else if (e.key === 'ArrowDown' && input.value.trim()) { e.preventDefault(); propose(); }
    else if (e.key === 'ArrowUp' && found.length) { e.preventDefault(); light(lit <= 0 ? last : lit - 1); }
    else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); tell(); }
    else if (e.key === 'Enter' && (lit >= 0 || input.value.trim())) { e.preventDefault(); e.stopPropagation(); if (lit >= 0) take(found[lit]); else { enter(); tell(); } }
    // Pressed once too often after a name, it sends nothing.
    else if (e.key === 'Enter' && labels.list.length) { e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'Tab' && lit >= 0) take(found[lit]);
    else if (e.key === 'Backspace' && !input.value && labels.list.length) { e.preventDefault(); const one = labels.list.at(-1)!; if ('one' in one) remove(one.key); else correct(one.key); }
  }, signal);
  // The press comes before the field loses the focus.
  on(box, 'pointerdown', (e) => { if (e.target !== input && e.target !== box) e.preventDefault(); }, signal);
  on(list, 'click', (e) => { e.stopPropagation(); take(found[Number((e.target as Element).closest<HTMLElement>('[data-at]')?.dataset.at ?? -1)]); }, signal);
  on(box, 'click', (e) => {
    const at = (e.target as Element).closest<HTMLElement>('[data-off],[data-correct]')?.dataset;
    if (!at) { input.focus({ preventScroll: true }); return; }
    e.preventDefault(); e.stopPropagation();
    if (at.off) remove(Number(at.off)); else correct(Number(at.correct));
  }, signal);
  on(box, 'keydown', (e) => {
    const at = (e.target as Element).closest<HTMLElement>('[data-correct]')?.dataset.correct;
    if (at && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); correct(Number(at)); }
  }, signal);
  on(input, 'focus', () => { offer(); tell(); }, signal);
  // Leaving the field ends the name. Another window of the computer in front is no leaving.
  on(input, 'blur', () => { if (document.activeElement !== input) { enter(); tell(); } }, signal);
  online.watch(() => { if (reachable()) labels.again(); }, signal);

  return {
    node, wrong, settle,
    get: () => ({ names: labels.found, typed: `${labels.typed}${input.value}` }),
    set(next, typed) {
      const { names, rest } = cut(typed), was = labels.found;
      if (input.value !== rest) input.value = rest;
      if (labels.typed !== names.map((n) => `${n}; `).join('') || was.length !== next.length ||
        was.some((a, i) => a.id !== next[i]!.id || a.name !== next[i]!.name)) { laying = true; try { labels.set(next, names); } finally { laying = false; } }
    },
    give(all) {
      for (const one of all) { const key = labels.open.find((l) => l.state !== 'pending' && begins(one.name, l.typed))?.key; add([one], key); }
      changed();
    },
    focus: () => input.focus({ preventScroll: true }),
  };
}
const bare = ({ kind, id, name }: Addressee): Addressee => ({ kind, id, name });
