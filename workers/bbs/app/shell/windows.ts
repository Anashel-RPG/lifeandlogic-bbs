// follows: simple
// The windows: they open, come to the front, and close. A window that is already there is never drawn twice.
import { isInside, placeOf } from '../kit/homes';
import { say } from '../kit/dom';
import { follow } from '../kit/lines';
import type { Drawn, Given, Rect, Screen, Win } from '../kit/types';
import { dress, makeFrame, placed, titleOf, writeStatus, writeTitle } from './frame';
import { apart, beside, inside, isRect, keyOf, sameGiven, shelf, splitAt, whole } from './rules';
import { S, area, byKey, forFinger, frontOne, isMember, isStaff, isZoomed, onShell, tellShell, type Open } from './state';
import { SAY } from './words';

/** What was kept of a window: its place, and how it was. */
export interface Kept { readonly rect?: Rect; readonly zoomed?: boolean; readonly small?: boolean; readonly split?: number }
interface How { readonly from?: Element | null; /** A reload brings it back: no focus and no word for each one. */ readonly quiet?: boolean }

let keptOf: (key: string, kind: string) => Kept | null = () => null;
export const useKept = (read: typeof keptOf): void => { keptOf = read; };
/** Asked when somebody without an account opens a window for members. */
let askSignIn: (kind: string, given: Given) => void = () => {};
export const useSignIn = (ask: typeof askSignIn): void => { askSignIn = ask; };

const minimized: [number, number] = [240, 28];
export const boxOf = (screen: Screen): Rect => (typeof screen.box === 'function' ? screen.box(S.look) : screen.box);
/** A suspended person keeps these two doors: their copy, and the end of their account. */
const STAYS = new Set(['export', 'leave']);
export const staysOpen = (kind: string): boolean => S.hello?.me?.standing === 'suspended' && STAYS.has(kind);
/** The page that was open when the suspension came has no session: there, the two doors ask for the sign-in first. */
export const mayOpen = (screen: Screen): boolean => screen.who === 'anybody'
  || (screen.who === 'staff' ? isStaff() : isMember() || (staysOpen(screen.kind) && S.hello?.me?.session !== ''));

// ── The place on the screen ──
/** Writes where a window is. On a phone the style sheet gives it the whole screen. */
export function put(o: Open): void {
  o.frame.classList.toggle('zoomed', isZoomed(o) && !o.small);
  o.frame.classList.toggle('small', o.small);
  o.frame.classList.toggle('shaded', o.shaded);
  if (S.size === 'phone') return;
  const room = area();
  if (o.small) { const size: [number, number] = [minimized[0], Math.max(minimized[1], forFinger() ? 52 : 0)];
    placed(o.frame, shelf(S.windows.filter((w) => w !== o && w.small).map(rectNow), room, size)); return; }
  placed(o.frame, isZoomed(o) ? whole(room) : inside(o.card ? [o.rect[0], o.rect[1], ...o.card] : o.rect, room));
}
const rectNow = (o: Open): Rect => { const s = o.frame.style; return [parseFloat(s.left), parseFloat(s.top), parseFloat(s.width), parseFloat(s.height)]; };
export const putAll = (): void => { for (const o of S.windows) if (!o.small) put(o); for (const o of S.windows) if (o.small) put(o); };

