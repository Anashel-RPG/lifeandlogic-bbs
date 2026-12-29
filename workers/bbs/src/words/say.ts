// follows: simple, rule
// How a long text is written down: sentences, paragraphs, lists and headings, as data. The page makes nodes with it, and the server makes escaped HTML.
import type { Lang } from '../shapes/base';

/** One sentence in every language, side by side, so that one never changes without the others. Without its Korean, a Korean reader has the English. */
export interface Both { readonly fr: string; readonly en: string; readonly ko: string }
/** A sentence that says what we do with data. `proof` is « area: the fact in the code that makes it true ». */
export interface Fact extends Both { readonly id: string; readonly proof: string }
export type Sentence = Both | Fact;

/** `to` is an address, or a value such as {contact}. */
type Shape<T> =
  | { readonly kind: 'text'; readonly says: readonly T[] }
  | { readonly kind: 'list'; readonly items: readonly T[] }
  | { readonly kind: 'link'; readonly say: T; readonly to: string };
export type Block = Shape<Sentence>;
export interface Part { readonly id: string; readonly title: Both; readonly blocks: readonly Block[] }
/** `dated`: the day of the last change, as 2026-12-25. */
export interface Paper { readonly title: Both; readonly dated?: string; readonly parts: readonly Part[] }

/** The same things in one language, with the values in their places. A paragraph is its sentences: the page joins them with a space. */
export type ReadBlock = Shape<string>;
export interface ReadPart { readonly id: string; readonly title: string; readonly blocks: readonly ReadBlock[] }
export interface ReadPaper { readonly title: string; readonly dated?: string; readonly parts: readonly ReadPart[] }

export const both = (fr: string, en: string, ko = en): Both => ({ fr, en, ko });
export const fact = (id: string, proof: string, fr: string, en: string, ko = en): Fact => ({ id, proof, fr, en, ko });
export const text = <T>(...says: T[]): Shape<T> => ({ kind: 'text', says });
export const list = <T>(...items: T[]): Shape<T> => ({ kind: 'list', items });
export const link = <T>(say: T, to: string): Shape<T> => ({ kind: 'link', say, to });
export const part = (id: string, title: Both, ...blocks: Block[]): Part => ({ id, title, blocks });

/** The values that a text can ask for, as {board}. The board's name, its operator and its contact page come from the settings. */
export type Values = Readonly<Record<string, string | number>>;
const SLOT = /\{([a-z]+)\}/g;

/** Puts each value in its place, once: a value that looks like {contact} stays as the person wrote it. A missing value stops the text before anybody reads it. */
export function fill(sentence: string, values: Values): string {
  return sentence.replace(SLOT, (_, name: string) => {
    if (!Object.hasOwn(values, name)) throw new Error(`the text lacks its value « ${name} »`);
    return String(values[name]);
  });
}

export const isFact = (sentence: Sentence): sentence is Fact => 'proof' in sentence;
/** All the sentences of a block, whatever its kind. */
export const saysOf = <T>(block: Shape<T>): readonly T[] => (block.kind === 'text' ? block.says : block.kind === 'list' ? block.items : [block.say]);
/** The page and the server use the same translation and substitution rules for text, list items and link addresses. */
export function readBlock(block: Block, lang: Lang, values: Values): ReadBlock {
  const one = (sentence: Sentence): string => fill(sentence[lang], values);
  if (block.kind === 'text') return { kind: 'text', says: block.says.map(one) };
  if (block.kind === 'list') return { kind: 'list', items: block.items.map(one) };
  return { kind: 'link', say: one(block.say), to: fill(block.to, values) };
}
export function readPaper(paper: Paper, lang: Lang, values: Values): ReadPaper {
  const parts = paper.parts.map(({ id, title, blocks }) => ({ id, title: fill(title[lang], values), blocks: blocks.map((b) => readBlock(b, lang, values)) }));
  return { title: fill(paper.title[lang], values), ...(paper.dated ? { dated: paper.dated } : {}), parts };
}
/** A paper that exists in one language only, with the values in their places. */
export function fillPaper(paper: ReadPaper, values: Values): ReadPaper {
  const one = (sentence: string): string => fill(sentence, values);
  const blockOf = (b: ReadBlock): ReadBlock => (b.kind === 'text' ? text(...b.says.map(one)) : b.kind === 'list' ? list(...b.items.map(one)) : link(one(b.say), one(b.to)));
  return { ...paper, title: one(paper.title), parts: paper.parts.map((p) => ({ id: p.id, title: one(p.title), blocks: p.blocks.map(blockOf) })) };
}

/** The same blocks as plain text, for a letter and for a message of the board. */
export function plain(blocks: readonly ReadBlock[], lang: Lang): string {
  const before = lang === 'fr' ? '\u00a0:' : ':';
  return blocks.map((b) => (b.kind === 'text' ? b.says.join(' ') : b.kind === 'list' ? b.items.map((i) => `- ${i}`).join('\n') : `${b.say}${before}\n${b.to}`)).join('\n\n');
}
