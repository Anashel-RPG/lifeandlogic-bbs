// follows: simple, release
// The shell: everything around the screens. `start` asks who is here, then shows the splash, the choice of a name, the page of a suspended member, or the Desktop with the windows that were open.
import type { Me } from '../../src/shapes/sign';
import { acted, startPage } from '../kit/again';
import { call, troubleOf, wordsFor } from '../kit/api';
import { ask } from '../kit/ask';
import { h, say } from '../kit/dom';
import { askAhead, useIcons } from '../kit/icons';
import { labels } from './labels';
import { startLines } from '../kit/lines';
import { check, leaveDevice, owed, rowOf, startOffline, type Owed } from '../kit/offline';
import { setShell } from '../kit/port';
import { noted } from '../kit/shelf';
import { askDesk, askHello, askTree, desk, hello as helloCell, lostWaiting, onTold, online, quiet, sendMarks, settings, tellSuspended } from '../kit/store';
import { isMore } from '../kit/turns';
import type { Command, Given, Part, Place, Win } from '../kit/types';
import { turns } from '../tongues';
import { run, useSignInFor } from './commands';
import { startDrag } from './drag';
import { startDress } from './dress';
import { dress, titleOf, writeStatus } from './frame';
import { startKeys } from './keys';
import { forgetHere, layoutLives, leaveNow, openAgain, startLayout, turnTo } from './layout';
import { closeMenu, drawBar, nameBar, startMenus } from './menu';
import { sessionBegins, sessionOver, startNews } from './news';
import { lastOfAll, noteOfEnd, type Note } from './over';
import { drawPalette } from './palette';
import { measure, readSize, startSizes } from './phone';
import { addressOf, opensAt, sizeOf, startsAgain, staysFor } from './rules';
import { S, frontOne, isMember, onShell } from './state';
import { DRAWING } from './tables';
import { isTyped, startTyped, typedBack } from './typed';
import { closeAllWindows, drop, hear, openWindow, putAll, putSplit, staysOpen, useSignIn, valueOf } from './windows';
import { SAY, wordOf } from './words';

export { run };
export const open = (kind: string, given: Given = {}, how: { readonly from?: Element | null; readonly quiet?: boolean } = {}): Win | null => openWindow(kind, given, how);
export const front = (): Win | null => frontOne()?.win ?? null;
export const windows = (): readonly Win[] => S.windows.map((o) => o.win);
export const closeAll = (): Promise<boolean> => closeAllWindows();

const always = new AbortController().signal;
const signIn = (kind: string, given: Given): void => void openWindow('login', { next: addressOf(kind, given) });

/** The device forgets its member at the end of the session. Before that, the person hears how much has not left it. `told`: what they said yes to already. Null: they stay. */
async function agreed(told?: Owed): Promise<Owed | null> {
  const now = await owed();
  if (!isMore(now, told)) return told ?? now;
  const said = await ask({ title: SAY.leave.title, text: SAY.leave.owed(now), choices: [['leave', SAY.leave.go], ['stay', SAY.leave.stay]], danger: 'leave' });
  return said === 'leave' ? now : null;
}
/** `starting`: the page is about to start again. `unclean`: a link is opening in the page of a session that is over, and the page starts again after it. */
let leaving = false, going = false, starting = false, unclean = false;
/** Signs out by the person's own act: each window may keep its draft first, and the device forgets. */
const SIGN_OUT: Command = {
  name: 'sign-out', can: () => Boolean(S.hello?.me),
  async run() {
    // Pressed twice, it asks once.
    if (going) return;
    going = true;
    try {
      const told = await agreed();
      if (told && await closeAllWindows()) await signOut(told);
    } finally { going = false; }
  },
};
const nobodyHere = (): void => { const now = helloCell.get(); if (now?.me) helloCell.set({ ...now, me: null }); };
async function signOut(told: Owed): Promise<void> {
  let out = false;
  leaving = true;
  try {
    // A window that closed may have left its text on this device.
    if (!(await agreed(told))) { await arrive(null); return; }
    await leaveNow();
    // What was read or flagged a moment ago reaches the account first. One sending can be on its way, and the second call takes the rest.
    await sendMarks();
    await sendMarks();
    // A session that is over already is what this person asks for.
    await call('POST /api/sign-out', {}, undefined, { through: true }).catch((e: unknown) => { if (troubleOf(e)?.status !== 401) throw e; });
    out = true;
    forgetHere();
    await leaveDevice();
    nobodyHere();
  } catch (e) {
    if (!troubleOf(e)) void Promise.reject(e);
    // The board ended the session, here or meanwhile from another device: nobody is here.
    if (out) nobodyHere();
    if (starting) return;
    await arrive(null);
    // Written where the eyes are: on a shared computer, somebody who believes that they are out would walk away.
    const o = frontOne(), text = SAY.leave.failed(wordsFor(e));
    if (o) writeStatus(o, text);
    say(text);
  } finally { leaving = false; }
}

