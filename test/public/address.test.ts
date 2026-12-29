// follows: proof, quiet
// Every way to write an email address that a person or a program still reads as one, and the texts that only look like it.
import { describe, expect, it } from 'vitest';
import { unaddressed, veil } from '../../workers/bbs/src/veil';

const A = 'jane.roe', D = 'example.test', said = (address: string): string => `He wrote: ${address} to me`;
describe('an email address', () => {
  it('is hidden with blanks, a new line, quotes or brackets around its sign', () => {
    const around = [' @', '@ ', ' @ ', '@\n', '\n@', '\r\n@\r\n', '\u00a0@\u00a0', '\u2009@\u2009', '(@)', ' [ @ ] ', '<@>', '@)'];
    for (const sign of around) expect([sign, veil(said(A + sign + D))]).toEqual([sign, said('[email address]')]);
    for (const one of [`${A}@"${D}"`, `${A}@'${D}'`]) expect(veil(said(one))).not.toMatch(/jane|example/);
  });
  it('is hidden with each writing of its sign', () => {
    for (const sign of ['@', '\uff20', '\ufe6b', '%40', '%2540', '%252540', '&#64;', '&#064;', '&#0064;', '&#x40;', '&#x0040;', '&commat;']) {
      expect([sign, veil(said(A + sign + D))]).toEqual([sign, said('[email address]')]);
    }
  });
  it('is no text that has the sign and no domain, and a writer who hid theirs is left alone', () => {
    const others = ['see you @ noon', 'jane (at) example', 'jane.roe [at] example [dot] test', 'jane.roe at example dot test',
      'see github.com/@jane/post', '@jane wrote', '50%40', 'rate 12%40 people', '3 @ $5.00', '3 @ 5.00', 'a @ b', '@'];
    expect(others.map(veil)).toEqual(others);
  });
  it('leaves nothing in its place for the search', () => {
    expect(unaddressed(`Write to ${A} @ ${D}, or ${A}@${D} today`)).toBe('Write to  , or   today');
  });
});
