// follows: rule, simple
// No email address leaves the board for a visitor, on a page or in a raw answer, whatever the writing around it. A member who opens the message reads it whole.
import type { Num } from './shapes/base';

/** The sign of an address, in each form that a page or a program reads as one. */
const SIGN = /(?:[@\uFF20\uFE6B]|%(?:25)*40|&#0*64;|&#x0*40;|&commat;)+/giu;
/** What stands right after the sign, and one letter of what stands before it. « @name » alone is no address. */
const AFTER = /^[^\s<>/?&;,)"']{1,255}/u, BEFORE = /[^\s<>/=&?:;,(]/u;
/** Blanks, a new line, quotes or brackets can stand between the sign and the rest. Then only a real domain makes an address: « see you @ noon » is none. */
const GAP = '[\\s\\p{Cf}"\'`\u00b4\u2018-\u201f\u00ab\u00bb()<>[\\]{}]', BLANK = new RegExp(GAP, 'u'), PART = '[\\p{L}\\p{N}\\p{M}_-]{1,63}';
const DOMAIN = new RegExp(`^${GAP}{0,8}${PART}(?:[.\u3002\uff0e\uff61]${PART}){0,8}[.\u3002\uff0e\uff61]\\p{L}{2,63}`, 'u');
/** Where the run of these letters that ends here begins, so many back at most. */
function back(text: string, end: number, letter: RegExp, most: number, least: number): number {
  let at = end;
  while (at > least && end - at < most && letter.test(text[at - 1]!)) at--;
  return at > least && at < end && /[\uDC00-\uDFFF]/.test(text[at]!) ? at - 1 : at; // both halves of one letter
}
/** Looks around each sign and nowhere else, so the longest text costs little. What was covered is not looked at again. */
function covered(text: string, instead: string): string {
  let out = '', from = 0;
  for (const { 0: sign, index } of text.matchAll(SIGN)) {
    if (index < from) continue;
    const right = text.slice(index + sign.length, index + sign.length + 700);
    let end = AFTER.exec(right)?.[0], start = end ? back(text, index, BEFORE, 64, from) : index;
    if (start === index) {
      end = DOMAIN.exec(right)?.[0];
      if (!end) continue;
      const edge = back(text, index, BLANK, 8, from);
      start = back(text, edge, BEFORE, 64, from);
      if (start === edge) continue;
    }
    out += text.slice(from, start) + instead;
    from = index + sign.length + end!.length;
  }
  return from ? out + text.slice(from) : text;
}
/** What a person wrote, as everybody may read it. */
export const veil = (text: string): string => covered(text, '[email address]');
/** The same text with nothing in the place of an address, for the search: nobody can guess one there, letter by letter. */
export const unaddressed = (text: string): string => covered(text, ' ');
/** The same answer without an address for a visitor, however deep its texts stand. A member gets it as it is. */
export function veiled<T>(who: Num | null, answer: T): T {
  return who === null ? JSON.parse(JSON.stringify(answer), (_, value: unknown) => (typeof value === 'string' ? veil(value) : value)) as T : answer;
}
