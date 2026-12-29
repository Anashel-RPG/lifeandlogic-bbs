// follows: edge, home, simple
// What the whole page shares: who is here, the Desktop, the tree of the board, what is read, the network. The lines keep it fresh.
import { ICON_SETS, LOOKS, type IconSet, type Look } from '../../src/shapes/base';
import type { Branch, Tree } from '../../src/shapes/conf';
import type { HomeCard } from '../../src/shapes/home';
import type { Moves } from '../../src/shapes/lines';
import type { DeskView, Mark, MarkChange, Settings } from '../../src/shapes/desk';
import type { Hello, Me } from '../../src/shapes/sign';
import { tongue } from '../tongues';
import { call, onTrouble, troubleOf } from './api';
import { ALWAYS, cell, onTold, online, reachable, setOnline, tell } from './cell';
import { applied, isRead, joined, nextUnreadIn, NONE, unreadIn } from './marks';
import { movedTree } from './moves';
import { belongTo, forget, keepCopy, note, noted, ownerOf, sweep } from './shelf';

export { cell, online, onTold, setOnline, tell };
export type { Cell, Online } from './cell';

export const hello = cell<Hello | null>(null);
export const desk = cell<DeskView | null>(null);
export const tree = cell<Tree | null>(null);
/** What this person has read, with what they did a moment ago laid over it. */
export const marks = cell<ReadonlyMap<string, Mark>>(new Map());
/** The numbers of the people that this member blocked. Their posts and their lines are folded. */
export const blocked = cell<ReadonlySet<string>>(new Set());
export const isBlocked = (num: string | null): boolean => num !== null && blocked.get().has(num);
export const me = (): Me | null => hello.get()?.me ?? null;
/** Somebody who chose a name and is not suspended. What only a member can do waits for it, and nobody who is in is asked to sign in for it. */
export const member = (): boolean => me()?.standing === 'member';
const holder = (m: Me | null): string => (m && m.standing !== 'suspended' ? m.id : '');
/** For whom this device keeps things. Empty for a visitor, and for a suspended member, whose page holds its reason and nothing else. */
export const mine = (): string => holder(me());

// ── Settings ──
const isLook = (word: string): word is Look => (LOOKS as readonly string[]).includes(word), isSet = (word: string): word is IconSet => (ICON_SETS as readonly string[]).includes(word);
/** The settings of this member, or those of a visitor: two clicks, nothing plays, and the look this device had last. */
export function settings(): Settings {
  const mine = desk.get()?.settings;
  if (mine) return mine;
  // Somebody who has no name yet keeps what they chose as a guest, and takes it with them when they join.
  const now = me(), who = now?.standing === 'new' ? null : now, look = noted('look'), icons = noted('icons');
  return {
    look: who?.look ?? (isLook(look) ? look : 'stripes'), icons: who?.icons ?? (isSet(icons) ? icons : 'workshop'), lang: now?.lang ?? tongue, remember: true, single: false, autoplay: false, ownLook: false,
      sound: false,
    textSize: 100, zone: '', listed: false, online: false, chat: false, deskIcons: {},
  };
}
function lay(change: Partial<Settings>): void {
  if (change.look) note('look', change.look);
  if (change.icons) note('icons', change.icons);
  const now = desk.get();
  if (now) desk.set({ ...now, settings: { ...now.settings, ...change } });
  else { const h = hello.get(); if (h) hello.set({ ...h }); }
}
/** Shows at once, then goes to the account. When the board refuses, what was there comes back and the refusal is thrown. */
export async function changeSettings(change: Partial<Settings>): Promise<void> {
  const was = desk.get()?.settings;
  lay(change);
  if (!me() || !was) return;
  try { lay(await call('PUT /api/desk/settings', {}, change)); } catch (e) {
    lay(Object.fromEntries(Object.keys(change).map((key) => [key, was[key as keyof Settings]])) as Partial<Settings>);
    throw e;
  }
}

