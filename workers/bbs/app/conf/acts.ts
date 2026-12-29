// follows: simple, door
// What a person does with a conference and its messages. Each command says where it can act, and the server decides the right again.
import type { Audience } from '../../src/shapes/mail';
import { call, troubleOf, wordsFor } from '../kit/api';
import { ask, tellBriefly, tellTrouble, visit } from '../kit/ask';
import { say } from '../kit/dom';
import { onlyLink } from '../kit/pieces';
import { front, open } from '../kit/port';
import { conferences, desk, hello, isUnread, markAll, markRead, markUnread, me, nextUnread, unreadOf } from '../kit/store';
import type { Command, Place, Win } from '../kit/types';
import { answerTo } from '../mail/answer';
import { newDraft } from '../mail/drafts';
import { announces, askPost, askView, besides, changed, decided, givenOf, learn, learnPost, mayOpen, nameOfConference, nameOfPlace, orders, rowOf, spotOf, spots, viewOf, whoAt, whyShut, type Spot } from './known';
import { leaveConference, mayLeave } from './leaving';
import { answers, approves, isSort, opens, removes, restores, stepIn } from './order';
import { LIST, POST, REASON } from './words';

type Can = Command['can'];
const command = (name: string, can: Can, run: Command['run']): Command => ({ name, can, run });
/** What happened is written for a moment, then the window is quiet again. With no window open, it is read aloud. */
function news(win: Win | null, sentence: string): void { const at = win ?? front(); if (at) tellBriefly(at, sentence); else say(sentence); }
/** What went wrong stays written there. A fault of our own code also goes on to the fault reporter. */
function trouble(win: Win | null, error: unknown): void {
  const at = win ?? front();
  if (at) { tellTrouble(at, error); return; }
  say(wordsFor(error));
  if (!troubleOf(error)) throw error;
}

// ── Which conference ──
const OURS = new Set(['conf', 'home', 'post', 'about', 'access', 'files']), LISTS = new Set(['conf', 'home']);
/** The one that is chosen, itself or by its shortcut. */
function chosenConference(at: Place): string | null {
  const [kind, id = ''] = (at.chosen[0] ?? '').split(/:(.*)/s);
  if (kind === 'conf') return id;
  if (kind !== 'shortcut') return null;
  const cut = desk.get()?.shortcuts.find((s) => s.id === id);
  return cut?.kind === 'conference' ? cut.target : null;
}
const windowOf = (at: Place): string | null => (OURS.has(at.kind) ? at.given['id'] ?? null : null);
const conferenceAt = (at: Place): string | null => chosenConference(at) ?? windowOf(at) ?? spots(at)[0]?.conference ?? null;

// ── Opening ──
export function openConference(id: string, from: Element | null = null): unknown {
  return open(conferences().find((c) => c.id === id)?.kind === 'library' ? 'files' : 'conf', { id }, { from });
}
/** News that is only an address opens that address, once the person says yes, and so does a message of whoever runs a BBS. Any other message opens in its window. */
export async function openPost({ conference, n }: Spot, from: Element | null = null): Promise<unknown> {
  const place = conferences().find((c) => c.id === conference), runs = place?.home?.by.id;
  if (place?.kind === 'news' || (runs && rowOf(conference, n)?.from.id === runs)) {
    const one = await askPost(conference, n, new AbortController().signal).catch(() => null), to = one?.state === 'live' && !one.attached.length ? onlyLink(one.body) : null;
    if (one && to) { if (await visit(one.subject, to)) markRead(conference, n); return; }
  }
  return open('post', givenOf(conference, n), { from });
}
/** A press on a row. A message that stays closed says why. */
export function openItem(item: string, win: Win | null): unknown {
  const spot = spotOf(item), from = document.activeElement, shut = spot && whyShut(spot);
  if (shut) { news(win, shut); return; }
  const [place, id, folder] = item.split(':');
  if (place === 'site' && id) { const at = hello.get()?.board.portal?.home; return at && visit(nameOfConference(id), new URL('/', at).href); }
  if (place === 'place' && id && folder) return open('home', { id, folder, in: '1' }, { from });
  return spot ? openPost(spot, from) : item.startsWith('conf:') ? openConference(item.slice(5), from) : undefined;
}

