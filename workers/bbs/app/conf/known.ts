// follows: edge, home, simple
// What this page knows of the conferences: the view of each one that a window asked for, and the rows that a list showed. The commands read it, and the server decides again.
import type { Above, Post, PostRow, ConferenceView } from '../../src/shapes/conf';
import { call, isOff, troubleOf } from '../kit/api';
import { cell } from '../kit/cell';
import { hereAt } from '../kit/lines';
import { conferences, homes, isBlocked, me, setNewest, tell, unreadOf } from '../kit/store';
import { h, type Kid } from '../kit/dom';
import type { Command, Given, Place, Win } from '../kit/types';
import type { Sort } from '../kit/lists';
import { number } from '../kit/words';
import { opens, pause, whoIn, whyClosed, type Who } from './order';
import { LIST } from './words';

const views = new Map<string, ConferenceView>(), rows = new Map<string, PostRow>(), MOST = 5_000;
const keyOf = (conference: string, n: number): string => `${conference}:${n}`;

export const viewOf = (id: string): ConferenceView | undefined => views.get(id);
export async function askView(id: string, signal?: AbortSignal): Promise<ConferenceView> {
  try {
    const view = await call('GET /api/conferences/:id', { id }, undefined, signal ? { signal } : {});
    views.set(id, view);
    setNewest(id, view.last);
    return view;
  } catch (e) {
    // The right ended, or the conference is gone: no command may lean on what was known.
    if (troubleOf(e)?.kind === 'refused') views.delete(id);
    throw e;
  }
}
export const learnView = (view: ConferenceView): void => { views.set(view.id, view); };
export const forgetView = (id: string): void => { views.delete(id); };

/** Somebody that the reader blocked is folded here, and never by the board. */
const seen = <T extends PostRow>(row: T): T => (row.state === 'live' && isBlocked(row.from.id) ? { ...row, state: 'folded' } : row);
export function learn<T extends PostRow>(conference: string, list: readonly T[]): T[] {
  if (rows.size > MOST) rows.clear();
  return list.map((raw) => { const row = seen(raw); rows.set(keyOf(conference, row.n), row); return row; });
}
export const rowOf = (conference: string, n: number): PostRow | undefined => rows.get(keyOf(conference, n));
export const learnPost = (conference: string, post: Post): Post => learn(conference, [post])[0]!;
/** Without the network, a message that was read beside the list opens in its own window too, and the other way round. */
export async function askPost(id: string, n: number, signal: AbortSignal): Promise<Post> {
  const one = call('GET /api/conferences/:id/posts/:n', { id, n }, undefined, { signal });
  return learnPost(id, await one.catch(async (e) => { if (!isOff(e)) throw e; return (await call('GET /api/conferences/:id/posts/:n/above', { id, n }, undefined, { signal })).post; }));
}
export async function askAbove(id: string, n: number, signal: AbortSignal): Promise<Above & { readonly part?: true }> {
  const got = await call('GET /api/conferences/:id/posts/:n/above', { id, n }, undefined, { signal }).catch(async (e) => {
    if (!isOff(e)) throw e; return { post: await call('GET /api/conferences/:id/posts/:n', { id, n }, undefined, { signal }), above: [], more: false, part: true } as const; });
  return { ...got, post: learnPost(id, got.post), above: got.above.map((one) => learnPost(id, one)) };
}

const NOTHING = { list: false, read: false, download: false, post: false, approve: false, remove: false, rights: false } as const;
export function whoAt(conference: string): Who { const view = views.get(conference), id = me()?.id ?? null; return view ? whoIn(id, view) : { id, can: NOTHING }; }
/** Who writes the announcements: the operators of the board, and whoever runs a BBS in it. */
export const announces = (id: string): boolean => { const view = viewOf(id); return view?.home ? view.can.rights : me()?.operator === true; };
export const nameOfConference = (id: string): string => conferences().find((c) => c.id === id)?.name ?? views.get(id)?.name ?? homes().find((c) => c.id === id)?.name ?? LIST.board;
/** « Radios (The Lark Nest) », as an address writes a folder. */
export function nameOfPlace(id: string, folder?: string): string { const one = views.get(id)?.home?.folders.find((f) => f.id === folder); return one ? `${one.name} (${nameOfConference(id)})` : nameOfConference(id); }
/** False when we know that it stays closed for this person. What we do not know yet may open. */
export function mayOpen(conference: string, n: number): boolean { const row = rowOf(conference, n); return !row || !views.has(conference) || opens(row, whoAt(conference)); }