// ── Asked again ──
/** Two windows that ask at the same moment make one question. A change heard during it asks once more. */
function one(run: () => Promise<void>): () => Promise<void> {
  let now: Promise<void> | null = null, more: Promise<void> | null = null;
  const go = (): Promise<void> => { now = run().finally(() => { now = null; }); return now; };
  return () => {
    if (!now) return go();
    more ??= now.catch(() => undefined).then(() => { more = null; return go(); });
    return more;
  };
}
let ends = 0, lost = 0;
/** How many messages waited on this device when the session ended, and left with it. For the words of the sign-in and of a suspension. */
export const lostWaiting = (): number => lost;
/** The session is over, whatever ended it: this device forgets the member. `now`: who is here instead. Another tab may have signed somebody in already. */
export async function nobody(now = noted('me') === ownerOf() ? '' : noted('me')): Promise<void> {
  ends++;
  // Often the same number twice: the second time finds nothing.
  for (const was of [ownerOf(), noted('me')]) if (was && was !== now) lost = await forget(was, now) || lost;
  note('offline', '');
  pending = new Map(); leaving = new Map(); held = new Map();
  opened.clear(); desk.set(null); marks.set(new Map()); blocked.set(new Set());
  setOnline({ chosen: false, waiting: 0 });
}
/** What the page that was open keeps of a suspension: who was here, the reason and the end. No session is left, so no door gives them to this browser any more.
 *  They stand in the memory of this page alone. A sign-in, a sign-out or a reload ends them. */
let told: Me | null = null;
/** The session ended somewhere else, and the member's own line said so. This device forgets the member. A suspended one keeps the page that says why, with no session. */
export async function over(suspended?: Me['suspended']): Promise<void> {
  const was = me();
  told = was && suspended ? { ...was, standing: 'suspended', session: '', suspended } : null;
  await nobody();
  const h = hello.get();
  if (h) hello.set({ ...h, me: told });
}
/** The page that starts again after a suspension keeps the reason, the end, and how many messages were not sent. It has no name and no number of the member. */
export function tellSuspended(suspended: Me['suspended'], lang: Me['lang'] = 'en', messages = 0): void {
  lost = messages;
  const { look, icons } = settings();
  told = suspended ? { id: '', name: '', standing: 'suspended', operator: false, lang, look, icons, session: '', signedIn: 0, suspended } : null;
}
async function take(got: Hello): Promise<void> {
  const num = holder(got.me);
  // Also the page that opens, and finds somebody whose session is over.
  if ([ownerOf(), noted('me')].some((was) => was && was !== num)) await nobody(num);
  sweep(num);
  if (num) lost = 0;
  note('me', num);
  await belongTo(num);
  // On a first visit no shelf was open when the answer came. Without this copy, a reload offline would not know who is here.
  if (num) await keepCopy('/api/hello', got);
  if (got.me) told = null;
  hello.set(told ? { ...got, me: told } : got);
}
export const askHello = one(async () => {
  if (!hello.get()) {
    // The last member of this device: without the network, their own copy says who is here.
    const was = noted('me');
    await belongTo(was);
    // A page that opens in « Work Offline » asks this one thing: their session may be over. A slow answer does not hold the page, and still counts when it comes.
    if (was && online.get().chosen) {
      const asked = call('GET /api/hello', {}, undefined, { through: true }).then((got) => (noted('me') === was ? take(got) : undefined)).catch(quiet);
      await Promise.race([asked, new Promise((ok) => setTimeout(ok, 3_000))]);
      if (hello.get()) return;
    }
  }
  let got: Hello, turn: number;
  // An answer that left before the end of the session would bring the member back.
  do { turn = ends; got = await call('GET /api/hello', {}); } while (turn !== ends);
  await take(got);
});
export const askDesk = one(async () => {
  // The board says « desk » while the marks of a reading are still on their way. The question leaves after them, so one answer holds them.
  await sending?.catch(() => undefined);
  if (!me()) return;
  const turn = acked, got = await call('GET /api/desk', {});
  if (!me()) return;
  held = new Map(got.marks.map((m) => [m.conference, m]));
  desk.set(got);
  // The desk comes again after each reading. The same blocked people are no news, or an open post would be asked for each time.
  const was = blocked.get(), now = new Set(got.blocked);
  if (now.size !== was.size || [...now].some((num) => !was.has(num))) blocked.set(now);
  readBack();
  showMarks();
  // Marks reached the board while this answer was on its way: it may not hold them yet.
  if (turn !== acked) void askDesk().catch(quiet);
});
/** The version that the lobby announced. The copy near the reader can be some seconds older, and the door then gives this one or a newer one. */
let announced = 0;
const treeNow = one(async () => {
  const had = tree.get()?.v ?? -1, got = await call('GET /api/desk/board', {}, announced > had ? { v: announced } : {});
  if (got.v >= (tree.get()?.v ?? -1)) tree.set(raised(got));
});
export const askTree = (v = 0): Promise<void> => { announced = Math.max(announced, v); return treeNow(); };
/** What moved since a version that this page has, written in its own tree. A page with an older one changes nothing here, and asks. */
export function moveTree(v: number, moves: Moves): void {
  const had = tree.get(), next = had && movedTree(had, v, moves);
  if (!next) return;
  tree.set(raised(next));
  tell('board');
}
/** For a question that nobody pressed a button for: the next one tries again. A fault of our own code is still heard. */
export const quiet = (error: unknown): void => { if (!troubleOf(error)) throw error; };