// ── Reading ──
/** The next unread message that opens. What cannot open is passed. */
async function next(at: Place): Promise<void> {
  const id = conferenceAt(at) ?? conferences().find((c) => c.kind !== 'library' && unreadOf(c.id) > 0)?.id;
  if (!id) { news(at.win, LIST.noneLeft); return; }
  const here = at.kind === 'post' || LISTS.has(at.kind) ? spots(at)[0] : undefined, passed = new Set<number>();
  let after = here?.conference === id ? here.n : 0;
  try {
    if (!viewOf(id)) await askView(id, at.win?.signal);
    for (;;) {
      const n = nextUnread(id, after);
      if (n === null || passed.has(n)) break;
      passed.add(n);
      after = n;
      const row = rowOf(id, n);
      if (row && (row.state === 'removed' || row.state === 'refused' || !opens(row, whoAt(id)))) continue;
      // The open message is the last one that was marked unread.
      if (row && at.kind === 'post' && here?.n === n) { markRead(id, n); break; }
      if (row) { await openPost({ conference: id, n }, at.from); return; }
      // Its row was never shown here. The board says whether it opens.
      try { learn(id, [await call('GET /api/conferences/:id/posts/:n', { id, n })]); } catch (e) { if (troubleOf(e)?.kind !== 'refused') throw e; continue; }
      after = n - 1; passed.delete(n);
    }
    news(at.win, LIST.noneLeft);
  } catch (e) { trouble(at.win, e); }
}
async function step(at: Place, way: 1 | -1): Promise<void> {
  const spot = spots(at)[0], win = at.win;
  if (!spot || !win) return;
  const all = [], id = spot.conference, { signal } = win;
  try {
    if (!viewOf(id)) await askView(id, signal);
    // Find shows a message whose row was never here. The board says which discussion it belongs to.
    const { thread } = rowOf(id, spot.n) ?? learnPost(id, await call('GET /api/conferences/:id/posts/:n', { id, n: spot.n }, undefined, { signal }));
    for (let after = 0, more = true; more;) {
      const got = await call('GET /api/conferences/:id/posts', { id }, { thread, ...(after ? { after } : {}) }, { signal });
      all.push(...learn(id, got.rows));
      const last = Math.max(after, ...got.rows.map((r) => r.n));
      more = got.more && last > after;
      after = last;
    }
    const n = stepIn(all, spot.n, way, whoAt(id));
    if (n === null) news(win, way === 1 ? POST.last : POST.first); else await openPost({ conference: id, n }, at.from);
  } catch (e) { tellTrouble(win, e); }
}
function flag(at: Place): void {
  const all = spots(at), unread = all.some((s) => isUnread(s.conference, s.n));
  for (const { conference, n } of all) if (unread) markRead(conference, n); else markUnread(conference, n);
  say(unread ? LIST.markedRead : LIST.markedUnread);
}

// ── Writing ──
type To = Audience | 'forward';
const one = (at: Place): Spot | null => { const all = spots(at); return all.length === 1 ? all[0]! : null; };
const mayAnswer = (to: To): Can => (at) => { const s = one(at), row = s && rowOf(s.conference, s.n); return Boolean(s && row && answers(row, whoAt(s.conference), to)); };
const answer = (to: To, quote = false): Command['run'] => async (at) => {
  const s = one(at);
  // The preview shows the message already: the answer is written there.
  if (!s || (to === 'conference' && !quote && at.win && besides.get(at.win)?.(s.n))) return;
  try { await answerTo({ kind: 'post', ...s }, to, quote, at.from); } catch (e) { if (at.win) tellTrouble(at.win, e); }
};
const mayPost: Can = (at) => { const id = conferenceAt(at); return Boolean(me() && id && viewOf(id)?.can.post); };
// The address is given and nobody has written yet: the window closes with no question.
const write: Command['run'] = async (at) => { const id = conferenceAt(at); const folder = at.kind === 'home' && at.given['id'] === id ? at.given['folder'] : undefined;
  if (id) await newDraft({ to: [{ kind: 'conference', id, name: nameOfPlace(id, folder), ...(folder && { folder }) }] }, at.from, true); };

// ── Deciding ──
const all = (test: (row: NonNullable<ReturnType<typeof rowOf>>, spot: Spot) => boolean): Can => (at) => {
  const list = spots(at);
  // One window asks one reason for one conference.
  return Boolean(me()) && list.length > 0 && list.every((s) => { const row = rowOf(s.conference, s.n); return s.conference === list[0]!.conference && row !== undefined && test(row, s); });
};
const mine = (s: Spot): boolean => rowOf(s.conference, s.n)?.from.id === me()?.id;
const reason = (act: 'refuse' | 'remove', at: Place): unknown => { const list = spots(at);
  return open('reason', { id: list[0]!.conference, n: list.map((s) => s.n).join(','), act }, { from: at.from }); };
