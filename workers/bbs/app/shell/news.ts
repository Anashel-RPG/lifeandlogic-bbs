// follows: release, need
// What the board says to everybody, above the windows: the notice of the operator, a new release, the end of a session.
import { within } from '#hub-core/limit';
import { first, watchRelease, type Release } from '#hub-core/page/files';
import type { LetterRow } from '../../src/shapes/mail';
import { call, release } from '../kit/api';
import { reachable } from '../kit/cell';
import { h, say } from '../kit/dom';
import { onlyHere, waiting } from '../kit/offline';
import { desk, hello, onTold, online, quiet } from '../kit/store';
import { note, noted } from '../kit/shelf';
import { leaveNow } from './layout';
import type { Note } from './over';
import { drawPalette } from './palette';
import { chime } from './sound';
import { S } from './state';
import { isBusy } from './typed';
import { openWindow, putAll } from './windows';
import { SAY } from './words';

interface News { readonly text: string; readonly calm?: boolean; readonly acts: readonly (readonly [label: string, act: () => void])[] }
/** The first of these words that has something to say is shown. */
const ORDER = ['over', 'here', 'offline', 'notice', 'release'] as const;
type Kind = (typeof ORDER)[number];
const now = new Map<Kind, News>();
function draw(): void {
  const place = document.getElementById('notice'), kind = ORDER.find((k) => now.has(k)), one = kind && now.get(kind);
  if (!place) return;
  place.hidden = !one;
  if (one) place.dataset['kind'] = one.calm ? 'calm' : 'word';
  place.replaceChildren(...(one ? [h('p', { data: { state: kind === 'offline' ? 'offline' : null } }, one.text),
    ...one.acts.map(([label, act]) => h('button', { type: 'button', on: { click: act } }, label))] : []));
  // What stood there goes under the words, and comes back when they close.
  putAll();
  drawPalette();
}
function tellNews(kind: Kind, news: News | null): void { if (news) now.set(kind, news); else now.delete(kind); draw(); }

// ── The end of a session ──
/** Told by the page that comes after it. A message that still waited for the network left this device with the session. The window of a suspension says that one and the reason by itself. */
export function sessionOver({ messages, words, suspended }: Note): void {
  const text = [suspended ? '' : SAY.signedOut, messages && !suspended ? SAY.lostMessages(messages) : '', words ? SAY.lastWords[words] : ''].filter(Boolean).join(' ');
  if (!text) return;
  tellNews('over', { text, acts: suspended ? [] : [[SAY.signIn, () => { openWindow('login'); }]] });
  say(text);
}
export const sessionBegins = (): void => tellNews('over', null);

// ── The notice of the operator ──
let shown = '';
function readNotice(): void {
  const notice = hello.get()?.board.notice ?? null;
  if (!notice || noted('notice') === notice.id) { shown = ''; tellNews('notice', null); return; }
  if (shown === notice.id) return;
  shown = notice.id;
  tellNews('notice', { text: `${SAY.notice}. ${notice.text}`, acts: [[SAY.gotIt, () => { note('notice', notice.id); tellNews('notice', null); }]] });
}

// ── A message that this browser refused to keep ──
let alone = 0;
/** It would be lost with the page. The words stay until it has left. */
function readRow(): void {
  const n = onlyHere(waiting.get());
  if (n !== alone) { alone = n; tellNews('here', n ? { text: SAY.onlyHere(n), acts: [] } : null); }
}

// ── The network, on a phone: the menu bar of a computer says it by itself ──
function readOnline(): void { tellNews('offline', S.size === 'phone' && !reachable() ? { text: SAY.offlineLong, acts: [] } : null); }

// ── New mail ──
/** Read aloud with its sender and its subject. The focus does not move. */
async function tellMail(unread: number): Promise<void> {
  let newest: LetterRow | undefined;
  try { newest = (await call('GET /api/mail', {}, {})).rows.filter((row) => row.way === 'in' && row.unread).sort((a, b) => b.at - a.at)[0]; } catch (e) { quiet(e); }
  say(newest ? SAY.mailFrom(newest.who, newest.subject) : SAY.mail(unread));
}

// ── A new release ──
const IDLE = 120_000, AGAIN = 600_000;
let offered = false, later = false, touchedAt = Date.now();
export async function loadAgain(): Promise<void> {
  note('loaded', String(Date.now()));
  await leaveNow();
  const page = first();
  if (page) page.again(); else location.reload();
}
/** By itself only when nothing would be lost or interrupted, and once in ten minutes at most. */
const mayLoad = (): boolean => !isBusy() && !S.windows.some((o) => o.kind === 'room' || o.kind === 'chat') && Date.now() - Number(noted('loaded')) > AGAIN;
function quietly(): void {
  const hidden = document.visibilityState === 'hidden', rests = Date.now() - touchedAt > IDLE;
  if ((offered && (hidden || rests) || newer && !hidden && rests) && mayLoad()) void loadAgain();
}
/** Most releases keep the number and change what people see: only their build says so. An app on a phone keeps its page for days, so the page asks when the person comes back.
 * No word is shown. The new page comes at once when they have touched nothing yet, and otherwise when they rest. Never while the page is hidden: a phone would cut the load in the middle. */
const BACK = 60_000;
let newer = false, lookedAt = Date.now();
/** `back`: the moment when the person came back, or 0 for a page that stayed in view. */
async function look(every: number, back = 0): Promise<void> {
  const mine = release(), now = Date.now();
  if (document.visibilityState !== 'visible' || now - lookedAt < every || mine === 'none') return;
  lookedAt = now;
  try {
    const { build } = await within(10, async (signal) => (await fetch('/release.json', { cache: 'no-store', signal })).json() as Promise<Partial<Release>>);
    newer = typeof build === 'string' && build !== mine;
  } catch {
    lookedAt = 0;
    // A phone that wakes up has no line for a second or two.
    if (Date.now() - back < 5_000) setTimeout(() => void look(0, back), 2_000);
    return;
  }
  if (newer && touchedAt < back && document.visibilityState === 'visible' && mayLoad()) void loadAgain();
}
function offer(yes: boolean): void {
  offered = yes;
  tellNews('release', yes && !later ? { text: SAY.release, calm: true, acts: [[SAY.load, () => void loadAgain()], [SAY.later, () => { later = true; tellNews('release', null); }]] } : null);
}

export function startNews(): void {
  const always = new AbortController().signal;
  for (const event of ['pointerdown', 'keydown', 'scroll'] as const) document.addEventListener(event, () => { touchedAt = Date.now(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { quietly(); void look(BACK, Date.now()); });
  setInterval(() => { quietly(); void look(AGAIN); }, 30_000);
  let heard = false;
  watchRelease(Number.parseInt(release(), 10) || 0, (old) => offer(old || heard));
  hello.watch(readNotice, always);
  readNotice();
  waiting.watch(readRow, always);
  online.watch(readOnline, always);
  window.addEventListener('resize', readOnline);
  readOnline();
  let unread = desk.get()?.mail.unread ?? null;
  desk.watch((view) => {
    const next = view?.mail.unread ?? null;
    if (next !== null && unread !== null && next > unread) { void tellMail(next); chime(); }
    unread = next;
  }, always);
  onTold((word) => {
    if (word === 'release') { heard = true; offer(true); }
    if (word === 'notice' || word === 'invited') chime();
  }, always);
}