/** A list that is still on its way is shorter than what will stand there. The window is measured once it came, or after two seconds. */
function wholeOf(o: Open): Promise<void> {
  const waits = (): boolean => o.body.querySelector('.busy,[aria-busy=true]') !== null;
  if (!waits()) return Promise.resolve();
  return new Promise((done) => {
    const end = (): void => { eye.disconnect(); clearTimeout(late); done(); }, eye = new MutationObserver(() => { if (!waits()) end(); }), late = setTimeout(end, 2_000);
    eye.observe(o.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy', 'class'] });
    o.life.signal.addEventListener('abort', end, { once: true });
  });
}
/** The controls for a finger are taller than those of the model, and a sentence that refuses what was typed takes its own room. Both push the last button of a form out of sight. */
const tall = (o: Open): boolean => o.body.querySelector(forFinger() ? '.form' : '.form .wrong') !== null;
/** A window whose content is a little too large grows, three times at most, as in the model. A tall form grows until its last button shows, or until the screen ends. */
export function settle(o: Open): void {
  if (S.size === 'phone' || o.zoomed || o.shaded || o.small || o.card || !o.fresh || !o.frame.isConnected) return;
  const most = tall(o) ? S.stage.clientHeight : 32;
  for (let i = 0; i < 3; i++) {
    const across = o.body.scrollWidth - o.body.clientWidth, down = o.body.scrollHeight - o.body.clientHeight;
    const wide = across > 0 && across <= 32 ? across + 4 : 0, high = down > 0 && down <= most ? down + 4 : 0;
    if (!wide && !high) return;
    o.rect = inside([o.rect[0], o.rect[1], o.rect[2] + wide, o.rect[3] + high], area());
    put(o);
  }
}
/** A card is as high as its picture, whole and with nothing around it, and what stands under it. */
function fitCard(o: Open): void {
  const art = o.body.querySelector<HTMLElement>('[data-ratio]');
  if (!o.card || !art || S.size === 'phone' || o.shaded || o.small) return;
  o.card = [o.card[0], Math.round(o.frame.offsetHeight - art.offsetHeight + art.offsetWidth / Number(art.dataset['ratio']))];
  put(o);
}
/** The list under the icons shows this much of itself, and scrolls. */
const LISTED = 126;
/** As high as the icons, with the first lines of the list under them. A window that somebody resized since it opened keeps that size. */
export function snug(o: Open): void {
  if (S.size === 'phone' || o.zoomed || o.shaded || o.small || !o.fresh || !o.screen.snug?.(o.given)) return;
  const grid = o.body.querySelector<HTMLElement>('.grid'), last = grid?.lastElementChild, line = grid?.nextElementSibling;
  if (!grid || !last) return;
  // Twice: the bar that a short window gives to its icons makes them narrower, and a long name then takes another line.
  for (let turn = 0; turn < 2; turn++) {
    const icons = last.getBoundingClientRect().bottom - grid.getBoundingClientRect().top + grid.scrollTop + parseFloat(getComputedStyle(grid).paddingBottom);
    const under = line instanceof HTMLElement && line.matches('.divider') && !line.hidden ? line.offsetHeight + LISTED : 0;
    o.rect = inside([o.rect[0], o.rect[1], o.rect[2], Math.ceil(o.frame.offsetHeight - o.body.clientHeight + icons + under)], area());
    put(o);
  }
}
/** A form becomes longer after it is drawn, with a sentence that comes or with its second page. The window of a tall one follows it, until somebody gives it a size. */
function grows(o: Open): void {
  const eye = new MutationObserver(() => { if (tall(o)) settle(o); });
  eye.observe(o.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  o.life.signal.addEventListener('abort', () => eye.disconnect(), { once: true });
}
/** The height of the icons above the divider. The screen draws both, and its list may be drawn again. */
export function putSplit(o: Open): void {
  const grid = o.body.querySelector<HTMLElement>('.grid:has(+ .divider)'), line = grid?.nextElementSibling;
  if (!grid || !line || S.size === 'phone') { if (grid) Object.assign(grid.style, { height: '', overflow: '' }); return; }
  Object.assign(grid.style, o.split === null ? { height: '', overflow: '' } : { height: `${splitAt(o.split, o.frame.offsetHeight)}px`, overflow: 'auto' });
}

/** What a screen reader says of the divider. */
export function valueOf(o: Open): void {
  const line = o.body.querySelector<HTMLElement>('.grid + .divider');
  if (!line) return;
  const now = (line.previousElementSibling as HTMLElement).offsetHeight, most = Math.max(52, o.frame.offsetHeight - 168);
  for (const [name, value] of [['role', 'separator'], ['tabindex', '0'], ['aria-orientation', 'horizontal'], ['aria-label', SAY.divider], ['aria-valuemin', '52'],
    ['aria-valuemax', String(Math.max(most, now))], ['aria-valuenow', String(now)]] as const) line.setAttribute(name, value);
}

// ── The front ──
export function toFront(o: Open, how: { focus?: boolean } = {}): void {
  if (!S.windows.includes(o)) return;
  const was = frontOne();
  S.windows = [...S.windows.filter((w) => w !== o), o];
  const modal = S.windows.filter((w) => w.screen.modal);
  if (modal.length && !o.screen.modal) S.windows = [...S.windows.filter((w) => !w.screen.modal), ...modal];
  rank();
  if (how.focus) focusIn(o);
  if (was !== frontOne()) tellShell('windows');
}
function rank(): void {
  const top = frontOne(), held = top?.screen.modal === true;
  let veil = S.layer.querySelector<HTMLElement>(':scope > .veil');
  if (held && !veil) { veil = document.createElement('div'); veil.className = 'veil'; }
  if (held) top.frame.before(veil!); else veil?.remove();
  S.windows.forEach((o, i) => {
    o.frame.style.zIndex = String(o.screen.modal ? 9001 + i : i + 1);
    o.frame.classList.toggle('active', o === top);
    // On a phone and under a question, the windows behind can be neither read nor reached.
    o.frame.inert = o !== top && (held || S.size === 'phone');
  });
}
export const ranks = rank;
/** The Desktop is larger than most windows. None of them stands wholly behind it, where nobody would find it. A place that a person chose changes only then. */
function besideDesktop(): void {
  const at = S.windows.findIndex((o) => o.kind === 'desktop'), room = area(), over: Rect[] = [];
  if (S.size === 'phone' || at < 1 || S.windows[at]!.small) return;
  for (const o of S.windows.slice(0, at + 1).reverse()) {
    if (o.small) continue;
    const [left, top, width, height] = isZoomed(o) ? whole(room) : inside(o.card ? [o.rect[0], o.rect[1], ...o.card] : o.rect, room), now: Rect = [left, top, width, o.shaded ? 26 : height], to = o.zoomed ? now : beside(now, over, room);
    if (to !== now) { o.rect = [to[0], to[1], o.rect[2], o.rect[3]]; put(o); }
    over.push(to);
  }
}
onShell((what) => { if (what !== 'look') besideDesktop(); });
const canHold = (node: Element | null): node is HTMLElement => node instanceof HTMLElement && node.isConnected && node !== document.body
  && !node.closest('[inert]') && node.getClientRects().length > 0;
/** The page that opens by its address, or again after a reload, gives the focus to the window: its title is read, and no ring is drawn before the first press. */
let pressed = false;
for (const kind of ['pointerdown', 'keydown', 'click']) window.addEventListener(kind, () => { pressed = true; }, { capture: true, once: true });
const enter = (o: Open): void => { if (pressed) o.drawn.focus?.(); };
/** The window itself takes the focus and is read by its title. A screen that wants one of its fields says so. */
export function focusIn(o: Open): void {
  if (o.small) { o.frame.querySelector<HTMLElement>('[data-go=zoom]')?.focus({ preventScroll: true }); return; }
  if (!o.shaded) enter(o);
  if (!o.frame.contains(document.activeElement)) o.frame.focus({ preventScroll: true });
}

// ── Opening ──
export function openWindow(wanted: string, about: Given = {}, how: How = {}): Win | null {
  const [kind, given] = placeOf(wanted, about);
  const screen = S.screens.get(kind);
  if (!screen) { say(SAY.noScreen); return null; }
  if (!mayOpen(screen)) { if (screen.who !== 'staff' && !how.quiet) askSignIn(kind, given); else if (!how.quiet) say(SAY.noScreen); return null; }
  const key = keyOf(kind, given), there = byKey(key);
  // A BBS that this person is in stays on its page: the splash is for who comes in.
  if (there) { comeBack(there, kind === 'home' && !isInside(given) && isInside(there.given) ? there.given : given, how); return there.win; }

  const { frame, body, heading } = makeFrame(key, kind, screen.look, screen.modal === true, screen.fixed === true), card = screen.card?.(given) ?? null, own = screen.snug?.(given) ?? null, kept = keptOf(key, own ? key : kind), first = own ?? boxOf(screen), here = document.activeElement;
  const others = S.windows.filter((o) => !o.small && !o.zoomed).map((o) => o.rect), known = isRect(kept?.rect);
  const o: Open = {
    key, kind, screen, frame, body, heading, given, drawn: {}, life: new AbortController(), win: null as unknown as Win, zoomed: kept?.zoomed === true && !screen.fixed,
      small: kept?.small === true && S.look !== 'stripes',
    shaded: false, split: own ? null : kept?.split ?? null, fresh: !known || own !== null, card, rect: apart(inside(!known ? first : own ? [kept!.rect![0], kept!.rect![1], own[2], own[3]] : kept!.rect!, area()), how.quiet && known ? [] : others, area()),
    from: how.from !== undefined ? how.from : here && S.stage.contains(here) ? here : null, filling: Promise.resolve(),
  };
  writeTitle(o, typeof screen.title === 'function' ? screen.title(given) : screen.title);
  dress(o, S.look);
  S.windows.push(o);
  put(o);
  S.layer.append(frame);
  if (how.quiet) rank(); else toFront(o);
  o.filling = fill(o);
  if (!how.quiet) frame.focus({ preventScroll: true });
  tellShell('windows');
  return o.win;
}
/** It is there already: whole again, at the front, and drawn again when it must show something else. */
function comeBack(o: Open, given: Given, { from, quiet }: How): void {
  if (o.shaded || o.small) { o.shaded = o.small = false; put(o); dress(o, S.look); }
  if (from && !o.frame.contains(from)) o.from = from;
  if (!sameGiven(o.given, given)) void again(o, given);
  if (!quiet) { if (frontOne() === o) say(SAY.opened(titleOf(o))); toFront(o, { focus: true }); }
  tellShell('place');
}
async function again(o: Open, given: Given): Promise<void> {
  if (o.drawn.leaving && !(await o.drawn.leaving())) return;
  if (!S.windows.includes(o)) return;
  o.life.abort();
  o.life = new AbortController(); o.given = given; o.drawn = {};
  // The splash of a BBS becomes its first window: each has its own size.
  if (o.screen.card) { o.card = o.screen.card(given); put(o); dress(o, S.look); }
  // What had the focus goes away. The window keeps it, and the new field takes it from there.
  if (o.frame.contains(document.activeElement)) o.frame.focus({ preventScroll: true });
  for (const band of o.frame.querySelectorAll(':scope > :is(.toolbar,.summary,.status)')) band.remove();
  delete o.frame.dataset['brief'];
  o.body.replaceChildren();
  writeTitle(o, typeof o.screen.title === 'function' ? o.screen.title(given) : o.screen.title);
  o.filling = fill(o);
  tellShell('windows');
  await o.filling;
}
function winOf(o: Open): Win {
  const { signal } = o.life, live = (): boolean => !signal.aborted;
  return {
    key: o.key, kind: o.kind, given: o.given, frame: o.frame, body: o.body, signal,
    title(text) { if (live() && text !== titleOf(o)) { writeTitle(o, text); tellShell('windows'); } },
    status(text) { if (live()) writeStatus(o, text); },
    brief(text) { if (live() && text !== o.frame.dataset['brief']) { o.frame.dataset['brief'] = text; tellShell('windows'); } },
    front() { if (live()) toFront(o, { focus: true }); },
    needs(box) { if (live() && o.fresh) { o.rect = apart(inside(box, area()), S.windows.filter((w) => w !== o && !w.small && !w.zoomed).map((w) => w.rect), area()); put(o); } },
    close: () => (live() ? closeWindow(o) : Promise.resolve(true)),
  };
}
async function fill(o: Open): Promise<void> {
  const life = o.life, { signal } = life;
  o.win = winOf(o);
  o.frame.setAttribute('aria-busy', 'true');
  const slow = setTimeout(() => { if (!signal.aborted && !o.body.childElementCount) writeStatus(o, SAY.waiting); }, 700),
    told = (): void => { if (o.frame.querySelector('.status')?.textContent === SAY.waiting) writeStatus(o, ''); };
  try {
    const drawn = await o.screen.fill(o.win);
    if (signal.aborted) return;
    o.drawn = drawn ?? {};
    told();
    if (o.drawn.wants?.length) follow(o.drawn.wants, signal);
  } catch (e) {
    if (signal.aborted) return;
    writeStatus(o, SAY.failed);
    void Promise.reject(e); // our own fault reporter hears it
  } finally {
    clearTimeout(slow);
    if (!signal.aborted) o.frame.removeAttribute('aria-busy');
  }
  if (signal.aborted) return;
  // In the task that drew the window, before any wait: the first letters that are typed land in its field.
  // The person may already be somewhere else. The focus is placed only if it still waits on this window.
  if (frontOne() === o && document.activeElement === o.frame) enter(o);
  await document.fonts.ready;
  if (signal.aborted) return;
  putSplit(o);
  // The icons stand now, and the list under them can take long: the window has its height at once, and again when all of it is there.
  snug(o);
  valueOf(o);
  tellShell('place');
  await wholeOf(o);
  if (signal.aborted) return;
  snug(o);
  fitCard(o);
  settle(o);
  grows(o);
  valueOf(o);
  tellShell('place');
}

// ── Closing ──
export async function closeWindow(o: Open): Promise<boolean> {
  if (!S.windows.includes(o)) return true;
  if (o.drawn.leaving) {
    if (o.small || o.shaded) comeBack(o, o.given, {});
    if (!(await o.drawn.leaving())) return false;
  }
  drop(o);
  return true;
}
/** Takes it off the board, and gives the focus back to where the person came from. */
export function drop(o: Open): void {
  if (!S.windows.includes(o)) return;
  const had = o.frame.contains(document.activeElement) || document.activeElement === document.body;
  tellShell('place');
  o.life.abort();
  S.windows = S.windows.filter((w) => w !== o);
  o.frame.remove();
  rank();
  const next = frontOne();
  if (had && next) {
    const back = canHold(o.from) && !next.screen.modal ? S.windows.find((w) => w.frame.contains(o.from)) : null;
    if (back) { toFront(back); (o.from as HTMLElement).focus({ preventScroll: true });
      } else if (canHold(o.from) && !o.from.closest('.window') && !next.screen.modal) o.from.focus({ preventScroll: true }); else focusIn(next);
  }
  tellShell('windows');
}
export async function closeAllWindows(): Promise<boolean> {
  for (const o of [...S.windows].reverse()) if (!(await closeWindow(o))) return false;
  return true;
}

// ── What a line said ──
const turning = new Map<Open, Set<string>>();
/** Each window that wants the word asks again. One question at a time for each window, and the words that come meanwhile make one more. */
export function hear(word: string): void {
  for (const o of S.windows) if (o.drawn.refresh && o.drawn.wants?.includes(word)) askAgain(o, word);
}
async function refresh(o: Open, word: string): Promise<void> {
  const next = new Set<string>(), drawn: Drawn = o.drawn, { signal } = o.life;
  turning.set(o, next);
  try { await drawn.refresh!(word); if (!signal.aborted) { putSplit(o); fitCard(o); valueOf(o); } } catch (e) {
    // The window closed meanwhile, and its question stopped with it. Any other fault still goes to the reporter.
    if (!signal.aborted) throw e;
  } finally {
    turning.delete(o);
    if (!signal.aborted) for (const one of next) askAgain(o, one);
  }
}
function askAgain(o: Open, word: string): void { const words = turning.get(o); if (words) words.add(word); else void refresh(o, word); }
