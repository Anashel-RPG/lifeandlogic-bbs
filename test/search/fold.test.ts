// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { holds, indexed, marksIn, matchOf, pieceOf, wordsOf } from '../../workers/bbs/src/search/fold';

const marked = (text: string, q: string): string[] => marksIn(text, wordsOf(q)).map(([from, to]) => text.slice(from, to));

describe('one way to compare words', () => {
  it('no accent, no capital, letters written as two', () => {
    expect(indexed('Élan, CŒUR; Straße ﬁn')).toBe('elan coeur strasse fin');
    expect(marked('Le Cœur de l’été', 'COEUR ete')).toEqual(['Cœur', 'été']);
  });
  it('a word finds the longer ones, and never the middle of one', () => {
    expect(marked('Harbour, harbours, inharbour', 'harb')).toEqual(['Harbour', 'harbours']);
    expect(holds('cat dog', wordsOf('dog cat'))).toBe(true);
    expect(holds('cat', wordsOf('dog cat'))).toBe(false);
    expect(holds('anything', wordsOf(' ,;! '))).toBe(false);
  });
  it('what is written in one piece stands side by side', () => {
    expect(marked('tide-table.pdf and table tide', 'tide-table.pdf')).toEqual(['tide-table.pdf']);
  });
  it('Japanese, Chinese and Korean are found inside a sentence', () => {
    expect(marked('港の灯台は赤い', '灯台')).toEqual(['灯台']);
    expect(holds('등대가 켜졌다', wordsOf('등대'))).toBe(true);
  });
  it('the question holds words between quotes only, twelve at most, each one once', () => {
    expect(matchOf(wordsOf('red" OR Red NOT'))).toBe('"red"* AND "or"* AND "not"*');
    expect(wordsOf(Array.from({ length: 30 }, (_, i) => `w${i}`).join(' '))).toHaveLength(12);
  });
  it('the piece shows the word found, on one line, and stays short', () => {
    const text = `${'before '.repeat(60)}\n beacon ${'after '.repeat(60)}`, piece = pieceOf(text, wordsOf('beacon'));
    expect(piece).toMatch(/^… .*beacon.* …$/);
    expect(piece.length).toBeLessThan(170);
    expect(pieceOf('Short text.', wordsOf('nothing'))).toBe('Short text.');
    expect(pieceOf('x'.repeat(500), wordsOf('x')).length).toBeLessThan(170);
  });
});