/** What this person just decided about a message. The windows that show it say so with the sentence of the act, and then they ask the board. */
export interface Decided { readonly conference: string; readonly n: number; readonly how: Pick<Post, 'state' | 'why'> }
export const decided = cell<Decided | null>(null);

// ── What the line says ──
const acted = new Map<string, number>();
/** This person changed something here: their windows ask again now. */
export function changed(conference: string): void { acted.set(conference, performance.now()); tell(`conf:${conference}`); }
/** A word of the line reaches every reader together, so each page waits its own short moment. */
export function calm(conference: string, signal: AbortSignal): Promise<void> {
  const wait = pause(acted.get(conference) ?? -Infinity, performance.now(), Math.random(), hereAt(conference));
  return wait <= 0 || signal.aborted ? Promise.resolve() : new Promise((done) => {
    const go = (): void => { clearTimeout(timer); signal.removeEventListener('abort', go); done(); }, timer = setTimeout(go, wait);
    signal.addEventListener('abort', go);
  });
}

// ── Where the person is ──
export interface Spot { readonly conference: string; readonly n: number }
export const givenOf = (conference: string, n: number): Given => ({ id: conference, n: String(n) });
export const itemOf = (conference: string, n: number): string => `post:${conference}:${n}`;
export function spotOf(item: string): Spot | null { const [, conference, n] = /^post:([^:]+):(\d+)$/.exec(item) ?? []; return conference && n ? { conference, n: Number(n) } : null; }
/** The messages of a command: the one that is open, or those that are chosen. */
export function spots(at: Place): Spot[] {
  if (at.kind === 'post') { const { id, n } = at.given; return id && n ? [{ conference: id, n: Number(n) }] : []; }
  return at.chosen.map(spotOf).filter((s) => s !== null);
}
/** Why a row does not open, in words. Null: it opens, or we do not know it. */
export function whyShut({ conference, n }: Spot): string | null {
  const row = rowOf(conference, n);
  return row && views.has(conference) ? whyClosed(row, whoAt(conference)) : null;
}
/** The windows that show the chosen message beside their list. Each one opens a place to write under it, and says whether it did. */
export const besides = new WeakMap<Win, (n: number) => boolean>();
/** The lists that are open, for the command that changes their order. */
export const orders = new WeakMap<Win, { readonly sort: () => Sort | null; order(sort: Sort | null): Promise<void> }>();

// ── The bands ──
/** The name, what is unread, and who is here, as the model writes them. A visitor has no marks, so nothing is counted. */
/** `whole`: this window shows all of it. A folder of a BBS shows a part, and the count of the whole would mislead there. */
export const summaryOf = (id: string, more: Kid = null, whole = true, found: Kid = null): Kid => {
  const who = me(), unread = unreadOf(id);
  return [`${nameOfConference(id)} \u00a0`, found, who && whole ? h('b', { data: { count: id } }, LIST.unread(number(unread))) : null, more,
    who ? h('span', { data: { member: '' } }, who.name) : null];
};
/** A tool that cannot act here shows it. `mine`: the commands of this area, which are the ones that the rights change. */
export function setTools(win: Win, mine: readonly Command[], at: Place): void {
  for (const tool of win.frame.querySelectorAll<HTMLElement>(':scope > .toolbar [data-go]')) {
    const all = mine.filter((c) => c.name === tool.dataset.go);
    if (!all.length || !me()) continue;
    if (all.some((c) => c.can(at))) tool.removeAttribute('aria-disabled'); else tool.setAttribute('aria-disabled', 'true');
  }
}