let checking = false;
onTrouble((trouble) => {
  // The session ended while the page was open. Who is here is asked once, and the shell shows the sign-in.
  if (trouble.status !== 401 || !me() || checking) return;
  checking = true;
  void askHello().catch(quiet).finally(() => { checking = false; });
});

// ── Conferences ──
export interface Known { readonly id: string; readonly name: string; readonly parent: string | null; readonly about: string; readonly icon: string; readonly kind: Branch['kind'];
readonly open: boolean; readonly last: number; readonly at: number; readonly order: number; /** Not in the board's tree: only those who have a place see it. */ readonly closed: boolean;
/** The BBS of a member: who gets in, its colours, who made it. */ readonly home?: HomeCard }
/** The BBS of a member where this person is in, or one that they run. */
export const inHome = (id: string): { readonly id: string; readonly runs: boolean } | undefined => desk.get()?.homes?.find((one) => one.id === id);
/** The tree that everybody sees, then the closed conferences where this person has a place. */
export const conferences = (): readonly Known[] => everything().filter((c) => c.home?.entry !== 'ask' || inHome(c.id));
/** The BBSes of members that this person can see, with those that show only their card. */
export const homes = (): readonly Known[] => everything().filter((c) => c.kind === 'home');
function everything(): readonly Known[] {
  const all = (tree.get()?.conferences ?? []).map((b): Known => ({ ...b, closed: b.home !== undefined && b.home.entry !== 'open' })), names = new Set(all.map((b) => b.id));
  for (const s of desk.get()?.seats ?? []) if (!names.has(s.conference)) all.push({ id: s.conference, name: s.name, parent: s.parent, about: s.card?.about ?? '', icon: s.card?.icon ?? 'board-private', kind: s.card?.home ? 'home' : 'talk', open: false,
    last: s.last, at: 0, order: 1e9, closed: true, ...(s.card?.home && { home: s.card.home }) });
  return all;
}
/** A line may say a last number before the tree does. */
const tops = new Map<string, number>();
const raised = (t: Tree): Tree => ({ ...t, conferences: t.conferences.map((b) => ((tops.get(b.id) ?? 0) > b.last ? { ...b, last: tops.get(b.id)! } : b)) });
export function setNewest(conference: string, last: number): void {
  if (last <= newest(conference)) return;
  tops.set(conference, last);
  const t = tree.get();
  if (t) tree.set(raised(t));
}
export function newest(conference: string): number {
  const branch = tree.get()?.conferences.find((b) => b.id === conference), seat = desk.get()?.seats.find((s) => s.conference === conference);
  return Math.max(branch?.last ?? 0, seat?.last ?? 0, tops.get(conference) ?? 0);
}

// ── What is read ──
/** `held`: what the board said. `leaving`: on its way. `pending`: not sent yet, and kept on this device so that a reload or a cut loses nothing. */
let held = new Map<string, Mark>(), pending = new Map<string, MarkChange>(), leaving = new Map<string, MarkChange>(), acked = 0, timer = 0;
const GROUP = 1_500, LATER = 20_000, keyOf = (): string => `marks.${mine()}`;

