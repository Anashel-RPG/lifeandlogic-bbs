// follows: simple
// A Korean particle has two forms, and the last sound of the word before it chooses one: « 사진을 », « 메시지를 ». A name that a member typed can end in any alphabet.
const FORMS = { '을': '를', '이': '가', '은': '는', '과': '와', '으로': '로' } as const;
/** The figures that end in a consonant when they are read aloud: 영, 일, 삼, 육, 칠, 팔. */
const CLOSED_FIGURE = /[013678]$/, FIGURE_IN_L = /[178]$/;
/** Latin names end in a consonant sound most often after these letters, as Koreans write them: Anna는, Adam은, Mark는. */
const CLOSED_LATIN = /(?:[lmn]|ng)$/i;

/** The word with its particle: `josa(name, '을')` gives « 자료실을 » or « 메시지를 ». Marks and spaces at the end of the word are not heard. */
export function josa(word: string, closed: keyof typeof FORMS): string {
  const heard = word.replace(/[^\p{L}\p{N}]+$/u, ''), code = heard.charCodeAt(heard.length - 1) - 0xac00, hangul = code >= 0 && code < 11_172, last = hangul ? code % 28 : 0;
  const ends = hangul ? last > 0 : /\d$/.test(heard) ? CLOSED_FIGURE.test(heard) : CLOSED_LATIN.test(heard);
  // « 로 » also follows the sound of an L: 서울로, 7로.
  const inL = hangul ? last === 8 : /\d$/.test(heard) ? FIGURE_IN_L.test(heard) : /l$/i.test(heard);
  return `${word}${ends && !(closed === '으로' && inL) ? closed : FORMS[closed]}`;
}
