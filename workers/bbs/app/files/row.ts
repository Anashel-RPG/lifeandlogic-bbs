// follows: simple
// One file on its way or arrived, as a draft and the library show it. The buttons say what they do in `data-go`: the list hears them before the shell.
import type { FileRef } from '../../src/shapes/base';
import { h } from '../kit/dom';
import { glyph } from '../kit/icons';
import { size } from '../kit/words';
import { fileIcon, viewerOf } from '../mail/envelope';
import type { Going } from './uploads';
import { TYPE, UP } from './words';

const act = (name: string, words: string, spoken: string): HTMLElement => h('button', { type: 'button', data: { go: name }, 'aria-label': spoken }, words);
/** A file that is whole. */
export const arrivedRow = (ref: FileRef, note = ''): HTMLElement => h('div', { class: 'attachment', role: 'listitem', data: { item: `file:${ref.id}`, state: 'ready' } },
  glyph(fileIcon(ref.type)), h('span', { class: 'grow' }, `${ref.name} · ${TYPE[ref.type]} · ${size(ref.size)}`, note ? h('small', {}, ` ${note}`) : null),
  viewerOf(ref.type) && ref.path ? act('view', UP.view, UP.viewOne(ref.name)) : null, act('remove', UP.remove, UP.removeOne(ref.name)));

export function goingRow(one: Going): HTMLElement {
  const { id, name, state, sent, parts, why } = one;
  if (one.ref) return arrivedRow(one.ref, one.note);
  const on = state === 'going' || state === 'paused';
  const far = UP.some(size(sent), size(one.size)), words = state === 'going' ? far : state === 'paused' ? `${why} · ${far}` : null;
  // The sentence of a file that stays behind takes the whole line of the bar, so that a phone shows it whole.
  return h('div', { class: 'transfer', role: 'listitem', data: { item: `file:${id}`, state } },
    glyph(on ? 'transfer' : state === 'lost' ? 'file-partial' : 'error'), h('b', {}, name), words ? h('small', {}, words) : null,
    on ? h('progress', { role: 'progressbar', max: one.size, ...(state === 'going' && parts < 2 ? {} : { value: sent }), 'aria-label': UP.progress(name) }) : h('p', { class: 'wrong' }, why),
    one.note && on ? h('p', { class: 'wrong' }, one.note) : null,
    state === 'lost' ? h('label', { class: 'file-action' }, UP.again, h('input', { type: 'file', data: { go: 'again' }, 'aria-label': UP.againOne(name) })) : null,
    on ? act('stop', UP.stop, UP.stopOne(name)) : act('remove', UP.remove, UP.removeOne(name)));
}
