// follows: simple
// The welcome of a BBS: the picture that its owner chose, or a poster with its name, its greeting and its own icon on its own colours, or the harbour.
// The window shows it whole, and the windows that make it show a small copy.
import coast from '../../art/splash/harbour.webp';
import { ARTS, THEMES, type Art, type Theme } from '../../src/shapes/home';
import { oneOf } from '../kit/controls';
import { h } from '../kit/dom';
import { glyph } from '../kit/icons';
import { ART_NAMES, THEME_NAMES } from './words';

export interface Look { readonly name: string; readonly about: string; readonly icon: string; readonly theme: Theme; readonly art: Art }
export function poster({ name, about, icon, theme, art }: Look): HTMLElement {
  return h('div', { class: `poster ${art}`, data: theme === 'reader' ? {} : { dress: theme } }, art === 'harbour' ? h('img', { class: 'coast', src: coast, alt: '', draggable: 'false' }) : null,
    h('div', { class: 'sign' }, art === 'icon' ? glyph(icon) : null, h('div', {}, h('b', {}, name), about ? h('p', {}, about) : null)));
}
/** The picture alone, three wide for two high, with no word on it. `about`: what a screen reader says of it. */
export const scene = (src: string, about = ''): HTMLElement => h('div', { class: 'scene' }, h('img', { src, alt: about, draggable: 'false' }));
/** Each colour has its name beside it. */
export const swatches = (label: string, now: Theme): HTMLElement => oneOf('theme', label, THEMES.map((theme) =>
  [theme, h('i', { 'aria-hidden': 'true', ...(theme === 'reader' ? { class: 'plain' } : { data: { dress: theme } }) }), h('span', {}, THEME_NAMES[theme])] as const), now, 'swatches');
export const arts = (label: string, now: Art): HTMLElement => oneOf('art', label, ARTS.map((art) => [art, h('span', {}, ART_NAMES[art])] as const), now, 'swatches');
