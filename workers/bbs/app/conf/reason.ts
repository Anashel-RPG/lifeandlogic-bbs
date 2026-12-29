// follows: simple, door
// The reason of a refusal or of a removal. The author reads it, and the log keeps it.
import { call } from '../kit/api';
import { tellTrouble, unsaved } from '../kit/ask';
import { bar, button, field, form, note, values, wrong } from '../kit/controls';
import { say } from '../kit/dom';
import type { Drawn, Screen, Win } from '../kit/types';
import { count } from '../kit/words';
import { changed, decided, rowOf } from './known';
import { LIST, POST, REASON } from './words';

const MOST = 300;
function fill(win: Win): Drawn {
  const id = win.given['id'] ?? '', all = (win.given['n'] ?? '').split(',').map(Number).filter(Boolean), refuses = win.given['act'] === 'refuse';
  const what = all.length === 1 ? `“${rowOf(id, all[0]!)?.subject || LIST.untitled}”` : REASON.several(all.length);
  let sending = false;
  async function send(): Promise<void> {
    const why = String(values(win.body)['why'] ?? '').trim();
    if (sending) return;
    if (!why) { wrong(win.body, 'why', REASON.needed); return; }
    wrong(win.body, 'why', '');
    sending = true; main.disabled = true;
    try {
      while (all.length) {
        const n = all[0]!;
        if (refuses) {
          await call('POST /api/conferences/:id/decide', { id }, { n, yes: false, why });
          decided.set({ conference: id, n, how: { state: 'refused', why } });
        } else await call('POST /api/conferences/:id/remove', { id }, { n, why });
        // What is done stays done: a second try goes on with the others.
        all.shift();
      }
      say(refuses ? POST.sentBack : POST.gone);
      await typed.close();
    } catch (e) { tellTrouble(win, e); } finally { sending = false; main.disabled = false; changed(id); }
  }
  const main = button('confirm', refuses ? REASON.refuseIt : REASON.removeIt, { main: true, press: () => void send() });
  win.title(refuses ? REASON.refuse : REASON.remove);
  win.body.append(form(note(what), field('why', REASON.label, '', { max: MOST, hint: refuses ? REASON.refuseHint : REASON.removeHint, required: true }), bar(button('close', REASON.cancel), main)));
  const typed = unsaved(win);
  return { leaving: typed.leaving, focus: () => win.body.querySelector('input')?.focus() };
}
export const reason: Screen = { kind: 'reason', box: [262, 206, 430, 262], title: REASON.label, fixed: true, modal: true, passing: true, fill };
