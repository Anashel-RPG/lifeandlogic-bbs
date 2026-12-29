// follows: quiet, simple, edge
// The page that the letter opens. It gives the secret to the board, says what happens, and can always be tried again or left.
import { deviceOf } from '../../src/sign/browser';
import { ARRIVAL, CARD } from '../../src/words/join';
import { call, newId, troubleOf } from '../kit/api';
import { bar, button } from '../kit/controls';
import { h } from '../kit/dom';
import { hello, me, online } from '../kit/store';
import type { Drawn, Win } from '../kit/types';
import { boardName, enter, head, inBoth, says } from './card';
import { appIn, arrivalAfter, isForeign, toApp, type Arrival } from './rules';
import { ARRIVAL_MORE } from './words';

const WORDS = {
  app: ARRIVAL_MORE.app, other: ARRIVAL_MORE.other, working: ARRIVAL.working, slow: ARRIVAL.slow, lost: ARRIVAL.offline, silent: ARRIVAL_MORE.silent, busy: ARRIVAL_MORE.busy,
  closed: ARRIVAL.closed, over: ARRIVAL.over,
} as const satisfies Record<Arrival, unknown>;
/** Takes the secret out of the address, so a bookmark or a shared address does not keep it. This runs when the window closes or a new link is asked for. After a success, `enter` replaces the address. */
const clean = (): void => { if (location.pathname === '/sign-in') history.replaceState(null, '', '/'); };

/** `toCard` draws the card in the same window. `end` is called when the window closes. */
export function arrive(win: Win, link: string, toCard: () => void): Drawn & { end(): void } {
  const once = newId(), foreign = (): boolean => isForeign(link, me()), app = appIn(location.search, navigator.userAgent), hand = (): void => { location.href = toApp(link); };
  /** `here`: an app asked, and the person chose this browser. `before`: this browser was signed in when the link left. `agreed`: the person chose the other account. */
  let state: Arrival = app ? 'app' : foreign() ? 'other' : 'working', here = !app, before: boolean | null = null, agreed = false, going: AbortController | null = null, redraw: () => void = () => undefined;
  const main = (): void => (win.body.querySelector<HTMLElement>('.default') ?? win.body.querySelector<HTMLElement>('[data-go=cancel]'))?.focus({ preventScroll: true });
  const set = (next: Arrival): void => { if (next !== state) { state = next; redraw(); if (next !== 'working') main(); } };

  async function go(): Promise<void> {
    if (going || !here) return;
    // A link may come from someone else. Ask before switching accounts and remember consent for retries in this window.
    if (!agreed && foreign()) { set('other'); return; }
    before ??= me() !== null;
    const own = going = new AbortController();
    set('working');
    const slow = setTimeout(() => set('slow'), 4_000);
    try {
      const { next } = await call('POST /sign-in', {}, { link }, { signal: own.signal, once, through: true });
      if (own.signal.aborted) return;
      enter(next);
    } catch (e) {
      if (own.signal.aborted) return;
      const trouble = troubleOf(e);
      set(trouble ? arrivalAfter(trouble) : 'silent');
      if (!trouble) throw e;
    } finally { clearTimeout(slow); if (going === own) going = null; }
  }
  win.signal.addEventListener('abort', () => going?.abort(), { once: true });
  /** Cancel, Escape and the close box end this attempt. If the result is uncertain and the browser started signed out, try to close any session the board may have opened. */
  function end(): void {
    const half = going !== null || state === 'lost' || state === 'silent';
    going?.abort();
    going = null;
    clean();
    if (half && before === false) void call('POST /api/sign-out', {}, undefined, { through: true }).catch(() => undefined);
  }

  redraw = inBoth(win, () => says(CARD.title, { board: boardName() }), () => {
    const busy = state === 'working' || state === 'slow', again = state === 'lost' || state === 'silent' || state === 'busy', renew = state === 'over' || state === 'closed';
    const name = me()?.name ?? '', words = says(WORDS[state], { name });
    const stay = button('stay', says(ARRIVAL_MORE.stay, { name }), { main: true, press: () => void win.close() });
    // A long name takes a second line on a phone.
    Object.assign(stay.style, { whiteSpace: 'normal', overflowWrap: 'anywhere' });
    return [head('key', says(ARRIVAL_MORE.title), boardName()),
      busy ? h('div', { class: 'busy', role: 'status', data: { state: 'waiting' } }, h('i', { 'aria-hidden': 'true' }, h('b')), h('span', {}, words))
        : h('p', { class: 'note', role: 'alert', data: { state } }, words),
      state === 'app' ? bar(button('here', says(ARRIVAL_MORE.here), { press: () => { here = true; void go(); } }), button('to-app', says(ARRIVAL_MORE.toApp), { main: true, press: hand }))
      : state === 'other' ? bar(stay, button('open-other', says(ARRIVAL_MORE.open), { press: () => { agreed = true; void go(); } }))
      : bar(button('cancel', says(ARRIVAL.cancel), { press: () => void win.close() }),
        again ? button('retry', says(ARRIVAL.retry), { main: true, press: () => void go() }) : null,
        renew ? button('renew', says(ARRIVAL.renew), { main: true, press: () => { clean(); toCard(); } }) : null)];
  });
  online.watch((now) => {
    // A request that was on its way when the network fell would keep the person waiting. The same link may be sent again.
    if (!now.on && going) { going.abort(); going = null; set('lost'); } else if (now.on && state === 'lost') void go();
  }, win.signal);
  // A page that opens by its address leaves the focus on the window until the first key. Enter presses the first choice from there too.
  win.frame.addEventListener('keydown', (e) => {
    const first = e.key === 'Enter' && !e.repeat && e.target === win.frame ? win.body.querySelector<HTMLButtonElement>('.default') : null;
    if (first && !first.disabled) { e.preventDefault(); first.click(); }
  }, { signal: win.signal });
  // The session that was here ended in another tab: nobody is left to ask.
  hello.watch(() => { if (state === 'other' && !foreign()) void go(); }, win.signal);
  // The app opens by itself on the device that asked. Another device may have no app, so the person presses the button there.
  if (app && deviceOf(navigator.userAgent).endsWith(app)) hand();
  void go();
  return { end, focus: main };
}
