// follows: simple, quiet
// The first page. The picture and the main button let a guest in, three small Desktops change the look at once, and « Connect… » opens the card.
import coast from '../../art/splash/harbour.webp';
import mark from '../../art/mark-32.png';
import { LOOKS, type Look } from '../../src/shapes/base';
import { CARD } from '../../src/words/join';
import { button } from '../kit/controls';
import { h, replace } from '../kit/dom';
import { changeSettings, hello, settings, tree } from '../kit/store';
import type { Screen } from '../kit/types';
import { boardName, lang, says } from './card';
import { SPLASH } from './words';

const NAMES: Readonly<Record<Look, string>> = { stripes: 'Stripes', office: 'Office', early: 'Early' };
/** One look as a small Desktop with its window. The chosen one has a mark: its colour alone would not say it to everybody. */
const small = (look: Look, chosen: boolean): HTMLElement => h('button', { type: 'button', class: 'theme', 'aria-pressed': String(chosen), data: { go: 'theme', item: `theme-${look}`, look },
  on: { click: (e) => { e.stopPropagation(); void changeSettings({ look }); } } },
h('span', { class: 'tiny', 'aria-hidden': 'true' }, h('i', {}, h('u', {}))), h('span', {}, NAMES[look]));

export const splash: Screen = {
  kind: 'splash', box: [174, 37, 612, 600], title: () => boardName(), who: 'anybody', passing: true,
  fill(win) {
    const name = boardName(), cut = name.lastIndexOf(' '), foot = h('div', { class: 'connection', style: { flexWrap: 'wrap' } });
    const sky = h('button', { type: 'button', class: 'flat sky', data: { go: 'guest' } }, h('img', { class: 'coast', src: coast, alt: '', draggable: 'false' }),
      h('span', { class: 'wordmark', 'aria-hidden': 'true' }, h('b', {}, cut > 0 ? name.slice(0, cut) : name), cut > 0 ? h('small', {}, name.slice(cut + 1)) : null));
    const themes = h('div', { class: 'themes', role: 'group' });
    const draw = (): void => {
      win.body.lang = lang.get();
      sky.setAttribute('aria-label', `${says(CARD.guest)} (${says(SPLASH.art)})`);
      themes.setAttribute('aria-label', says(SPLASH.theme));
      replace(themes, [h('b', { data: { item: 'theme' } }, says(SPLASH.theme)), ...LOOKS.map((look) => small(look, look === settings().look))]);
      replace(foot, [h('img', { src: mark, alt: '', data: { item: 'mark' } }),
        h('span', { class: 'grow', data: { item: 'line' } }, (hello.get()?.board.signUps !== false && tree.get()?.dress?.words) || says(hello.get()?.board.signUps === false ? SPLASH.closed : SPLASH.open)),
        // The two buttons stay together. On a phone they go under the sentence.
        h('span', { style: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '9px', marginLeft: 'auto' } },
          button('login', says(SPLASH.connect), { data: { item: 'login' } }), button('guest', says(CARD.guest), { main: true, data: { item: 'guest' } }))]);
    };
    draw();
    lang.watch(draw, win.signal);
    hello.watch(draw, win.signal);
    tree.watch(draw, win.signal);
    win.body.append(h('div', { class: 'splash' }, sky, themes, foot));
    // The window holds the focus, as in every look. Enter does what the framed button does.
    win.frame.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target === win.frame && !e.repeat) { e.preventDefault(); foot.querySelector<HTMLElement>('.default')?.click(); }
    }, { signal: win.signal });
    return { focus: () => win.frame.focus({ preventScroll: true }) };
  },
};
