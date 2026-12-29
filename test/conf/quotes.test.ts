// follows: proof
import { expect, it } from 'vitest';
import { holding, ownLines, unquoted } from '../../workers/bbs/src/conf/quotes';
import { quoted } from '../../workers/bbs/src/mail/rules';

const without = (body: string, said: string): string | null => { const holds = holding(ownLines(said)); return unquoted(body, (line) => holds(line) > 0); };

it('finds the words however the quote was cut, joined, spaced or deepened', () => {
  const said = 'The harbour opens at noon, and the lamp is lit.\r\nBring the old map.'.replace(/\r/g, '');
  for (const quote of [
    quoted(said), quoted(quoted(quoted(said))), '> > The harbour opens at noon, and the lamp is lit.', '>The harbour opens', '> The harbour opens at noon, and\n> the lamp is lit.',
    '> The  harbour opens at noon,   and the lamp is lit. Bring the old map.', '> … opens at noon …', '> ...the lamp is lit.', '> The harbour opens at noon, and the lamp is lit. (me too)', '> old map',
  ]) expect(without(`${quote}\n\nMine`, said), quote).toBe('> …\n\nMine');
});
it('one mark for each run, and every other line stays as it was, to the space', () => {
  expect(without('> Alpha beta gamma\n>\n> Delta\n>\n> Kept  one\n> Delta\n Mine >  \n> Delta', 'Alpha beta gamma\nDelta')).toBe('> …\n>\n> Kept  one\n> …\n Mine >  \n> …');
  expect(without('> …\n> Delta', 'Delta')).toBe('> …');
});
it('leaves what is not theirs: own words, other quotes, a part of a short word, and what they quoted themselves', () => {
  for (const body of ['Delta', 'I say > Delta', '> Epsilon', '> elt', '>', '> …', '']) expect(without(body, 'Delta')).toBeNull();
  expect(without('>> Words of Cy that Dana quoted', '> Words of Cy that Dana quoted\nDelta')).toBeNull();
  expect(without('> Delta', '')).toBeNull();
});
it('says how close a line is, so that the whole line of one person wins over a part of another', () => {
  const near = holding(['The harbour opens at noon.', 'Yes']);
  expect(['The harbour opens at noon.', 'Yes', 'harbour opens at', 'The harbour opens at noon. I will come.', 'Yesterday', 'No'].map(near)).toEqual([3, 3, 2, 1, 0, 0]);
});
it('a post as long as the board allows is read in a moment', () => {
  const said = Array.from({ length: 4000 }, (_, i) => `Line ${i} of a very long text, ${i * 7}`).join('\n'), other = quoted(said.replaceAll('Line', 'Rows'));
  const near = holding(ownLines(said)), holds = (line: string): boolean => near(line) > 0, from = performance.now();
  expect(unquoted(other, holds)).toBeNull();
  expect(unquoted(quoted(said), holds)).toBe('> …');
  console.log(`MEASURE quotes: ${other.length} letters against ${said.length} in ${Math.round(performance.now() - from)} ms`);
});