async function decide(at: Place, sentence: string, run: (s: Spot) => Promise<unknown>): Promise<void> {
  const list = spots(at);
  try { for (const s of list) await run(s); news(at.win, sentence); } catch (e) { if (at.win) tellTrouble(at.win, e);
    } finally { for (const id of new Set(list.map((s) => s.conference))) changed(id); }
}
async function remove(at: Place): Promise<void> {
  if (!spots(at).every(mine)) { await reason('remove', at); return; }
  if (await ask({ title: REASON.own, text: REASON.ownText, choices: [['remove', REASON.removeIt], ['keep', REASON.keep]], main: 'keep', danger: 'remove' }) !== 'remove') return;
  await decide(at, POST.gone, ({ conference: id, n }) => call('POST /api/conferences/:id/remove', { id }, { n }));
}
/** The board decides again when a message comes back: it may wait for approval, or stay closed after a report. */
async function restore(at: Place): Promise<void> {
  const list = spots(at);
  let words: string = POST.restored;
  try {
    for (const { conference: id, n } of list) {
      await call('POST /api/conferences/:id/restore', { id }, { n });
      const { state } = learnPost(id, await call('GET /api/conferences/:id/posts/:n', { id, n }));
      if (state === 'pending') words = POST.backWaiting; else if (state === 'folded') words = POST.backFolded;
    }
    news(at.win, words);
  } catch (e) { if (at.win) tellTrouble(at.win, e, { reader: POST.onlyReads }); } finally { for (const id of new Set(list.map((s) => s.conference))) changed(id); }
}
/** The date begins with the newest. */
async function sort(at: Place): Promise<void> {
  const list = at.win && orders.get(at.win), now = list?.sort();
  if (!list) return;
  const by = await ask({ title: LIST.sort, text: LIST.sortText, main: now?.by ?? 'thread',
    choices: [['thread', LIST.byThread], ['who', LIST.byWho], ['size', LIST.bySize], ['subject', LIST.bySubject], ['at', LIST.byAt]] });
  if (by) await list.order(isSort(by) ? { by, down: now?.by === by ? !now.down : by === 'at' } : null);
}

export const commands: readonly Command[] = [
  command('open', (at) => { const item = at.chosen[0] ?? '', spot = spotOf(item); return spot ? mayOpen(spot.conference, spot.n) : /^(?:conf|place):/.test(item); },
    (at) => void openItem(at.chosen[0]!, at.win)),
  command('next', (at) => Boolean(me()) && !['mail', 'read', 'folder'].includes(at.kind), next),
  command('next-thread', (at) => one(at) !== null, (at) => step(at, 1)),
  command('prev-thread', (at) => one(at) !== null, (at) => step(at, -1)),
  command('flag', all((row, s) => opens(row, whoAt(s.conference))), flag),
  command('read-all', (at) => Boolean(me()) && unreadOf(conferenceAt(at) ?? '') > 0, (at) => { markAll(conferenceAt(at)!); news(at.win, LIST.allRead); }),
  command('sort', (at) => Boolean(at.win && orders.has(at.win)), sort),
  command('reply', mayAnswer('conference'), answer('conference')),
  command('reply-sender', mayAnswer('sender'), answer('sender')),
  command('reply-conference', mayAnswer('conference'), answer('conference')),
  command('reply-all', mayAnswer('all'), answer('all')),
  command('quote', mayAnswer('conference'), answer('conference', true)),
  command('forward', mayAnswer('forward'), answer('forward')),
  command('post', mayPost, write),
  command('compose', (at) => (LISTS.has(at.kind) || at.kind === 'post') && mayPost(at), write),
  command('about', (at) => conferenceAt(at) !== null, (at) => void open('about', { id: conferenceAt(at)! }, { from: at.from })),
  command('access', (at) => Boolean(me() && conferenceAt(at)), (at) => void open('access', { id: conferenceAt(at)! }, { from: at.from })),
  command('leave-conference', (at) => { const id = conferenceAt(at); return id !== null && mayLeave(id); }, (at) => leaveConference(conferenceAt(at)!, at.win)),
  command('new-conference', () => me()?.standing === 'member', (at) => { const inside = at.kind === 'conf' ? at.given['id'] : undefined;
    void open('new-conference', inside ? { inside } : {}, { from: at.from }); }),
  command('announce', (at) => ['conf', 'home'].includes(at.kind) && viewOf(at.given['id'] ?? '')?.can.read === true && announces(at.given['id'] ?? ''),
    (at) => void open('new-announcement', { id: at.given['id'] ?? '' }, { from: at.from })),
  command('approve', all((row, s) => approves(row, whoAt(s.conference))),
    (at) => decide(at, POST.approved, async ({ conference: id, n }) => {
      await call('POST /api/conferences/:id/decide', { id }, { n, yes: true });
      decided.set({ conference: id, n, how: { state: 'live' } });
    })),
  command('refuse', all((row, s) => approves(row, whoAt(s.conference))), (at) => void reason('refuse', at)),
  // One act under two names: Edit says « Delete », and Conference says « Remove ».
  ...['remove', 'delete'].map((name) => command(name, all((row, s) => removes(row, whoAt(s.conference))), remove)),
  command('restore', all((row, s) => restores(row, whoAt(s.conference))), restore),
];
