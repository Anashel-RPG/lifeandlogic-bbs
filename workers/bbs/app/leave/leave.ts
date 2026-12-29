// follows: door, need, quiet
// The end of the account, in two steps: what goes, what stays and the copy first, then the name of the account, typed whole. Nothing happens before that.
import { ending, startPage } from '../kit/again';
import { call, newId, whyOf } from '../kit/api';
import { tellTrouble } from '../kit/ask';
import { bar, button, field, form, panelhead, values, wrong } from '../kit/controls';
import { h } from '../kit/dom';
import { leaveDevice } from '../kit/offline';
import { me } from '../kit/store';
import type { Screen } from '../kit/types';
import { recent, renew } from './recent';
import { LEAVE as W } from './words';

const plain = (text: string): string => text.normalize('NFC').trim();
const list = (label: string, rows: readonly string[]): HTMLElement => h('fieldset', { class: 'group' }, h('legend', {}, label), h('ul', {}, rows.map((row) => h('li', {}, row))));

export const leave: Screen = {
  kind: 'leave', box: [220, 60, 520, 530], title: W.title, passing: true,
  fill(win) {
    const once = newId();
    let working = false, step: 'first' | 'sure' = 'first';
    const main = (): void => win.body.querySelector<HTMLElement>('[name=sure],.default')?.focus({ preventScroll: true });

    function first(): void {
      step = 'first';
      win.status('');
      win.body.replaceChildren(form(panelhead('door', W.head, W.offer), list(W.goes, W.gone), list(W.stays, W.kept),
        bar(button('close', W.cancel), button('export', W.copy), button('leave', W.next, { main: true, press: () => { if (recent()) sure(); else renew(win, 'leave'); } }))));
      main();
    }
    function sure(): void {
      const name = me()?.name ?? '';
      step = 'sure';
      const act = button('leave', W.act, { main: true, press: () => void go() }), back = button('back', W.back, { press: first });
      win.body.replaceChildren(form(panelhead('door', W.last, W.ask(name)), field('sure', W.sure, '', { max: 200, required: true }), bar(back, act)));
      main();
      async function go(): Promise<void> {
        const typed = plain(String(values(win.body)['sure'] ?? ''));
        if (working) return;
        if (typed !== plain(name)) { wrong(win.body, 'sure', W.wrong(name)); return; }
        wrong(win.body, 'sure', '');
        working = act.disabled = back.disabled = true;
        win.status(W.working);
        try {
          // The window closes before the answer: the board ends this session as it begins. The page that starts again shows the number, and holds nothing of the account.
          await ending(async () => {
            const { number } = await call('POST /api/leave', {}, { sure: typed }, { once, through: true });
            await leaveDevice();
            startPage(`/#${new URLSearchParams({ open: 'receipt', number }).toString()}`);
          });
        } catch (e) {
          working = act.disabled = back.disabled = false;
          if (win.signal.aborted) return;
          win.status('');
          if (whyOf(e) === 'recent') { first(); renew(win, 'leave'); } else if (whyOf(e) === 'sure') wrong(win.body, 'sure', W.wrong(name)); else tellTrouble(win, e);
        }
      }
    }
    first();
    return { focus: main, leaving: () => !working || step !== 'sure' };
  },
};
