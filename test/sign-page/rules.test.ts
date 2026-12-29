// follows: proof, rule
import { describe, expect, it } from 'vitest';
import { appIn, arrivalAfter, fieldOf, isEmail, isForeign, leftUntil, missing, offOf, paperAt, paperFrom, secretIn, toApp, unsentAs, wayBack } from '../../workers/bbs/app/sign/rules';
import { SUSPENDED_MORE } from '../../workers/bbs/app/sign/words';
import { firstLang } from '../../workers/bbs/app/tongues';
import { fill } from '../../workers/bbs/src/words/say';
import { visitor } from '../kit';

const NOW = Date.UTC(2026, 11, 16, 14, 30);
describe('the way back', () => {
  it('a post that a visitor was reading opens again after the sign-in', () => {
    expect(wayBack('/c/c-harbour/41')).toBe('/#open=post&id=c-harbour&n=41');
    expect(wayBack('/c/c-harbour')).toBe('/#open=conf&id=c-harbour');
    expect(wayBack('/#open=mail')).toBe('/#open=mail');
    expect(wayBack('/#open=post&id=c-harbour&n=41')).toBe('/#open=post&id=c-harbour&n=41');
  });
  it('an address of somebody else gives the first page', () => {
    for (const next of ['https://example.com/', '//example.com/c/a/1', '/\\example.com', '/\t/example.com', 'javascript:alert(1)', '/c/../../x', '/nothing', '', 'c/c-harbour/41'])
      expect(wayBack(next), next).toBe('/');
  });
  it('the sign-in is never its own way back', () => {
    for (const next of ['/sign-in#secret', '/#open=login', '/#open=join', '/#open=sent&email=a@example.com', '/#open=splash']) expect(wayBack(next), next).toBe('/');
  });
  it('the secret is read at the address of the letter only', () => {
    expect(secretIn('/sign-in', '#abc')).toBe('abc');
    expect(secretIn('/sign-in', '')).toBe('');
    expect(secretIn('/sign-in', '#')).toBe('');
    expect(secretIn('/', '#abc')).toBe('');
  });
});
describe('the page of the link', () => {
  it('a link that an app asked for goes to the app, and the page inside the app opens it', () => {
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1';
    expect(['phone', 'tablet', 'computer'].map((app) => appIn(`?app=${app}`, safari))).toEqual(['phone', 'tablet', 'computer']);
    for (const search of ['', '?', '?app=', '?app=watch', '?app=phone&x=1', '?next=/&app=phone']) expect(appIn(search, safari), search).toBe('');
    expect(appIn('?app=phone', `${safari} LifeAndLogicBBS/1.1`)).toBe('');
    expect(toApp('p_1.a.v1.b')).toBe('ll-bbs://sign-in#p_1.a.v1.b');
  });
  it('a member is asked before the link of somebody else opens, and nobody else is', () => {
    const own = `p_${'a'.repeat(32)}`, other = `p_${'b'.repeat(32)}`, rest = `${'0'.repeat(64)}.v1.${'x'.repeat(43)}`, as = (standing: string) => ({ id: own, standing });
    expect(isForeign(`${other}.${rest}`, as('member'))).toBe(true);
    expect(isForeign(`${own}.${rest}`, as('member'))).toBe(false);
    expect(isForeign(`${own}0.${rest}`, as('member'))).toBe(true);
    for (const here of [null, as('new'), as('suspended')]) expect(isForeign(`${other}.${rest}`, here)).toBe(false);
    for (const broken of ['', 'an-old-link', '.', `.${other}`]) expect(isForeign(broken, as('member')), broken).toBe(false);
  });
  it('a cut keeps the link and tries again, and no answer offers a button', () => {
    expect(arrivalAfter({ kind: 'offline', code: 'OFFLINE' })).toBe('lost');
    expect(arrivalAfter({ kind: 'slow', code: 'TIMEOUT' })).toBe('silent');
    expect(arrivalAfter({ kind: 'fault', code: 'TRY_AGAIN' })).toBe('silent');
  });
  it('a robot is told that the link was left untouched, and nobody else is', () => {
    expect(arrivalAfter({ kind: 'refused', code: 'CLOSED' })).toBe('closed');
    expect(arrivalAfter({ kind: 'refused', code: 'NOT_SENT' })).toBe('closed');
    expect(arrivalAfter({ kind: 'refused', code: 'SIGN_IN' })).toBe('over');
    expect(arrivalAfter({ kind: 'refused', code: 'BAD_REQUEST' })).toBe('over');
  });
  it('too many requests never say that the link is over', () => { expect(arrivalAfter({ kind: 'refused', code: 'WAIT' })).toBe('busy'); });
});
describe('another letter', () => {
  it('the time to wait is in seconds, then in minutes, and ends', () => {
    const left = (ms: number) => leftUntil({ again: NOW + ms, off: 0 }, NOW);
    expect([left(45_000), left(200), left(301_000)]).toEqual([{ n: 45, unit: 's' }, { n: 1, unit: 's' }, { n: 6, unit: 'min' }]);
    expect([left(-1_000), left(-5_000)]).toEqual([null, null]);
  });
  it('a computer that is 30 seconds ahead or behind waits until one second after the time of the board', () => {
    for (const wrong of [30_000, -30_000, 3_600_000, -3_600_000]) {
      const here = (ms: number) => NOW + wrong + ms, asked = { again: NOW + 60_000, off: offOf(NOW, here(0)) };
      expect([0, 60_000, 60_999, 61_000].map((ms) => leftUntil(asked, here(ms))?.n ?? null), `${wrong} ms`).toEqual([60, 1, 1, null]);
    }
  });
});
describe('the card', () => {
  it('speaks the language that was chosen, then the one of the browser', () => {
    expect(firstLang('fr', ['en-CA'])).toBe('fr');
    expect(firstLang('', ['fr-CA', 'en'])).toBe('fr');
    expect(firstLang('', ['de', 'fr'])).toBe('fr');
    expect(firstLang('', ['ko-KR', 'en-US'])).toBe('ko');
    expect(firstLang('ko', ['fr-CA'])).toBe('ko');
    expect(firstLang('es', ['de'])).toBe('en');
    expect(firstLang('', [])).toBe('en');
  });
  it('an address needs a name, a place and a country, and nothing more is judged', () => {
    for (const ok of ['anna@example.com', 'a+b.c@mail.example.test', 'é@example.com']) expect(isEmail(ok), ok).toBe(true);
    for (const no of ['', 'anna', 'anna@example', '@example.com', 'anna wells@example.com', `${'a'.repeat(250)}@example.com`]) expect(isEmail(no), no).toBe(false);
  });
});
describe('the terms and the privacy page', () => {
  const code = import.meta.glob(['../../workers/bbs/app/**/*.ts'], { eager: true, query: '?raw', import: 'default' }) as Readonly<Record<string, string>>;
  it('from the French card they open in French, and from the English one in English', async () => {
    for (const paper of ['terms', 'privacy'] as const) for (const lang of ['fr', 'en'] as const) {
      const { status, headers } = await visitor.fetch(paperAt(paper, lang));
      expect([status, headers.get('content-language')], `${paper} ${lang}`).toEqual([200, lang]);
    }
    // Help gives the English address, and the page turns it to the paper of the reader.
    expect([paperFrom('/terms', 'fr'), paperFrom('/privacy', 'fr'), paperFrom('/terms', 'ko'), paperFrom('/help', 'fr')]).toEqual(['/conditions', '/confidentialite', '/terms', '/help']);
    // One place writes these addresses. A card that wrote one itself would keep it when its language changes.
    const writers = Object.entries(code).filter(([name, text]) => !name.includes('/tongues/') && /['"`]\/(?:terms|privacy|conditions|confidentialite)\b/.test(text)).map(([name]) => name.split('/app/')[1]);
    expect(writers).toEqual(['sign/rules.ts']);
  });
});
describe('the window of a suspension', () => {
  it('says how many messages were not sent, from the first one', () => {
    const said = (n: number, lang: 'fr' | 'en') => { const key = unsentAs(n); return key && fill(SUSPENDED_MORE[key][lang], { n }); };
    expect([0, 1, 3].map((n) => said(n, 'en'))).toEqual([null, 'One message was waiting on this device. It was not sent, and it was removed.',
      '3 messages were waiting on this device. They were not sent, and they were removed.']);
    expect([0, 1, 3].map((n) => said(n, 'fr'))).toEqual([null, 'Un message attendait sur cet appareil. Il n’a pas été envoyé et il a été supprimé.',
      '3 messages attendaient sur cet appareil. Ils n’ont pas été envoyés et ils ont été supprimés.']);
  });
});
describe('the choice of a name', () => {
  it('the age and the rules are asked each time, in the order of the screen', () => {
    expect(missing({ name: 'Anna Wells', sixteen: true, rules: true })).toEqual([]);
    expect(missing({ name: ' A ', sixteen: false, rules: false })).toEqual([['name', 'short'], ['sixteen', 'sixteen'], ['rules', 'rules']]);
    expect(missing({ name: 'Anna', sixteen: true, rules: false })).toEqual([['rules', 'rules']]);
  });
  it('a refusal is written under its own field', () => {
    for (const why of ['taken', 'letters', 'short', 'kept', 'name']) expect(fieldOf(why)).toBe('name');
    expect(fieldOf('sixteen')).toBe('sixteen');
    expect(fieldOf('closed')).toBeNull();
    expect(fieldOf('')).toBeNull();
  });
});
