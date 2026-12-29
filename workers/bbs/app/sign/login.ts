// follows: quiet, simple, edge
// The card. It asks for an address, and a letter brings the link. The same window shows what happens when the letter's link opens the page.
import type { Hello } from '../../src/shapes/sign';
import { CARD, joinError } from '../../src/words/join';
import { LINES } from '../../src/words/pages';
import { newId, troubleOf } from '../kit/api';
import { bar, button, field, values, wrong } from '../kit/controls';
import { h } from '../kit/dom';
import { windows } from '../kit/port';
import { hello, online } from '../kit/store';
import type { Drawn, Screen, Win } from '../kit/types';
import { arrive } from './arrival';
import { askLetter, boardName, head, inBoth, lang, lastAsked, line, paper, refusal, says, turnTo, type Line } from './card';
import { isEmail, secretIn } from './rules';
import { CARD_MORE } from './words';

const secret = (): string => secretIn(location.pathname, location.hash);

function card(win: Win): Drawn {
  const next = win.given['next'] ?? '';
  let mine: Line, going: AbortController | null = null, waits = false, once = newId(), tried = '';
  const first = win.given['email'] === 'again' ? lastAsked()?.email ?? '' : '';
  const calm = (): string => says(hello.get()?.board.signUps === false ? LINES.signUpsClosed : CARD.fresh) + (next ? ` ${says(CARD_MORE.back)}` : '');
  const stop = (): void => { going?.abort(); going = null; waits = false; };

  function wait(): void { stop(); waits = true; mine.say(says(CARD_MORE.cut), 'offline', says(CARD_MORE.offline)); }

  async function send(): Promise<void> {
    if (going) return;
    const email = String(values(win.body)['email'] ?? '').trim();
    wrong(win.body, 'email', isEmail(email) ? '' : joinError('email', lang.get()));
    if (!isEmail(email)) { mine.say(''); return; }
    // The same address keeps the same id, so a lost answer never makes two letters.
    if (email !== tried) { once = newId(); tried = email; }
    const own = going = new AbortController();
    waits = false;
    mine.say(says(CARD_MORE.sending), 'waiting', says(CARD_MORE.waiting));
    const slow = setTimeout(() => mine.say(says(CARD_MORE.slow), 'waiting', says(CARD_MORE.waiting)), 4_000);
    try {
      await askLetter(email, next, { signal: own.signal, once });
      if (going === own) await turnTo(win, 'sent');
    } catch (e) {
      const trouble = troubleOf(e);
      if (own.signal.aborted) return;
      if (!trouble) { mine.say(joinError('else', lang.get())); throw e; }
      if (trouble.kind === 'offline') { wait(); return; }
      if (trouble.code !== 'TIMEOUT') once = newId();
      if (trouble.code === 'BAD_REQUEST') { mine.say(''); wrong(win.body, 'email', joinError('email', lang.get())); return; }
      mine.say(refusal(e));
    } finally { clearTimeout(slow); if (going === own) going = null; }
  }
  function cancel(): void {
    if (!going && !waits) { void win.close(); return; }
    stop();
    mine.say(says(CARD_MORE.stopped));
  }

  inBoth(win, () => says(CARD.title, { board: boardName() }), () => {
    // A change of language during a request leaves the request alone, and the line says the state again.
    mine = line(calm());
    if (going) mine.say(says(CARD_MORE.sending), 'waiting', says(CARD_MORE.waiting)); else if (waits) mine.say(says(CARD_MORE.cut), 'offline', says(CARD_MORE.offline));
    return [head('key', says(CARD_MORE.head), boardName()),
      field('email', says(CARD.email), first, { type: 'email', max: 254, required: true, auto: 'email', keyboard: 'email' }),
      h('p', {}, says(CARD.lead)), mine.node,
      h('p', {}, says(CARD.noPassword), ' ', paper('terms', CARD.terms), ' · ', paper('privacy', CARD.privacy)),
      bar(button('guest', says(CARD.guest)), button('cancel', says(CARD.cancel), { press: cancel }), button('send-link', says(CARD.send), { main: true, press: () => void send() }))];
  });
  // The network fell under a request, or is back: the request that waited leaves by itself.
  online.watch((now) => { if (!now.on && going) wait(); else if (now.on && waits) void send(); }, win.signal);
  win.signal.addEventListener('abort', stop, { once: true });
  return { focus() { const input = win.body.querySelector<HTMLInputElement>('[name=email]'); input?.focus({ preventScroll: true }); if (first && input?.value === first) input.select(); } };
}

export const login: Screen = {
  kind: 'login', box: [220, 230, 520, 347], title: () => says(CARD.title, { board: boardName() }), who: 'anybody', passing: true,
  fill(win) {
    let shown = '';
    const drawn: { now: Drawn & { end?(): void } } = { now: {} };
    /** The part of the window that is drawn now. The other one ends with its own signal. */
    let part = new AbortController();
    const show = (kind: 'card' | 'arrival'): void => {
      part.abort();
      part = new AbortController();
      const inner: Win = { ...win, signal: part.signal };
      shown = secret();
      drawn.now = kind === 'arrival' ? arrive(inner, shown, () => { show('card'); drawn.now.focus?.(); }) : card(inner);
    };
    // The same letter opened again in this tab changes the address and loads nothing.
    const moved = (): void => { const now = secret(); if (now) { show('arrival'); win.front(); } };
    window.addEventListener('hashchange', moved, { signal: win.signal });
    window.addEventListener('popstate', () => { if (secret() === shown) moved(); }, { signal: win.signal });
    win.signal.addEventListener('abort', () => { drawn.now.end?.(); part.abort(); }, { once: true });
    show(secret() ? 'arrival' : 'card');
    return { focus: () => drawn.now.focus?.() };
  },
};

/** The windows of the sign-in. A guest who has another one open goes back to it. */
const CARDS = new Set(['splash', 'login', 'sent']);
export async function asGuest(show: () => unknown): Promise<void> {
  if (!windows().some((w) => !CARDS.has(w.kind))) await show();
  for (const w of windows()) if (CARDS.has(w.kind)) await w.close();
}
export const isVisitor = (now: Hello | null): boolean => now !== null && now.me === null;