function build(parts: readonly Part[]): { bar: HTMLElement; menu: HTMLElement } {
  const board = document.getElementById('board') ?? document.body, bar = h('div', { id: 'menubar', 'aria-label': SAY.menus }), menu = h('div', { id: 'menu', role: 'menu', hidden: true });
  S.layer = h('div', { id: 'windows', tabindex: '-1' });
  S.ground = h('div', { id: 'ground' });
  const skip = h('a', { class: 'skip', href: '#windows', on: { click: (e) => { e.preventDefault(); (frontOne()?.frame ?? S.layer).focus({ preventScroll: true }); } } }, SAY.skip);
  S.look = settings().look;
  S.size = sizeOf({ width: window.innerWidth, height: window.innerHeight });
  S.stage = h('div', { id: 'stage', class: S.look, data: { size: S.size } }, skip, bar, h('div', { id: 'notice', class: 'banner', role: 'status', hidden: true }), S.ground, S.layer, menu);
  board.replaceChildren(S.stage);
  labels(S.stage, new AbortController().signal);
  for (const part of parts) {
    for (const screen of part.screens) if (!S.screens.has(screen.kind)) S.screens.set(screen.kind, screen);
    S.commands.push(...part.commands);
  }
  S.commands.push(SIGN_OUT);
  return { bar, menu };
}

/** The look and the icons of the settings. The windows, their text and their drafts stay: only classes and frames change. */
function wear(): void {
  const { look, icons } = settings();
  useIcons(icons);
  readSize();
  if (look === S.look) return;
  closeMenu();
  turnTo(() => { S.stage.classList.replace(S.look, look); S.look = look; });
  for (const o of S.windows) dress(o, look);
  drawBar();
  drawPalette();
  putAll();
  for (const o of S.windows) { putSplit(o); valueOf(o); }
}

/** The drawings of the Desktop travel while the board answers, so that its names come with their pictures. */
function drawAhead(): void { useIcons(settings().icons); askAhead(S.screens.get('desktop')?.drawings ?? []); }

const settled = (): Promise<unknown> => Promise.all(S.windows.map((o) => o.filling));
const same = (a: Me | null, b: Me | null): boolean => a?.id === b?.id && a?.standing === b?.standing;
const first = (kind: string): Win | null => (S.screens.has(kind) ? openWindow(kind, {}, { from: null }) : null);

/** Shows what belongs to the person who is here. `to`: the window that the address names. */
async function arrive(to: ReturnType<typeof opensAt>): Promise<void> {
  const me = S.hello?.me ?? null;
  if (starting) return;
  layoutLives(false);
  if (isMember()) {
    drawAhead();
    await Promise.all([askDesk(), askTree()]).catch(quiet);
    // The session ended while the board was answering.
    if (starting) return;
    rowOf();
    startLayout(me!.id, desk.get()?.layouts ?? {});
    wear();
    drawBar();
    if (!openAgain()) first('desktop');
  } else {
    startLayout('', {});
    wear();
    drawBar();
    if (!me) void askTree().catch(quiet);
    if (me?.standing === 'new') first('join'); else if (me?.standing === 'suspended') first('suspended');
    else if (!to || !S.screens.has(to.kind) || to.kind === 'login') { first('splash'); drawAhead(); }
  }
  if (to && me?.standing !== 'new' && (me?.standing !== 'suspended' || staysOpen(to.kind))) {
    openWindow(to.kind, to.given, { from: null });
    // The account keeps the windows. A reload then shows the one that was in front, wherever the first link led.
    if (isMember() && to.kind !== 'login') history.replaceState(null, '', '/');
  }
  layoutLives(true);
  await settled();
  frontOne()?.frame.isConnected && !S.stage.contains(document.activeElement) && frontOne()!.frame.focus({ preventScroll: true });
}

/** Somebody signed in, signed out, was suspended or came back, while the page was open. */
async function changed(): Promise<void> {
  if (starting) return;
  const next = helloCell.get(), was = S.hello?.me ?? null, me = next?.me ?? null, ended = startsAgain(was, me);
  S.hello = next;
  if (same(was, me)) { drawBar(); wear(); return; }
  closeMenu();
  // The link of a letter is opening in this page. The session that this browser had can end before the answer, and the answer says who is here.
  const link = me === null && location.pathname === '/sign-in' && location.hash.length > 1 ? opensAt(location.pathname, location.hash) : null;
  layoutLives(false);
  forgetHere();
  if (ended && !link) { await startOver(me); return; }
  if (ended) unclean = true;
  for (const o of [...S.windows]) if (!staysFor(o.kind, { ended, link: link !== null, typed: isTyped(o) })) drop(o);
  sessionBegins();
  delete S.stage.dataset['ready'];
  await arrive(link);
  if (!starting) S.stage.dataset['ready'] = '';
}
/** The session is over, whatever ended it, or somebody else has one. Every window closes at once, the letter too. The page starts again, so its memory goes as well, and the next page says
 *  what happened. A person who signed out, or who finds another member here, reads nothing. */
