// follows: rule
// Which name somebody means. A name that two people share is never guessed.
import type { Addressee } from '../../src/shapes/base';

const folded = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
export type Meant<T extends Addressee> = { readonly one: T } | { readonly several: readonly T[] } | { readonly nobody: true };
/** `rows`: what the board found for these letters. One whole name that is written the same is the one. A part of a name is a choice, even when one line is left. */
export function meant<T extends Addressee>(typed: string, rows: readonly T[]): Meant<T> {
  const same = rows.filter((r) => folded(r.name) === folded(typed));
  if (same.length === 1) return { one: same[0]! };
  return rows.length ? { several: same.length ? same : rows } : { nobody: true };
}
/** One of the words of the name begins with these letters. */
export const begins = (name: string, typed: string): boolean => { const q = folded(typed); return folded(name).startsWith(q) || folded(name).split(' ').some((w) => w.startsWith(q)); };
export const has = (all: readonly Addressee[], one: Addressee): boolean => all.some((a) => a.kind === one.kind && a.id === one.id);
