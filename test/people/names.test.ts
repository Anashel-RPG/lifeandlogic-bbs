// follows: proof
import { describe, expect, it } from 'vitest';
import { claimOf, keyOf, partsOf, plainOf, tidy, wordsOf, wrongWith } from '../../workers/bbs/src/people/names';

const BOARD = 'Life and Logic BBS', why = (name: string) => wrongWith(tidy(name), BOARD)?.why ?? 'yes';

describe('a name', () => {
  it('is the same one whatever its capitals, accents, spaces, hyphens and look-alike letters', () => {
    for (const name of ['MARIE PERREAULT', 'marie-perreault', 'Márie  Pèrreault', 'Marie.Perreault', 'Mаrie Perreault']) expect(keyOf(name), name).toBe(keyOf('Marie Perreault'));
    expect(keyOf('Marie Perrault')).not.toBe(keyOf('Marie Perreault'));
    expect(keyOf('Straße')).toBe(keyOf('Strasse'));
  });
  it('is refused in one word when it is empty, too short, or written with signs or with two alphabets', () => {
    expect(['', '   ', 'A', "'", 'Ann <b>', 'Ann@Bell', 'Ann 🙂', 'Mаrie'].map(why)).toEqual(['empty', 'empty', 'short', 'short', 'letters', 'letters', 'letters', 'letters']);
    expect(["Zoé O'Brien-Roy", '김하늘', 'Иван Петров', 'J. R. Bell 2', 'Li'].map(why)).toEqual(['yes', 'yes', 'yes', 'yes', 'yes']);
  });
  it('is kept for the board when it could pass for the board or its operator', () => {
    for (const name of ['Life and Logic', 'life & logic'.replace('&', 'and'), 'The Life and Logic Team', 'Operator', '0PERATOR', 'Operator 2', 'Opérateur', 'former member', 'Sysop',
      'Life and Logic BBS']) expect(why(name), name).toBe('kept');
    expect(['Operetta', 'Newson', 'Alma', 'Guestin'].map(why)).toEqual(['yes', 'yes', 'yes', 'yes']);
    expect(wrongWith('Harbour Light', 'Harbour Light')?.why).toBe('kept');
  });
  // What a stranger could try, to take the name of the operator, of a member or of the board. `taken`: the key is the one of the name that somebody has.
  const HELD = new Set(['Night Desk', 'Alex Grant'].map((name) => claimOf(name).key)), answer = (name: string) => wrongWith(tidy(name),
    BOARD)?.why ?? (HELD.has(claimOf(tidy(name)).key) ? 'taken' : 'yes');
  it('with a letter that nobody sees is refused', () => {
    const unseen = ['\u{FE0F}', '\u{E0100}', '\u3164', '\u115F', '\uFFA0', '\u17B4', '\u180B', '\u034F', '\u200D', '\u00AD', '\u202E', '\u200B', '\u2060', '\u2800', '\uE000'];
    for (const c of unseen) expect([`Night${c} Desk`, `Oper${c}ator`, `Life${c} and Logic`].map(answer), c.codePointAt(0)!.toString(16)).toEqual(['letters', 'letters', 'letters']);
    expect(['\u3164\u3164', '\u0301\u0301', 'Life an\u{FE0F}d Logic BBS', 'Night Desk', 'Operator'].map(answer)).toEqual(['letters', 'short', 'letters', 'taken', 'kept']);
  });
  it('that looks like another one is refused', () => {
    const tried: readonly (readonly [name: string, answer: string])[] = [
      ['O\u1D18\u1D07\u0280\u1D00\u1D1B\u1D0F\u0280', 'kept'], ['\uA4F3\uA4D1\uA4F0\uA4E3\uA4EE\uA4D4\uA4F3\uA4E3', 'kept'], ['Operat\u0585r', 'letters'],
      ['\u041E\u0440\u0435\u0433\u0430\u0442\u043E\u0433', 'kept'], ['Ni\u0261ht Desk', 'taken'], ['\u0251lex Grant', 'taken'], ['AIex Grant', 'taken'], ['A1ex Grant', 'taken'],
      ['The Operator', 'kept'],
      ['Board Operator', 'kept'], ['Night Desk Operator', 'kept'], ['\uFF2E\uFF49\uFF47\uFF48\uFF54 \uFF24\uFF45\uFF53\uFF4B', 'taken'], ['night-desk', 'taken'], ['Nìght Dësk', 'taken'],
      ['Night D\u0435sk', 'letters'], ['Night\u02BC Desk', 'taken'], ['A\u0661ex Grant', 'letters'], ['\u03A4\u0395\u0391\u039C', 'kept'], ["L'Opérateur", 'kept'],
      ['Ann 0perat0r', 'kept'], ['Oper ator', 'kept'],
      ['The Oper ator', 'kept'], ['1Operator', 'kept'], ['Harbour BBS', 'kept'], ['Ann\uAE40', 'letters'], ['\u0418\u0432\u0430\u043D Bell', 'letters'], ['Night De5k', 'yes'],
      ['\u2C9F\u2CA3\u2C89', 'letters'],
    ];
    expect(tried.map(([name]) => [name, answer(name)])).toEqual(tried);
    expect(keyOf('0live')).toBe(keyOf('Olive'));
    expect(keyOf('Bernie')).not.toBe(keyOf('Bemie'));
    expect(keyOf('\u5DE5\u30EA\u529B')).toBe(keyOf('\u30A8\u30EA\u30AB')); // Erika, with two Chinese signs
    expect(plainOf('Lea Bell')).toBe('leabell');
  });
  it('is welcome in every language', () => {
    const honest = [
      "Zoé O'Brien-Roy", 'Élodie Lévesque', 'François D’Amour', 'Jean-Marc St-Onge', 'Ian Bell', 'Ann Guest', 'Ann Tea M.', 'Nguyễn Thị Hoa', 'İbrahim Yılmaz', 'Łukasz Żak', 'Jürgen Groß',
      '김하늘', '김 하늘', 'Kim 김', 'Иван Петров', 'Елена Соколова', 'Νίκος Παπαδόπουλος', 'Άννα', '田中さくら', '山田 ユーコ', '王小明',
      'علي حسن', 'דוד לוי', 'अनिता शर्मा', 'สมชาย ใจดี', 'Արամ Պետրոսյան', 'ნინო ბერიძე', 'ᐃᓄᒃ',
    ];
    for (const name of honest) expect(answer(name), name).toBe('yes');
  });
  it('of the operator can carry a word that the board keeps, and nothing else changes for them', () => {
    expect(['Night Desk Operator', 'Oper\u{FE0F}ator', ''].map((name) => wrongWith(name, BOARD, true)?.why ?? 'yes')).toEqual(['yes', 'letters', 'empty']);
  });
  it('has one space between two words and 32 letters at most', () => {
    expect(tidy('  Ann \t Bell ')).toBe('Ann Bell');
    expect([...tidy('é'.repeat(50))]).toHaveLength(32);
  });
  it('is found by its words, without accents, and by the whole of a word with an apostrophe', () => {
    expect(wordsOf("Zoé O'Brien")).toEqual(['zoe', 'obrien', 'o', 'brien']);
    expect(partsOf("  PÉ  ma ")).toEqual(['pe', 'ma']);
  });
});
