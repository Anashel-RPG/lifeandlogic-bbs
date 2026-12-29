// follows: proof
// Every sentence that says something about data, wherever it is written, with its proof. tools/accept/58.mjs and test/public/facts.test.ts read this list.
import { ARRIVAL, CARD, JOIN, SENT } from './join';
import { LETTERS, type Letter } from './letters';
import { CLOSED_COUNTRY, NOT_FOUND, SUSPENDED } from './pages';
import { PRIVACY } from './privacy';
import { isFact, saysOf, type Block, type Fact, type Paper, type Sentence } from './say';
import { TERMS } from './terms';

const ofBlocks = (blocks: readonly Block[]): Sentence[] => blocks.flatMap((b) => [...saysOf(b)]);
export const PAPERS: Readonly<Record<string, Paper>> = { terms: TERMS, privacy: PRIVACY, closedCountry: CLOSED_COUNTRY, notFound: NOT_FOUND, suspended: SUSPENDED };

/** Every sentence in two languages, with the place where it is written. */
export const SENTENCES: readonly { readonly at: string; readonly sentence: Sentence }[] = [
  ...Object.entries(PAPERS).flatMap(([name, paper]) => [
    { at: `${name}.title`, sentence: paper.title },
    ...paper.parts.flatMap((p) => [p.title, ...ofBlocks(p.blocks)].map((sentence) => ({ at: `${name}.${p.id}`, sentence }))),
  ]),
  ...Object.entries<Letter>(LETTERS).flatMap(([name, letter]) => [letter.subject, ...ofBlocks(letter.blocks)].map((sentence) => ({ at: `letters.${name}`, sentence }))),
  ...Object.entries({ CARD, SENT, ARRIVAL, JOIN }).flatMap(([name, table]) => Object.entries<Sentence>(table).map(([key, sentence]) => ({ at: `join.${name}.${key}`, sentence }))),
];
export const FACTS: readonly (Fact & { readonly at: string })[] = SENTENCES.flatMap(({ at, sentence }) => (isFact(sentence) ? [{ at, ...sentence }] : []));
