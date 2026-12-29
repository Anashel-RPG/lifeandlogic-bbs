// follows: simple, rule
// How letters are compared in a conference, on the board and on the page: without accents and without capitals.
/** What a list is sorted by, and what the filter looks into. */
export const folded = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().slice(0, 80);
/** A title without the signs of an answer before it. */
export const bareTitle = (subject: string): string => subject.replace(/^(?:re(?:\(\d{1,4}\))?:\s*)+/i, '');
/** An answer stands beside what it answers. */
export const titleKey = (subject: string): string => folded(bareTitle(subject));
/** Whether a word of this text begins with these letters. Both are folded. */
export function begins(text: string, letters: string): boolean {
  for (let at = text.indexOf(letters); at >= 0; at = text.indexOf(letters, at + 1)) if (!/[\p{L}\p{N}]$/u.test(text.slice(0, at))) return true;
  return false;
}
