// follows: rule, simple
// What the Directory shows and what was chosen in it, as plain values. The page draws them.
import type { Addressee } from '../../src/shapes/base';

const folded = (text: string): string => text.normalize('NFKD').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const parts = (text: string): string[] => folded(text).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
/** The same rule as the board's for people: each part that was typed starts a word of the name, in any order. */
export function matches(name: string, typed: string): boolean {
  const words = parts(name), asked = parts(typed);
  return typed.trim() === '' || (asked.length > 0 && asked.every((part) => words.some((word) => word.startsWith(part))));
}
export const itemOf = ({ kind, id }: Pick<Addressee, 'kind' | 'id'>): string => `${kind === 'person' ? 'person' : 'conf'}:${id}`;

interface Chosen { readonly one: Addressee; /** What was typed when it was chosen. */ readonly typed: string }
/** The names chosen so far. A name that another search no longer shows stays chosen, until somebody takes it away. */
export class Picks {
  readonly #all = new Map<string, Chosen>();
  get size(): number { return this.#all.size; }
  get list(): readonly Addressee[] { return [...this.#all.values()].map(({ one }) => one); }
  /** Whether a chosen name is out of the list now: the page then names them all above it. */
  hidden(shown: ReadonlySet<string>): boolean { return [...this.#all.keys()].some((item) => !shown.has(item)); }
  has(item: string): boolean { return this.#all.has(item); }
  /**
   * The list says which of its rows are chosen. A new row takes the place of those chosen for the same typed words, and leaves the names of an earlier
   * search. When no row is new, the ones that are missing were taken away on purpose. The names that the list does not show are left alone.
   */
  chose(items: readonly string[], shown: ReadonlyMap<string, Addressee>, typed: string): void {
    const adds = items.some((item) => !this.#all.has(item));
    for (const item of shown.keys()) if (!items.includes(item) && (!adds || this.#all.get(item)?.typed === typed)) this.#all.delete(item);
    for (const item of items) { const one = shown.get(item); if (one && !this.#all.has(item)) this.#all.set(item, { one, typed }); }
  }
  remove(item: string): void { this.#all.delete(item); }
}
