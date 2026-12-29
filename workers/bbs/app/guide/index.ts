// follows: simple, edge
// A book on the Desktop. The Help menu opens the same window, including on a phone.
import { h } from '../kit/dom';
import { run } from '../kit/port';
import type { Command, Screen } from '../kit/types';
import { wordOf } from '../shell/words';
import { GUIDE } from './words';
import pdf from './Life-and-Logic-BBS-User-Guide.pdf';

export const guideItem = { id: 'desk:guide', icon: 'book', cells: [wordOf('guide')] };
export const openGuide: Command = {
  name: 'open', can: (at) => at.chosen[0] === guideItem.id,
  run: (at) => void run('guide', { ...at, chosen: [] }),
};

export const guide: Screen = {
  kind: 'guide', title: wordOf('guide'), box: [128, 43, 730, 802], who: 'anybody',
  async fill(win) {
    const save = h('a', { href: pdf, download: 'Life-and-Logic-BBS-User-Guide.pdf' }, GUIDE.pdf);
    const loading = h('p', { class: 'note' }, GUIDE.opening, save);
    win.body.append(loading);
    const reader = await import('./reader').catch(() => null);
    if (win.signal.aborted) return;
    if (!reader) {
      loading.replaceChildren(GUIDE.failed, save);
      return;
    }
    return reader.read(win, save);
  },
};