async function startOver(me: Me | null): Promise<void> {
  starting = true;
  const tells = !leaving && (me === null || me.standing === 'suspended'), messages = lostWaiting(), last = lastOfAll();
  for (const box of document.querySelectorAll('dialog')) box.close();
  for (const o of [...S.windows]) drop(o);
  document.getElementById('say')?.replaceChildren();
  drawBar();
  delete S.stage.dataset['ready'];
  const words = await last, note: Note | null = tells ? { over: true, messages, words, ...(me?.suspended ? { suspended: me.suspended, lang: me.lang } : {}) } : null;
  // The end of an account has its receipt to show, and starts the page by itself.
  await acted();
  const go = async (): Promise<void> => { if (online.get().on || await check()) startPage('/', note); else silent(SAY.outSilent, go); };
  // Without the network, a page that loads again would be the browser's own page of errors.
  online.watch((now) => { if (now.on) void go(); }, always);
  await go();
}

let started = false;
async function begin(): Promise<void> {
  const note = noteOfEnd();
  if (note?.suspended) tellSuspended(note.suspended, note.lang, note.messages);
  try { await askHello(); } catch (e) { silent(wordsFor(e)); return; }
  S.hello = helloCell.get();
  // The account speaks another language than this device did: the page starts again, once, at the same address.
  if (S.hello?.me && turns(S.hello.me.lang)) { location.reload(); return; }
  document.getElementById('silent')?.remove();
  if (!started) {
    started = true;
    startMenus(S.stage.querySelector('#menubar')!, S.stage.querySelector('#menu')!);
    startDrag();
    startKeys();
    startSizes();
    startTyped();
    startNews();
    startLines();
    startDress(always);
    onTold(hear, always);
    helloCell.watch(() => void changed().catch(quiet), always);
    desk.watch(wear, always);
    window.addEventListener('hashchange', () => {
      // The link of a letter that is put in this same tab loads nothing. The two cards hear it, and without them the card opens and reads the address.
      const link = location.pathname === '/sign-in' && !S.windows.some((o) => o.kind === 'login' || o.kind === 'sent'), to = opensAt(link ? '/sign-in' : '/', location.hash);
      if (to) { openWindow(to.kind, to.given); if (isMember() && to.kind !== 'login') history.replaceState(null, '', '/'); }
    });
    window.addEventListener('pagehide', () => void leaveNow());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void leaveNow(); });
  }
  measure();
  await arrive(opensAt(location.pathname, location.hash));
  await typedBack();
  if (note && !starting && (!S.hello?.me || S.hello.me.standing === 'suspended')) sessionOver(note);
  if (!starting) S.stage.dataset['ready'] = '';
}
/** Nobody answered. One button tries again. */
function silent(words: string, again: () => Promise<void> = begin): void {
  document.getElementById('silent')?.remove();
  const retry = h('button', { type: 'button', class: 'default', on: { click: () => { retry.disabled = true; void again(); } } }, SAY.again);
  const card = h('section', { id: 'silent', class: 'window active', tabindex: '-1', 'aria-label': SAY.cannot,
    style: { left: 'max(4px, calc(50% - 190px))', top: '140px', width: 'min(380px, calc(100% - 8px))', height: '180px' } },
    h('div', { class: 'title' }, h('b', {}, h('span', {}, SAY.cannot))), h('div', { class: 'content' }, h('div', { class: 'fault', role: 'alert' }, h('p', {}, words || SAY.silent), retry)));
  S.layer.append(card);
  retry.focus();
  S.stage.dataset['ready'] = '';
}

onShell((what) => {
  if (what === 'place') return;
  nameBar();
  const o = frontOne(), board = S.hello?.board.name ?? '';
  document.title = o && o.kind !== 'desktop' && o.kind !== 'splash' ? `${titleOf(o)} · ${board}` : board || document.title;
  if (o || what !== 'windows' || !started || leaving || starting) return;
  // The last window closed. A phone shows the Desktop again, and a visitor the first page.
  queueMicrotask(() => {
    if (S.windows.length || leaving || starting || !('ready' in S.stage.dataset)) return;
    if (unclean) startPage('/'); else if (!S.hello?.me) first('splash'); else if (S.size === 'phone' && isMember()) first('desktop');
  });
});

export async function start(parts: readonly Part[]): Promise<void> {
  build(parts);
  setShell({ open, run: (name: string, at?: Place) => run(name, at), front, windows, closeAll, word: (name) => ({ label: wordOf(name).replace('…', ''), icon: DRAWING[name] ?? name }) });
  useSignIn(signIn);
  useSignInFor(signIn);
  if (noted('me')) drawAhead(); else useIcons(settings().icons);
  startOffline();
  S.behind = parts.find((part) => part.ground)?.ground?.(S.ground, always) ?? null;
  await begin();
}
