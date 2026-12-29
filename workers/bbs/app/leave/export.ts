// follows: edge, need, simple
// The copy of the account: asked for once, watched while it is made, then downloaded. The window can close meanwhile.
import type { Export } from '../../src/shapes/leave';
import { call, isOff, whyOf } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bar, button, form, note, panelhead } from '../kit/controls';
import { h, say } from '../kit/dom';
import type { Screen, Win } from '../kit/types';
import { full, size } from '../kit/words';
import { pairs } from './pairs';
import { recent, renew } from './recent';
import { COPY as W } from './words';

/** The line of the member says when the state changes. This is for a line that fell. */
const LOOK = 4_000;

/** The browser asks for the file itself, so a large one never stands in the memory of the page. */
function save(path: string): void {
  const link = h('a', { href: path, download: '', hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
}

export const copy: Screen = {
  kind: 'export', box: [230, 96, 500, 330], title: W.title,
  async fill(win: Win) {
    let shown = '', timer = 0, asking = false;
    const later = (): void => { clearTimeout(timer); if (!win.signal.aborted) timer = window.setTimeout(() => void look(), LOOK); };
    win.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });

    function draw(now: Export): void {
      if (now.state === 'making') later(); else clearTimeout(timer);
      const seen = JSON.stringify(now);
      if (seen === shown) return;
      const first = shown === '', had = win.body.contains(document.activeElement);
      shown = seen;
      const close = button('close', W.close), head = panelhead('floppy', W.head, W.what);
      if (now.state === 'ready') {
        const get = button('download', W.download, { main: true, press: () => { if (recent()) save(now.path!); else renew(win, 'export'); } });
        win.body.replaceChildren(form(head, h('p', { role: 'status' }, W.ready), pairs([W.made, full(now.at!)], [W.size, size(now.size!)], [W.until, full(now.until!)]),
          bar(close, button('new-copy', W.again, { press: () => void start() }), get)));
        if (!first) { say(W.ready); if (had) get.focus(); }
      } else if (now.state === 'making') {
        win.body.replaceChildren(form(head, h('div', { class: 'busy', role: 'status' }, h('i', {}, h('b', {})), h('span', {}, W.making)), note(W.wait),
          bar(h('button', { type: 'button', class: 'default', data: { go: 'close' } }, W.close))));
        if (had) win.body.querySelector<HTMLElement>('button')?.focus();
      } else {
        win.body.replaceChildren(form(head, now.state === 'failed' ? h('p', { role: 'alert' }, W.failed) : null, bar(close, button('make-copy', W.make, { main: true, press: () => void start() }))));
      }
    }
    async function start(): Promise<void> {
      if (asking) return;
      asking = true;
      win.status('');
      try { draw(await call('POST /api/export', {}, undefined, { signal: win.signal })); } catch (e) { tellTrouble(win, e); } finally { asking = false; }
    }
    async function look(): Promise<void> {
      try { draw(await call('GET /api/export', {}, undefined, { signal: win.signal })); win.status(''); } catch (e) {
        if (win.signal.aborted) return;
        if (!shown) draw({ state: 'none', at: null, size: null, until: null, path: null });
        if (!isOff(e) || whyOf(e)) tellTrouble(win, e); else win.status('');
        later();
      }
    }
    await look();
    return { wants: ['export'], refresh: () => look(), focus: () => win.body.querySelector<HTMLElement>('.default')?.focus({ preventScroll: true }) };
  },
};
