// follows: rule
// The results in their order, the one that is chosen, and the window that each one opens. No page and no network here.
import { SAY } from './words';
import type { Hit } from '../../src/shapes/search';

export interface Trail { readonly q: string; readonly hits: readonly Hit[]; readonly at: number }
interface Opens { readonly kind: 'post' | 'read'; readonly given: Readonly<Record<string, string>> }

/** The name of a row. The same file can hang in two places, so its place is part of the name. It is not `file:`, which other windows act on. */
export function itemOf({ target: t }: Hit): string {
  if (t.kind === 'post') return `post:${t.conference}:${t.n}`;
  if (t.kind === 'letter') return `letter:${t.id}`;
  if (t.kind === 'file') return `attached:${t.file}:${'letter' in t.in ? t.in.letter : `${t.in.conference}:${t.in.n}`}`;
  return `${t.kind}:`;
}
/** A file opens the message that holds it, where it is seen and downloaded. */
export function opensOf({ target: t }: Hit): Opens | null {
  if (t.kind === 'post') return { kind: 'post', given: { id: t.conference, n: String(t.n) } };
  if (t.kind === 'letter') return { kind: 'read', given: { id: t.id } };
  if (t.kind !== 'file') return null;
  return 'letter' in t.in ? { kind: 'read', given: { id: t.in.letter } } : { kind: 'post', given: { id: t.in.conference, n: String(t.in.n) } };
}
/** Two results can open the same message: itself, and a file that hangs from it. */
export const sameWindow = (a: Opens | null, b: { readonly kind: string; readonly given: Readonly<Record<string, string>> }): boolean =>
  a !== null && a.kind === b.kind && a.given['id'] === b.given['id'] && a.given['n'] === b.given['n'];

/** The place of the result after or before the chosen one that opens another message, or null at the end. */
export function stepFrom({ hits, at }: Trail, by: 1 | -1, other = false): number | null {
  const now = hits[at] ? opensOf(hits[at]) : null;
  for (let i = at + by; i >= 0 && i < hits.length; i += by) { const to = opensOf(hits[i]!); if (!other || (to && !(now && sameWindow(now, to)))) return i; }
  return null;
}
/** Fresh and saved results can both use the original heading, so the page translates it for display. */
export const fullPlace = (place: string): string => place.replace(/^Conferences › /, `${SAY.conferences} › `);
/** The last name of a place. The whole way stands under the list, and is read with the row. */
export const shortPlace = (place: string): string => (fullPlace(place).startsWith(`${SAY.conferences} › `) ? place.slice(place.lastIndexOf(' › ') + 3) : place);
