// follows: simple
// One file of the folder, whole: its picture or its film, its words, its sources, and the place of its vote.
import type { PortalFile, Shot } from '../../src/shapes/agent';
import { button } from '../kit/controls';
import { h, on, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import { addressOf, blank, type Shown } from './cells';
import { clock, lengthOf, paragraphs, webOf, whereOf } from './rules';
import { FILES, FILM, type ShelfWords, type Way } from './words';

const link = (address: string, words: string): Kid => { const to = webOf(address); return to ? h('a', { href: to, target: '_blank', rel: 'noopener noreferrer' }, words) : words; };
/** « Picture: », its title that leads to it, and who made it. */
export const credit = ({ title, by, page }: Shot): Kid => [link(page, title || by), title && by ? `, ${by}` : null];
export { link };

interface Holds { readonly tallied: HTMLElement; readonly slip: HTMLElement; readonly deck: HTMLElement; readonly stamp: HTMLElement; readonly program: HTMLElement; readonly watch: () => void;
  readonly back: () => void }
export function pageOf(file: PortalFile, view: Way, words: ShelfWords, shown: Shown, holds: Holds, signal: AbortSignal): readonly HTMLElement[] {
  const inside = view === 'room', first = file.pictures[0], back = button('to-files', FILES.back, { class: 'bare to-rack', press: holds.back });
  const main = first ? h('img', { src: addressOf(shown.at, first, 1536), alt: first.title || file.name, draggable: 'false' }) : null;
  const strip = file.pictures.length > 1 && main ? h('div', { class: 'film-strip', role: 'group', 'aria-label': FILES.pictures }, file.pictures.map((shot, i) =>
    h('button', { type: 'button', class: 'bare', 'aria-label': FILES.picture(i + 1), 'aria-pressed': String(!i), data: { shot: i } }, h('img', { src: addressOf(shown.at, shot, 480), alt: '',
      draggable: 'false', loading: 'lazy' })))) : null;
  if (strip && main) on(strip, 'click', (e) => {
    const one = (e.target as Element).closest<HTMLElement>('[data-shot]'), shot = file.pictures[Number(one?.dataset['shot'])];
    if (!one || !shot) return;
    main.src = addressOf(shown.at, shot, 1536); main.alt = shot.title || file.name;
    for (const other of strip.children) other.setAttribute('aria-pressed', String(other === one));
  }, signal);
  const watch = file.film ? button('watch', [glyph('play'), FILM.watch(clock(lengthOf(file.film)))], { main: inside, class: 'watch', press: holds.watch }) : null;
  const place = h('p', { class: 'where' }, h('span', {}, [whereOf(file), file.by && FILES.by(file.by)].filter(Boolean).join(' · ')), holds.tallied);
  const credits = file.pictures.filter((shot) => shot.title || shot.by), texts = file.film ? file.film.parts.map(({ label, text }) => [h('h3', {}, label), h('p', {}, text)])
    : paragraphs(file.text).map((one) => h('p', {}, one));
  const scroll = h('div', { class: 'leaf-scroll', tabindex: '0', role: 'region', 'aria-label': file.name },
    inside ? null : [h('div', { class: 'film' }, main ?? blank(shown.icon), holds.stamp, watch, words.ask ? null : holds.slip), strip],
    h('div', { class: 'leaf-text' }, inside ? null : [h('h2', {}, file.name), place], texts, words.foot ? h('p', { class: 'foot' }, words.foot) : null,
      file.sources.length ? [h('h3', {}, FILES.sources), h('ul', {}, file.sources.map(({ label, url }) => h('li', {}, link(url, label || url))))] : null,
      credits.length ? h('details', {}, h('summary', {}, FILES.credits(credits.length)), h('ul', {}, credits.map((shot) => h('li', {}, credit(shot))))) : null),
    inside || !words.ask ? null : holds.slip);
  if (!inside) return [back, scroll];
  holds.deck.replaceChildren(...(watch ? [watch] : []), holds.slip);
  return [back, h('div', { class: 'marquee' }, place, h('h2', {}, file.name), holds.deck), holds.program, scroll];
}
