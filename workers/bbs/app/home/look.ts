// follows: simple
// What a BBS looks like, typed at the left and shown at the right as it changes. The window that makes one and the window that customizes one share it.
import type { Art, Theme } from '../../src/shapes/home';
import { arrived } from '../files/arrive';
import { begin, goingOf, stop } from '../files/uploads';
import { area, button, field, values } from '../kit/controls';
import { h, on, say, type Kid } from '../kit/dom';
import { glyph } from '../kit/icons';
import type { Win } from '../kit/types';
import { cutPicture } from './cut';
import { pickIcon } from './pick';
import { arts, poster, scene, swatches, type Look } from './poster';
import { MAKE } from './words';

const PICTURES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
/** `picture`: the number of a new one, null when the one of before goes, undefined when nothing changes. `ready` waits for a new one, and says what became of it. */
export interface LookForm {
  readonly node: HTMLElement; read(): Look; readonly icon: () => string; readonly picture: () => string | null | undefined; ready(): Promise<boolean>;
  /** It is saved: the BBS holds it now. */
  kept(): void;
}
/** `was`: the address of the picture that the BBS has now. */
export function lookForm(win: Win, first: Look, more: Kid = null, was: string | null = null): LookForm {
  let icon = first.icon, picture: string | null | undefined, src = was, turn = 0;
  const shown = h('span', {}, glyph(icon)), copy = h('div', { 'aria-hidden': 'true' });
  const choose = button('pick-icon', MAKE.pick, { press: () => void pickIcon(icon, choose).then((next) => { if (next && !win.signal.aborted) { icon = next; shown.replaceChildren(glyph(icon)); draw(); } }) });
  const left = h('div', {}, field('name', MAKE.name, first.name, { max: 60, required: true }), area('about', MAKE.about, first.about, { max: 400 }),
    h('div', { class: 'home-icon' }, h('span', {}, MAKE.icon), shown, choose), more);
  const input = h('input', { type: 'file', name: 'file', accept: PICTURES.join(',') }), drawn = arts(MAKE.art, first.art);
  const take = button('remove-picture', MAKE.remove, { press: () => { drop(); picture = was ? null : undefined; src = null; draw(); input.focus(); } });
  const pictures = h('div', { class: 'bar start home-picture' }, h('span', {}, MAKE.picture), h('label', { class: 'file-action' }, MAKE.choose, input), take);
  const node = h('div', { class: 'home-look' }, left, h('div', {}, copy, pictures, swatches(MAKE.theme, first.theme), drawn));
  function read(): Look {
    const got = values(node);
    return { name: String(got['name'] ?? '').trim(), about: String(got['about'] ?? '').trim(), icon, theme: got['theme'] as Theme, art: got['art'] as Art };
  }
  function draw(): void {
    const now = read(), name = now.name || MAKE.yours;
    // The poster has a drawing to choose. A picture takes its whole place.
    drawn.hidden = src !== null; take.hidden = src === null;
    copy.replaceChildren(src === null ? poster({ ...now, name }) : scene(src));
  }
  /** The picture that was chosen here and not saved: nothing holds it any more. */
  function drop(): void { turn++; if (typeof picture === 'string') stop(picture); if (src?.startsWith('blob:')) URL.revokeObjectURL(src); picture = undefined; }
  function fails(why: string): false { drop(); src = was; draw(); win.status(why); say(why); return false; }
  on(input, 'change', (e) => {
    e.stopPropagation();
    const file = input.files?.[0]; input.value = '';
    if (!file) return;
    if (!PICTURES.includes(file.type)) { win.status(MAKE.type); say(MAKE.type); return; }
    drop();
    const mine = turn;
    win.status(MAKE.cutting);
    void cutPicture(file).then((small) => { if (mine !== turn || win.signal.aborted) return; picture = begin(small); src = URL.createObjectURL(small); draw(); win.status(''); },
      () => { if (mine === turn && !win.signal.aborted) fails(MAKE.type); });
  }, win.signal);
  /** A refusal is said, and the picture of before comes back. */
  async function ready(): Promise<boolean> {
    if (typeof picture !== 'string') return true;
    const id = picture;
    if (goingOf(id)?.state !== 'ready') win.status(MAKE.sending);
    const now = await arrived(id, win.signal);
    if (win.signal.aborted || picture !== id) return false;
    if (now?.state !== 'ready') return fails(now?.why || MAKE.lost);
    win.status('');
    return true;
  }
  win.signal.addEventListener('abort', drop, { once: true });
  on(node, 'input', draw, win.signal);
  on(node, 'change', draw, win.signal);
  draw();
  return { node, read, icon: () => icon, picture: () => picture, ready, kept: () => { picture = undefined; } };
}