function showMarks(): void {
  const next = new Map(held);
  for (const changes of [leaving, pending]) for (const [id, change] of changes) next.set(id, applied(next.get(id) ?? NONE(id), change));
  marks.set(next);
}
function writeBack(): void {
  if (!mine() || noted('me') !== mine()) return;
  const all = new Map(leaving);
  for (const [id, change] of pending) all.set(id, joined(all.get(id), change));
  note(keyOf(), all.size ? JSON.stringify([...all.values()]) : '');
}
let readFor = '';
function readBack(): void {
  const key = keyOf();
  if (readFor === key) return;
  readFor = key;
  try { for (const change of JSON.parse(noted(key) || '[]') as MarkChange[]) pending.set(change.conference, joined(change, pending.get(change.conference) ?? { conference: change.conference }));
  } catch { note(key, ''); }
  if (pending.size) plan(GROUP);
}
function mark(change: MarkChange): void {
  // A visitor has no marks: nothing is unread for them.
  if (!me()) return;
  pending.set(change.conference, joined(pending.get(change.conference), change));
  writeBack();
  showMarks();
  plan(GROUP);
}
function plan(ms: number): void { if (!timer) timer = window.setTimeout(() => { timer = 0; void sendMarks(); }, ms); }
let sending: Promise<void> | null = null;
/** One request for each conference, however many posts were read. Offline they wait, and leave with the first word of the network.
 *  A call made while some are on their way waits for these. What was marked meanwhile leaves at the next call. */
export const sendMarks = (): Promise<void> => (sending ??= sendThem().finally(() => { sending = null; }));
async function sendThem(): Promise<void> {
  if (!pending.size || !me() || !reachable()) return;
  const these = leaving = pending; pending = new Map();
  for (const [id, change] of [...these]) {
    try {
      await call('POST /api/desk/marks', {}, change);
      if (leaving !== these) return;
      held.set(id, applied(held.get(id) ?? NONE(id), change));
      acked++;
    } catch (e) {
      const trouble = troubleOf(e);
      if (!trouble) throw e;
      // The session ended meanwhile: what was marked is not the next person's.
      if (leaving !== these) return;
      // Refused for good: a conference that is gone, or a right that was lost. Anything else is sent again.
      if (trouble.kind !== 'refused' || ['WAIT', 'SIGN_IN', 'NOT_SENT'].includes(trouble.code)) pending.set(id, joined(change, pending.get(id) ?? { conference: id }));
    }
    leaving.delete(id);
  }
  writeBack();
  showMarks();
  if (pending.size) plan(LATER);
}
/** The shell calls nothing: the store sends by itself when the network returns and when the page is left. */
online.watch(() => { if (reachable()) void sendMarks(); }, ALWAYS);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sendMarks(); });

const markOf = (conference: string): Mark => marks.get().get(conference) ?? NONE(conference);
/** A BBS that this person did not join has nothing for them to read. */
const stranger = (id: string): boolean => tree.get()?.conferences.find((b) => b.id === id)?.kind === 'home' && !inHome(id);
export const unreadOf = (conference: string): number => (me() && !stranger(conference) ? unreadIn(markOf(conference), newest(conference)) : 0);
export const isUnread = (conference: string, n: number): boolean => Boolean(me()) && !stranger(conference) && !isRead(markOf(conference), n);
export const nextUnread = (conference: string, after = 0): number | null => (me() ? nextUnreadIn(markOf(conference), newest(conference), after) : null);
/** The posts that this page already told. After « Mark All Read » a post counts as read, and its first opening is still told: its History needs it. */
const opened = new Set<string>();
export function markRead(conference: string, ...read: readonly number[]): void {
  const now = read.filter((n) => isUnread(conference, n) || !opened.has(`${conference} ${n}`));
  for (const n of now) opened.add(`${conference} ${n}`);
  if (now.length) mark({ conference, read: now });
}
export const markUnread = (conference: string, ...unread: readonly number[]): void => { const now = unread.filter((n) => !isUnread(conference, n));
if (now.length) mark({ conference, unread: now }); };
export const markAll = (conference: string): void => { const all = newest(conference); if (all) mark({ conference, all }); };
/** The letters: the count comes with my line. */
export function setMailUnread(unread: number): void { const now = desk.get(); if (now && now.mail.unread !== unread) desk.set({ ...now, mail: { unread } }); }
