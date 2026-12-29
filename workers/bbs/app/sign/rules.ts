// follows: rule, quiet
// What the sign-in screens decide, with no page and no network.
import type { At, Lang } from '../../src/shapes/base';
import { opensAt } from '../shell/rules';

/** Windows that never are a way back: the person would come back to the sign-in itself. */
export const CARDS: ReadonlySet<string> = new Set(['splash', 'login', 'sent', 'join', 'suspended']);
/** The address that opens the same window after the sign-in. It is made again from what the board knows, so an address of somebody else gives the first page. */
export function wayBack(next: string): string {
  const [, path = '', hash = ''] = /^(\/(?![/\\])[^?#\s\\]*)(?:\?[^#]*)?(#.*)?$/.exec(next.slice(0, 600)) ?? [];
  const to = path ? opensAt(path, hash) : null;
  if (!to || CARDS.has(to.kind)) return '/';
  return `/#${new URLSearchParams({ open: to.kind, ...to.given }).toString()}`;
}

/** The secret of the letter, when this page was opened by it. */
export const secretIn = (path: string, hash: string): string => (path === '/sign-in' && hash.length > 1 ? hash.slice(1) : '');

/** The device whose app asked for this letter, when the address says so. The page inside an app opens the link itself. */
export const appIn = (search: string, agent: string): string => (agent.includes(' LifeAndLogicBBS/') ? '' : /^\?app=(phone|tablet|computer)$/.exec(search)?.[1] ?? '');
/** The address that an app of the board answers to. */
export const toApp = (link: string): string => `ll-bbs://sign-in#${link}`;

/** The link of somebody else, opened by a member. The person is written before the first dot. A visitor, a new person and a suspended one have nothing here to leave. */
export function isForeign(link: string, here: { readonly id: string; readonly standing: string } | null): boolean {
  const person = /^([\w-]+)\./.exec(link)?.[1];
  return here?.standing === 'member' && person !== undefined && person !== here.id;
}

/** What the page of the link says. `app` leaves the link whole for the app that asked. `other` asks before anything leaves. After a failure, `lost` tries again by itself when the network is back, `silent` has a button for it. */
export type Arrival = 'app' | 'other' | 'working' | 'slow' | 'lost' | 'silent' | 'busy' | 'closed' | 'over';
export function arrivalAfter({ kind, code }: { readonly kind: string; readonly code: string }): Arrival {
  if (kind === 'offline') return 'lost';
  if (kind !== 'refused') return 'silent';
  if (code === 'WAIT') return 'busy';
  // A robot, or a guard in front of the board: the link was not used.
  return code === 'CLOSED' || code === 'NOT_SENT' ? 'closed' : 'over';
}

/** Which sentence says how many messages waited on this device when the suspension came. Null: none did. */
export const unsentAs = (n: number): 'unsentOne' | 'unsentMany' | null => (n < 1 ? null : n === 1 ? 'unsentOne' : 'unsentMany');

/** What the clock of this computer lacks to give the hour of the board. It is read when an answer arrives, and it stays right in a tab that was asleep. */
export const offOf = (board: At, here: At): number => board - here;
/** The button opens this long after the board's own time, so that a request that travels fast is never too early. */
const LATER = 1_000;
/** How long before another letter may be asked. Null: now. */
export function leftUntil({ again, off }: { readonly again: At; readonly off: number }, here: At): { readonly n: number; readonly unit: 's' | 'min' } | null {
  const left = again - here - off;
  if (left <= -LATER) return null;
  const seconds = Math.max(1, Math.ceil(left / 1_000));
  return seconds < 100 ? { n: seconds, unit: 's' } : { n: Math.ceil(seconds / 60), unit: 'min' };
}

/** The terms and the privacy page have an address in English and one in French. */
const PAPERS = { terms: { fr: '/conditions', en: '/terms' }, privacy: { fr: '/confidentialite', en: '/privacy' } } as const;
export type Paper = keyof typeof PAPERS;
/** The same paper in the language of the reader, from the address that Help gives. Any other address stays as it is. */
export const paperFrom = (to: string, lang: Lang): string => { const one = (Object.keys(PAPERS) as Paper[]).find((paper) => PAPERS[paper].en === to); return one ? paperAt(one, lang) : to; };
export const paperAt = (paper: Paper, lang: Lang): string => PAPERS[paper][lang === 'fr' ? 'fr' : 'en'];

/** Only what no address can lack. The letter itself is the proof. */
export const isEmail = (text: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) && text.length <= 254;

export const NAME = { least: 2, most: 30 } as const;
/** What is missing before the board is asked, in the order of the screen: the field, then the word of its sentence. */
export function missing({ name, sixteen, rules }: { readonly name: string; readonly sixteen: boolean; readonly rules: boolean }): readonly (readonly [field: string, why: string])[] {
  const out: (readonly [string, string])[] = [];
  if ([...name.trim()].length < NAME.least) out.push(['name', 'short']);
  if (!sixteen) out.push(['sixteen', 'sixteen']);
  if (!rules) out.push(['rules', 'rules']);
  return out;
}
/** The field that a refusal is about. The others are said for the whole card. */
export const fieldOf = (why: string): string | null => (['taken', 'letters', 'short', 'kept', 'name'].includes(why) ? 'name' : why === 'sixteen' || why === 'rules' ? why : null);
