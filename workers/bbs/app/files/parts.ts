// follows: rule
// What decides while a file goes up: which parts are missing, how much has arrived, how long to wait, and whether a file chosen again is the same one.
import type { Upload } from '../../src/shapes/files';

export const partsOf = (size: number, part: number): number => Math.max(1, Math.ceil(size / part));
/** Parts start at one. The byte range starts at `from` and stops just before `to`, so the last part can be shorter. */
export const cutOf = (n: number, size: number, part: number): readonly [from: number, to: number] => [(n - 1) * part, Math.min(n * part, size)];
/** The parts that the board does not have, in order. After a cut, only these leave. */
export function missingOf({ size, part, have }: Pick<Upload, 'size' | 'part' | 'have'>): readonly number[] {
  const has = new Set(have);
  return Array.from({ length: partsOf(size, part) }, (_, i) => i + 1).filter((n) => !has.has(n));
}
export const arrivedOf = ({ size, part, have }: Pick<Upload, 'size' | 'part' | 'have'>): number =>
  [...new Set(have)].reduce((sum, n) => { const [from, to] = cutOf(n, size, part); return sum + Math.max(0, to - from); }, 0);

const WAITS = [1_000, 3_000, 10_000, 30_000] as const;
/** The wait before try number `fails` + 1. It never gives up: the person stops a file, or it arrives. */
export const waitOf = (fails: number): number => WAITS[Math.min(Math.max(0, fails - 1), WAITS.length - 1)]!;

/** A file chosen again goes on only when it has the same name and the same size. Its print is compared at the end. */
export const sameFile = (a: { readonly name: string; readonly size: number }, b: { readonly name: string; readonly size: number }): boolean => a.name === b.name && a.size === b.size;

/** What a lost file becomes when one is chosen for it. Another file changes nothing, and `other` stands in its row. */
export const chosenAgain = (was: Parameters<typeof sameFile>[0], file: Parameters<typeof sameFile>[1], other: string): { readonly state: 'going' | 'lost'; readonly why: string } =>
  (sameFile(was, file) ? { state: 'going', why: '' } : { state: 'lost', why: other });

/** What a draft has, for the window that holds it. A refused file is told in its row, and goes with nothing. */
export type State = 'going' | 'paused' | 'ready' | 'refused' | 'lost';
export function heldBy(ids: readonly string[], stateOf: (id: string) => State): { readonly ids: readonly string[]; readonly waiting: boolean } {
  const kept = ids.filter((id) => stateOf(id) !== 'refused');
  return { ids: kept, waiting: kept.some((id) => stateOf(id) !== 'ready') };
}
