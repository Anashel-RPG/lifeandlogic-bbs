// follows: quiet, simple
// The other side of the card: where to look, another address, and a new letter when its time has come. It never shows the link, and it says the same words for every address.
import { appOf } from '../../src/sign/browser';
import { CARD, joinError, SENT } from '../../src/words/join';
import { newId, troubleOf } from '../kit/api';
import { bar, button } from '../kit/controls';
import { h, say } from '../kit/dom';
import { open } from '../kit/port';
import { hello } from '../kit/store';
import type { Screen } from '../kit/types';
import { askLetter, boardName, cameIn, enter, head, inBoth, lang, lastAsked, line, refusal, says, turnTo, type Line } from './card';
import { leftUntil, secretIn } from './rules';
import { CARD_MORE, SENT_MORE } from './words';

export const sent: Screen = {
  kind: 'sent', box: [220, 230, 520, 347], title: () => says(CARD.title, { board: boardName() }), who: 'anybody', passing: true,
  fill(win) {
    let asked = lastAsked();
    if (!asked) { queueMicrotask(() => void win.close().then(() => open('login'))); return; }
    const open_ = hello.get()?.board.signUps !== false, last = h('p', {}), again = button('again', '', { press: () => void more() });
    let mine: Line, going = false, once = newId(), told: 'asked' | 'more' = 'asked';
    const card = (): Promise<void> => turnTo(win, 'login', { ...(asked!.next ? { next: asked!.next } : {}), email: 'again' });
    const lead = (): string => says(!open_ ? SENT_MORE.asked : told === 'more' ? SENT_MORE.more : SENT.lead, { email: asked!.email });

    /** Written each second for the eyes. The hour of the board counts, whatever the clock of this computer says. The end of the wait is read aloud once. */
    function tick(): void {
      const left = leftUntil(asked!, Date.now()), was = again.disabled;
      const words = left ? says(SENT_MORE.wait, { left: lang.get() === 'ko' ? `${left.n}${left.unit === 's' ? '초' : '분'}` : `${left.n}\u00a0${left.unit}` }) : says(SENT_MORE.now);
      if (last.textContent !== words) last.textContent = words;
      again.disabled = left !== null || going;
      if (was && !again.disabled) say(words);
    }
    async function more(): Promise<void> {
      if (going) return;
      going = true;
      tick();
      mine.say(says(CARD_MORE.sending), 'waiting', says(CARD_MORE.waiting));
      try {
        asked = await askLetter(asked!.email, asked!.next, { signal: win.signal, once });
        once = newId();
        told = 'more';
        mine.say(lead());
      } catch (e) {
        if (win.signal.aborted) return;
        const trouble = troubleOf(e);
        if (trouble && trouble.kind !== 'offline' && trouble.code !== 'TIMEOUT') once = newId();
        if (trouble?.kind === 'offline') mine.say(joinError('offline', lang.get()), 'offline', says(CARD_MORE.offline));
        else mine.say(refusal(e));
        if (!trouble) throw e;
      } finally { going = false; if (!win.signal.aborted) tick(); }
    }

    inBoth(win, () => says(CARD.title, { board: boardName() }), () => {
      mine = line(lead());
      again.textContent = says(SENT.again);
      return [head('magic-email', says(SENT.title), boardName()), mine.node, h('p', {}, says(appOf(navigator.userAgent) ? SENT_MORE.app : SENT.keep), ' ', says(SENT.spam)), open_ ? null : h('p', {}, says(SENT_MORE.closed)), last,
        bar(button('another', says(SENT.other), { press: () => void card() }), again)];
    }, tick);
    const beat = setInterval(tick, 1_000);
    win.signal.addEventListener('abort', () => clearInterval(beat), { once: true });
    // The link was put in this same tab. The address changes and nothing loads: the card opens, and reads it there.
    window.addEventListener('hashchange', () => { if (secretIn(location.pathname, location.hash)) void card(); }, { signal: win.signal });
    // The letter was opened in another tab: this one comes in too, when somebody looks at it again.
    const look = async (): Promise<void> => { if (document.visibilityState === 'visible' && await cameIn(win.signal)) enter(asked!.next); };
    document.addEventListener('visibilitychange', () => void look(), { signal: win.signal });
    return { focus: () => win.frame.focus({ preventScroll: true }) };
  },
};
