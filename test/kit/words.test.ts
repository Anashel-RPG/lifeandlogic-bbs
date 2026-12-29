// follows: proof, quiet
import { describe, expect, it } from 'vitest';
import { Trouble } from '#hub-core/page/request';
import { WORDS } from '#hub-core/door/refusal';
import { answerOf, fullOf, hourOf, sizeOf, untilOf, whenOf } from '../../workers/bbs/app/kit/clock';
import { blocksOf, onlyLink, piecesOf } from '../../workers/bbs/app/kit/pieces';
import { read, whyOf, wordsFor } from '../../workers/bbs/app/kit/refusals';

const refused = (status: number, error: string, why?: string) => new Trouble('refused', error, { status, data: { error, ...(why ? { why } : {}) } });

describe('the sentence of a refusal', () => {
  it('every word of the door, and every reason of the contract, has a sentence of its own', () => {
    const last = wordsFor(new Error('a fault of ours'));
    for (const word of Object.keys(WORDS)) expect(wordsFor(refused(400, word)), word).toMatch(/^[A-Z].+\.$/);
    for (const word of ['OFFLINE', 'TIMEOUT', 'NOT_SENT']) expect(wordsFor(new Trouble('refused', word)), word).not.toBe(last);
    for (const why of 'taken letters short kept full slow old closed reader suspended type size room who choose empty sure changed'.split(' ')) expect(wordsFor(refused(400, 'BAD_REQUEST', why)),
      why).not.toBe(wordsFor(refused(400, 'BAD_REQUEST')));
  });
  it('the reason comes before the word, and the sentence of the area before ours', () => {
    expect(wordsFor(refused(403, 'CLOSED', 'reader'))).toBe('You can read here. You cannot post.');
    expect(wordsFor(refused(400, 'BAD_REQUEST', 'taken'), { taken: 'Another conference has this name.' })).toBe('Another conference has this name.');
    expect(whyOf(refused(400, 'BAD_REQUEST', 'taken'))).toBe('taken');
    expect(wordsFor(refused(400, 'BAD_REQUEST', 'constructor'))).toBe(wordsFor(refused(400, 'BAD_REQUEST')));
  });
  it('who works offline by choice reads so, and nobody sends them to look at their connection', () => {
    const chosen = new Trouble('offline', 'OFFLINE', { data: { why: 'byChoice' } }), lost = new Trouble('offline', 'OFFLINE');
    expect([wordsFor(chosen), wordsFor(lost)]).toEqual([expect.stringMatching(/^You chose to work offline\. Connect again/), expect.stringMatching(/Check your connection/)]);
    expect(wordsFor(chosen, { OFFLINE: 'The chat opens again when your connection returns.' })).toBe('The chat opens again when your connection returns.');
  });
  it('a 403 that is not ours says that nothing was sent', () => {
    expect(read(new Trouble('refused', '', { status: 403, data: null })).code).toBe('NOT_SENT');
    expect(read(new Trouble('refused', '', { status: 403, data: { success: false } })).code).toBe('NOT_SENT');
    expect(read(refused(403, 'CLOSED')).code).toBe('CLOSED');
  });
});

