// follows: simple
import type { At } from './base';

export interface Export { readonly state: 'none' | 'making' | 'ready' | 'failed'; readonly at: At | null; readonly size: number | null; readonly until: At | null;
  readonly path: string | null }
/** `sure` is the name of the account, typed again by its owner. */
export interface Leave { readonly sure: string }
/** What the page shows after a deletion, with no session: the number of the receipt opens it. No name and no address. `left` is null while a store has not answered yet. */
export interface ReceiptView { readonly number: string; readonly asked: At; readonly ended: At | null; readonly stores: readonly { readonly store: string;
  readonly removed: number; readonly left: number | null; readonly visited: At | null; readonly again: At | null }[]; readonly stays: readonly { readonly what: string;
  readonly until: string }[] }
