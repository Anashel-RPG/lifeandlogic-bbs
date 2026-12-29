// follows: simple
// How one file shows in its folder: a slide of the projector, a line of the list, a pin of the map, a picture.
import type { Marked, PortalFile, Shot } from '../../src/shapes/agent';
import { h, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import { seal } from './marks';
import { countryOf, noOf, upsOf, whereOf, yesOf } from './rules';
import { FILES, MARKED, VOTE, type Way } from './words';

export interface Shown { /** The address of what the portal shows. */ readonly at: string; /** The icon of the folder, which stands where a file has no picture. */ readonly icon: string;
  readonly asks: boolean }
/** An idea has two sizes of its picture. The others have one. */
export const addressOf = (at: string, { src }: Shot, wide: 480 | 1536): string => `${at}${src}${src.startsWith('idea/') ? `?w=${wide}` : ''}`;
export const tallyOf = (file: PortalFile, asks: boolean): string => { const yes = yesOf(file), no = noOf(file); return !asks ? VOTE.ups(upsOf(file)) : yes + no ? VOTE.yesNo(yes, no) : VOTE.none; };
export const blank = (icon: string): HTMLElement => h('span', { class: 'blank' }, glyph(icon));

export function cellOf(file: PortalFile, view: Way, said: Marked | null, { at, icon, asks }: Shown): HTMLElement {
  const first = file.pictures[0], picture = first ? h('img', { src: addressOf(at, first, 480), alt: '', draggable: 'false', loading: 'lazy', decoding: 'async' }) : blank(icon);
  const mark = said ? seal(said) : null, votes = tallyOf(file, asks), where = whereOf(file), told: Kid = said ? h('span', { class: 'sr' }, VOTE.yourVote(said)) : null;
  if (view === 'room') return h('span', { class: 'slide' }, picture, mark, h('b', {}, [countryOf(file), file.year].filter(Boolean).join(' ')), h('span', { class: 'sr' },
    `, ${file.name}, ${votes}`), told);
  if (view === 'map') return h('span', { class: 'map-pin' }, mark, h('b', {}, file.name), h('span', { class: 'sr' }, `, ${where}, ${votes}`), told);
  if (view === 'pictures') return h('span', { class: 'shot' }, picture, mark, h('b', {}, file.name), h('small', {}, votes), told);
  const words = file.text || (file.film?.parts[0]?.text ?? ''), under = [where, file.by && FILES.by(file.by)].filter(Boolean).join(' · ');
  return h('span', { class: 'story' }, picture, h('span', {}, h('b', {}, file.name), under ? h('small', {}, under) : null, h('em', {}, words.slice(0, 170))),
    asks ? h('span', { class: 'vote-box' }, said ? h('span', { class: 'my-vote' }, seal(said), MARKED[said]) : null, h('small', {}, votes))
      : h('span', { class: said ? 'vote-box up on' : 'vote-box up', data: { vote: file.id } }, h('i', {}), h('b', {}, String(upsOf(file))), h('small', {}, said ? VOTE.upped : VOTE.up)), told);
}