describe('a body', () => {
  it('a message that is only an address gives it, and a word beside it makes it a message', () => {
    expect(onlyLink(' https://site.example/film\n')).toBe('https://site.example/film');
    for (const text of ['See https://site.example/film', 'https://site.example/film\n\nMore', '> https://site.example/film', 'https://a.example https://b.example', 'javascript:1', '']) expect(onlyLink(text), text).toBeNull();
  });
  const links = (text: string) => piecesOf(text).filter((p) => p.kind === 'link');
  it('a link keeps its whole address, and leaves the full stop to the sentence', () => {
    expect(links('See https://example.com/tides?day=1. Then (https://example.com/a_(b)).')).toEqual([
      { kind: 'link', text: 'https://example.com/tides?day=1', to: 'https://example.com/tides?day=1' }, { kind: 'link', text: 'https://example.com/a_(b)', to: 'https://example.com/a_(b)' }]);
  });
  it('an address that hides where it goes is no link, or shows its real name', () => {
    expect(links('https://bank.example@other.example/ javascript:alert(1) data:text/html,x')).toEqual([]);
    expect(links('https://b\u0430nk.example/')[0]).toMatchObject({ text: expect.stringMatching(/^https:\/\/xn--/) });
    expect(links('https://example.com/\u202egnp.exe')[0]).toMatchObject({ to: 'https://example.com/' });
  });
  it('nothing of the text is lost, code included', () => {
    const text = '<script>alert(1)</script> https://example.com/x <b>bold</b>';
    expect(piecesOf(text).map((p) => p.text).join('')).toBe(text);
  });
  it('paragraphs, quotes and quotes inside quotes', () => {
    expect(blocksOf('> > first\n> second\nAnswer\nmore\n\nNext\n\n\nLast\n').map((b) => [b.kind, b.depth, b.pieces.map((p) => p.text).join('')])).toEqual([
      ['quote', 2, 'first'], ['quote', 1, 'second'], ['text', 0, 'Answer\nmore'], ['text', 0, 'Next'], ['text', 0, '\nLast']]);
  });
});

describe('dates and sizes', () => {
  const at = Date.UTC(2026, 11, 25, 13, 12), here = { locale: 'en-CA', zone: 'America/Toronto' };
  it('the hour ends with AM or PM in every English, and French keeps its own', () => {
    for (const locale of ['en-CA', 'en-US', 'en-AU']) expect(whenOf(at, { ...here, locale }, at), locale).toBe('8:12 AM');
    expect(hourOf(at, { locale: 'en-CA', zone: 'Asia/Seoul' })).toBe('10:12 PM');
    expect(fullOf(at, here)).toMatch(/2026, 8:12 AM$/);
    expect(hourOf(at, { ...here, locale: 'fr-CA' })).toBe('8 h 12');
  });
  it('the hour is that of the reader, and a day begins at their own midnight', () => {
    expect(hourOf(at, { locale: 'en-US', zone: 'America/Toronto' })).toBe('8:12 AM');
    expect(hourOf(at, { locale: 'en-US', zone: 'Asia/Seoul' })).toBe('10:12 PM');
    expect(whenOf(Date.UTC(2026, 11, 25, 3), here, at)).toMatch(/24/);
    expect(whenOf(Date.UTC(2025, 11, 16, 15), here, at)).toMatch(/2025/);
    expect(hourOf(at, { locale: 'en-US', zone: 'Nowhere/Land' })).toMatch(/\d:12/);
  });
  it('a time to come is said in a unit that it fills twice, so that no wait is told as twice what it is', () => {
    const said = [1.5, 5, 61, 119, 121, 1_500, 4_320].map((minutes) => untilOf(at + minutes * 60_000, here, at));
    expect(said).toEqual(['in 90 seconds', 'in 5 minutes', 'in 61 minutes', 'in 119 minutes', 'in 2 hours', 'in 25 hours', 'in 3 days']);
  });
  it('sizes, delays and the titles of answers', () => {
    expect([sizeOf(0, 'en'), sizeOf(1025, 'en'), sizeOf(2.5 * 1_048_576, 'en')]).toEqual(['1K', '2K', '2.5 MB']);
    expect([sizeOf(1025, 'fr-CA'), sizeOf(2.5 * 1_048_576, 'fr-CA'), sizeOf(1025, 'ko-KR')]).toEqual(['2\u00a0Ko', '2,5\u00a0Mo', '2K']);
    expect(untilOf(at + 299_000, here, at)).toBe('in 5 minutes');
    expect(['Tide', 'Re: Tide', 're(2): Tide', 'Report'].map(answerOf)).toEqual(['Re: Tide', 'Re(2): Tide', 'Re(3): Tide', 'Re: Report']);
  });
});
