// follows: rule, simple
// One way to compare words, for the posts, the letters and the page that marks what was found. No accent, no capital, and a word also finds the longer ones that begin with it.

/** The words that must stand side by side, folded: « harbour-map » gives two. The last one may be the beginning of a word. */
export type Phrase = readonly string[];
interface Token { readonly word: string; readonly from: number; readonly to: number }

const MOST_WORDS = 12, PIECE = 160;
const LETTERS: Readonly<Record<string, string>> = { œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', đ: 'd', ł: 'l', ς: 'σ' };
const WORD = /[\p{L}\p{N}\p{M}]+/gu;
/** Chinese and Japanese leave no space between words, so each sign counts as one word there. */
const SIGN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]\p{M}*|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu;

/** The accents leave with everything that is no letter and no figure. NFKD takes a Korean syllable apart, and NFC puts it together again. */
const fold = (word: string): string => word.normalize('NFKD').toLowerCase().replace(/[œæßøđłς]/g, (c) => LETTERS[c] ?? c).replace(/[^\p{L}\p{N}]/gu, '').normalize('NFC');

function* tokensOf(text: string): Generator<Token, void> {
  for (const found of text.matchAll(WORD)) for (const part of found[0].matchAll(SIGN)) {
    const word = fold(part[0]), from = found.index + part.index;
    if (word) yield { word, from, to: from + part[0].length };
  }
}
const foldedOf = (text: string): string[] => Array.from(tokensOf(text), (t) => t.word);

/** The question, cut at its spaces. The same word twice counts once, and what comes after the twelfth is left. */
export function wordsOf(q: string): readonly Phrase[] {
  const all = new Map(q.split(/\s+/u).map(foldedOf).filter((p) => p.length).map((p) => [p.join(' '), p] as const));
  return [...all.values()].slice(0, MOST_WORDS);
}
/** What goes in a full-text table made with `tokenize='unicode61'`. */
export const indexed = (text: string): string => foldedOf(text).join(' ');
/** The question for that table. It holds letters and figures between quotes only, so nobody writes an order of the table in it. */
export const matchOf = (phrases: readonly Phrase[]): string => phrases.map((p) => `"${p.join(' ')}"*`).join(' AND ');

function* found(text: string, phrases: readonly Phrase[]): Generator<{ readonly phrase: number; readonly from: number; readonly to: number }, void> {
  const tokens = [...tokensOf(text)];
  for (let i = 0; i < tokens.length; i++) for (const [phrase, words] of phrases.entries()) {
    const last = words.length - 1, end = tokens[i + last];
    if (end && words.every((w, k) => (k === last ? tokens[i + k]!.word.startsWith(w) : tokens[i + k]!.word === w))) yield { phrase, from: tokens[i]!.from, to: end.to };
  }
}
/** An empty search never matches. Each phrase must occur, but its last word can match the start of a longer word. */
export const holds = (text: string, phrases: readonly Phrase[]): boolean => phrases.length > 0 && new Set(Array.from(found(text, phrases), (f) => f.phrase)).size === phrases.length;

/** Where the words found stand in the text, in order, and never one over the other. */
export function marksIn(text: string, phrases: readonly Phrase[]): readonly (readonly [from: number, to: number])[] {
  const out: [number, number][] = [];
  for (const { from, to } of found(text, phrases)) { const last = out.at(-1); if (last && from <= last[1]) last[1] = Math.max(last[1], to); else out.push([from, to]); }
  return out;
}

/** A stretch of the text around the first word found, on one line, cut between two words. */
export function pieceOf(text: string, phrases: readonly Phrase[]): string {
  const line = text.replace(/\s+/gu, ' ').trim(), first = marksIn(line, phrases)[0]?.[0] ?? 0;
  if (line.length <= PIECE) return line;
  let from = Math.max(0, Math.min(first - 40, line.length - PIECE)), to = Math.min(line.length, from + PIECE);
  const start = line.indexOf(' ', from), end = line.lastIndexOf(' ', to);
  if (from > 0) from = start >= 0 && start < first ? start + 1 : first;
  if (to < line.length && end > first) to = end;
  return `${from > 0 ? '… ' : ''}${line.slice(from, to).toWellFormed().replace(/\uFFFD$/, '').trim()}${to < line.length ? ' …' : ''}`;
}
