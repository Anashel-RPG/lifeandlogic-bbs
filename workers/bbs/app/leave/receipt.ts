// follows: edge, simple
// The receipt of an account that ended. Whoever has the number reads it, with no account. It fills itself while the visits go on.
import type { ReceiptView } from '../../src/shapes/leave';
import { call, troubleOf } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bands, bar, button, field, form, note, panelhead, table, values, wrong } from '../kit/controls';
import { h, on } from '../kit/dom';
import type { Screen } from '../kit/types';
import { full, number as figure, when } from '../kit/words';
import { pairs } from './pairs';
import { RECEIPT as W, STAYS, STORES, UNTIL } from './words';

const LOOK = 4_000;
const time = (at: number, words = when(at)): HTMLElement => h('time', { datetime: new Date(at).toISOString() }, words);

export const receipt: Screen = {
  kind: 'receipt', box: [180, 50, 600, 540], title: W.title, who: 'anybody',
  async fill(win) {
    let number = (win.given['number'] ?? '').trim().toUpperCase(), timer = 0, shown = '', asking = '', turn = 0;
    win.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });

    function draw(r: ReceiptView): void {
      const seen = JSON.stringify(r);
      if (seen === shown) return;
      const first = shown === '', at = win.body.scrollTop;
      shown = seen;
      const total = r.stores.reduce((sum, s) => sum + s.removed, 0), left = r.stores.reduce((sum, s) => sum + (s.left ?? 0), 0),
        waiting = r.stores.filter((s) => s.left === null).length;
      const next = Math.max(...r.stores.map((s) => s.again ?? 0)), over = r.stays.every((s) => s.what !== 'visit-list');
      bands(win, { summary: [W.order(r.stores.length), W.total(total)] });
      win.body.replaceChildren(form(panelhead('approve', W.head(r.number), W.keep),
        pairs([W.asked, time(r.asked, full(r.asked))], [W.ended, r.ended === null ? W.still : time(r.ended, full(r.ended))],
          [W.again, over ? W.done : next ? time(next, full(next)) : W.notYet], [W.left, waiting ? W.waiting(waiting) : figure(left)]),
        table(W.title, [W.store, W.removed, W.visited], r.stores.map((s) =>
          [STORES[s.store] ?? s.store, s.left ? W.some(s.removed, s.left) : figure(s.removed), s.visited === null ? W.notYet : time(s.visited)])),
        table(W.stays, [W.stays, W.until], r.stays.map((s) => [STAYS[s.what] ?? s.what, UNTIL[s.until] ?? s.until])),
        bar(button('close', W.close, { main: true }))));
      if (first) win.frame.focus({ preventScroll: true }); else win.body.scrollTop = at;
    }
    const typed = (): string => String(values(win.body)['number'] ?? '').trim().toUpperCase();
    /** No number in the link, or one that nobody has. A field that is there already keeps what was typed while the board looked. */
    function askNumber(told: string): void {
      if (win.body.querySelector('[name=number]')) { if (told && typed() === number) wrong(win.body, 'number', told); return; }
      const go = (): void => { if (!typed()) wrong(win.body, 'number', W.none); else if (typed() !== asking) { number = typed(); void look(); } };
      win.body.replaceChildren(form(panelhead('approve', W.title), field('number', W.field, number, { max: 40, required: true }),
        bar(button('close', W.close), button('open', W.open, { main: true, press: go }))));
      on(win.body.querySelector('input')!, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }, win.signal);
      if (told) wrong(win.body, 'number', told); else win.body.querySelector('input')?.focus();
    }
    async function look(): Promise<void> {
      clearTimeout(timer);
      if (!number) { askNumber(shown ? W.none : ''); return; }
      const mine = ++turn;
      asking = number;
      try {
        const r = await call('GET /api/receipts/:number', { number }, undefined, { signal: win.signal });
        if (mine !== turn) return;
        win.status('');
        draw(r);
        if (r.ended === null) timer = window.setTimeout(() => void look(), LOOK);
      } catch (e) {
        if (win.signal.aborted || mine !== turn) return;
        if (troubleOf(e)?.code === 'NOT_FOUND') { askNumber(W.none); return; }
        if (!shown) win.body.replaceChildren(form(note(W.still), bar(button('close', W.close))));
        tellTrouble(win, e);
        timer = window.setTimeout(() => void look(), LOOK);
      } finally { if (mine === turn) asking = ''; }
    }
    await look();
    return { refresh: () => look() };
  },
};
