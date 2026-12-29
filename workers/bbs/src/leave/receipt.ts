// follows: owner, vault, need
// The receipt of an end: a number that says nothing of anybody, dates, and counts. It is a file of its own, because the object that made it empties itself.
import type { At } from '../shapes/base';
import type { ReceiptView } from '../shapes/leave';

/** 32 letters and figures that nobody confuses, 16 times: nobody finds the receipt of somebody else. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', DAY = 86_400_000;
export const RECEIPT = /([A-HJ-NP-Z2-9]{4}-){3}[A-HJ-NP-Z2-9]{4}/;
export const newReceipt = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b, i) => `${i && i % 4 === 0 ? '-' : ''}${LETTERS[b & 31]}`).join('');
export const receiptKey = (number: string): string => `receipts/${number}.json`;

/** What the end knows of one store. `found`: what the visit in hand has removed so far. `left` is null until the store has answered that a visit is over: nobody counted before. */
export interface Visited { readonly removed: number; readonly found: number; readonly left: number | null; readonly visited: At | null; readonly again: At | null }
export const NEVER: Visited = { removed: 0, found: 0, left: null, visited: null, again: null };
/** One page of a visit is done. A visit that found something is followed by another one, a day later. */
export function after(was: Visited, gone: number, more: boolean, now: At, left = 0): Visited {
  const removed = was.removed + gone, found = was.found + gone;
  if (more) return { ...was, removed, found, left: null };
  return { removed, found: 0, left, visited: now, again: was.again === null || found ? now + DAY : was.again };
}

/** What an end leaves, by a key that the page puts in words. It is the same for everybody: nothing here says that a case exists. */
export const STAYS: ReceiptView['stays'] = [
  { what: 'letters', until: 'reader' }, { what: 'opened', until: 'its-end' },
  { what: 'answered-posts', until: 'conference' }, { what: 'receipt', until: 'no-end' }, { what: 'log', until: 'no-end' }, { what: 'counts', until: 'days-31' },
  { what: 'account-number', until: 'no-end' }, { what: 'reports', until: 'no-end' },
  { what: 'barred', until: 'operator' }, { what: 'sealed-for-the-law', until: 'legal-end' }, { what: 'copies', until: 'days-30' },
];
/** Kept for the second visit alone, and gone after it. */
const VISITS: ReceiptView['stays'][number] = { what: 'visit-list', until: 'second-visit' };

export function viewOf(number: string, asked: At, ended: At | null, stores: Readonly<Record<string, Visited>>, over: boolean): ReceiptView {
  const rows = Object.entries(stores).map(([store, { removed, left, visited, again }]) => ({ store, removed, left, visited, again }));
  return { number, asked, ended, stores: rows, stays: over ? STAYS : [VISITS, ...STAYS] };
}
