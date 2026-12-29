// follows: simple, need
// The end of a bar whose account has ended. The list of members has no line for it, so the operator types the address, and this window alone holds it.
import { call, newId, Trouble, whyOf } from '../kit/api';
import { tellTrouble, unsaved } from '../kit/ask';
import { bar, button, field, form, panelhead, values, wrong } from '../kit/controls';
import { say } from '../kit/dom';
import type { Screen } from '../kit/types';
import { faultOf, looksLikeAddress, sameAct } from './rules';
import { forgives } from './view';
import { ACT, SHORT, UNBAR as W } from './words';

const unknown = (e: unknown): void => { if (!(e instanceof Trouble && e.code === 'NOT_FOUND')) throw e; };

export const unbar: Screen = {
  kind: 'unbar', box: [260, 110, 440, 440], title: W.title, who: 'staff', fixed: true, modal: true, passing: true,
  fill(win) {
    const actOf = sameAct(newId), act = button('do-unbar', W.act, { main: true, press: () => { void go(); } });
    const inside = form(panelhead('approve', W.head, W.text), field('email', W.email, '', { type: 'email', max: 320, required: true, keyboard: 'email' }),
      field('why', ACT.why, '', { max: 500, required: true }), bar(button('close', W.close), act));
    let doing = false;
    async function go(): Promise<void> {
      const v = values(inside), email = String(v['email']).trim(), why = String(v['why']).trim(), good = looksLikeAddress(email), fault = faultOf(why, W.needWhy, SHORT.words);
      wrong(inside, 'why', fault);
      wrong(inside, 'email', good ? '' : W.needEmail);
      if (!good || fault || doing) return;
      doing = act.disabled = true;
      win.status(ACT.doing);
      try {
        await call('POST /api/ops/barred', {}, { email, why }, { signal: win.signal, once: actOf({ email, why }) }).catch(unknown);
        // The same words either way: this window never says whether the address was known.
        for (const entry of inside.querySelectorAll('input')) entry.value = '';
        win.status(W.done);
        say(W.done);
        // On no button: a second press of Enter would send the empty fields.
        win.frame.focus({ preventScroll: true });
      } catch (e) {
        if (whyOf(e) === 'email') { win.status(''); wrong(inside, 'email', W.needEmail); } else tellTrouble(win, e);
      } finally { doing = act.disabled = false; }
    }
    forgives(inside, win.signal);
    win.body.replaceChildren(inside);
    return { leaving: unsaved(win).leaving, focus: () => inside.querySelector<HTMLInputElement>('[name=email]')?.focus() };
  },
};
