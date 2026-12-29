// follows: proof, simple
// The long texts of the board: both languages together, no forbidden word, no hole, and a proof behind each sentence about data.
import { describe, expect, it } from 'vitest';
import { rowHtml } from '../../workers/bbs/src/leave/html';
import { deviceOf } from '../../workers/bbs/src/sign/browser';
import * as facts from '../../workers/bbs/src/words/facts';
import { greetingIn, GREETINGS } from '../../workers/bbs/src/words/greetings';
import * as guide from '../../workers/bbs/src/words/guide';
import * as history from '../../workers/bbs/src/words/history';
import * as join from '../../workers/bbs/src/words/join';
import * as letters from '../../workers/bbs/src/words/letters';
import * as opening from '../../workers/bbs/src/words/opening';
import * as pages from '../../workers/bbs/src/words/pages';
import { PRIVACY } from '../../workers/bbs/src/words/privacy';
import { both, fill, fillPaper, isFact, link, plain, readBlock, readPaper, saysOf, text } from '../../workers/bbs/src/words/say';
import { TERMS } from '../../workers/bbs/src/words/terms';

const { FACTS, PAPERS, SENTENCES } = facts, { LETTERS, letterIn } = letters;
const VALUES = {
  board: 'The Test Board', operator: 'Invented Studio', contact: 'https://bbs.example.com/contact', link: 'https://bbs.example.com/sign-in#x', home: 'https://bbs.example.com/',
  console: 'https://bbs.example.com/#console', receipt: 'https://bbs.example.com/receipt/R-1', hours: 24, name: 'Ada', reason: 'Spam', until: '3 January 2027', number: 'R-1',
  answer: 'The post was removed.', what: 'letters of the day', email: 'ada@example.com', time: '10:15', least: 2, most: 30,
};
/** Every text that a person may read, with its place. The proofs are for us, and stay out. */
function walk(at: string, x: unknown): { at: string; said: string }[] {
  if (typeof x === 'string') return [{ at, said: x }];
  if (typeof x !== 'object' || x === null) return [];
  return Object.entries(x).filter(([k]) => !['id', 'proof', 'kind', 'to', 'go', 'icon', 'key', 'everyone', 'visitors', 'at', 'dated'].includes(k)).flatMap(([k, v]) => walk(`${at}.${k}`, v));
}
const ALL = [...walk('terms', TERMS), ...walk('privacy', PRIVACY), ...walk('letters', letters), ...walk('join', join), ...walk('opening', opening), ...walk('pages', pages), ...walk('guide', guide)];
const HISTORY = walk('history', history);
const french = (at: string): boolean => /\.fr(\.|$)/.test(at);

describe('both languages', () => {
  it('every sentence exists in French and in English, and none is empty', () => {
    expect(SENTENCES.length).toBeGreaterThan(250);
    for (const { at, sentence } of SENTENCES) for (const lang of ['fr', 'en'] as const) expect(sentence[lang]?.trim().length, `${at} ${lang}: ${sentence.en}`).toBeGreaterThan(1);
    for (const { at, said } of [...ALL, ...HISTORY]) expect(said.trim(), at).not.toBe('');
  });
  it('both languages ask for the same values', () => {
    const slots = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort();
    for (const { at, sentence } of SENTENCES) expect(slots(sentence.fr), `${at}: ${sentence.en}`).toEqual(slots(sentence.en));
  });
  it('every sentence of the letters and of the sign-in exists in Korean, with the same values, and the legal pages stay in English there', () => {
    const slots = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort(), legal = new Set([...walk('terms', TERMS), ...walk('privacy', PRIVACY)].map((one) => one.said));
    const own = SENTENCES.filter(({ sentence }) => !legal.has(sentence.en) && /[a-z]{2}/i.test(sentence.en.replace(/\{\w+\}/g, '')));
    expect(own.length).toBeGreaterThan(100);
    expect(own.filter(({ sentence }) => !/[가-힣]/.test(sentence.ko)).map(({ at, sentence }) => `${at}: ${sentence.en}`)).toEqual([]);
    for (const { at, sentence } of own) {
      expect(slots(sentence.ko), `${at}: ${sentence.en}`).toEqual(slots(sentence.en));
      expect(sentence.ko, at).not.toMatch(/당신|에 대해서?(?=\s)|에 있어서|가지고 있|되어지|[\u2013\u2014'"]|\}(?:을|를|이|가|은|는|과|와)(?![가-힣])/);
    }
    for (const { at, said } of [...walk('terms', TERMS), ...walk('privacy', PRIVACY)].filter((one) => /\.ko(\.|$)/.test(one.at))) expect(said, at).not.toMatch(/[가-힣]/);
  });
  it('a paper reads in each language with the same parts, and every value finds its place', () => {
    for (const [name, paper] of Object.entries(PAPERS)) {
      const fr = readPaper(paper, 'fr', VALUES), en = readPaper(paper, 'en', VALUES);
      expect(fr.parts.map((p) => [p.id, p.blocks.length]), name).toEqual(en.parts.map((p) => [p.id, p.blocks.length]));
      expect(new Set(fr.parts.map((p) => p.id)).size, name).toBe(fr.parts.length);
      expect(JSON.stringify([fr, en]), name).not.toMatch(/\{[a-z]+\}/);
    }
    for (const paper of [opening.HELP, pages.ABOUT, history.HISTORY, guide.GUIDE]) expect(JSON.stringify(fillPaper(paper, VALUES))).not.toMatch(/\{[a-z]+\}/);
  });
  it('the copy of an account gives each device and each hour in the language of the member', () => {
    const signedIn = Date.UTC(2027, 2, 14, 8, 30);
    const row = (agent: string, lang: 'fr' | 'en') => rowHtml({ kind: 'session', value: { device: deviceOf(agent), signedIn } }, [], { lang, zone: 'America/Toronto' }).replace(/\s/g, ' ');
    for (const [agent, fr, en] of [['', 'Un ordinateur', 'A computer'], ['Mobile', 'Un téléphone', 'A phone'], ['Tablet', 'Une tablette', 'A tablet']] as const) {
      expect(row(agent, 'fr')).toContain(`<dt>Appareil</dt><dd>${fr}</dd><dt>Connexion</dt><dd>14 mars 2027 à 4 h 30</dd>`);
      expect(row(agent, 'en')).toContain(`<dt>Device</dt><dd>${en}</dd><dt>Signed in</dt><dd>March 14, 2027 at 4:30 a.m.</dd>`);
    }
  });
});

describe('the words themselves', () => {
  it('the history page says that the board is independent', () => { expect(HISTORY.map((h) => h.said).join(' ')).toContain('is an independent project'); });
  it('no text has HTML, a long dash, or a turn that our voice refuses', () => {
    const never = /<\/?[a-z]|[\u2013\u2014]|\b(?:house|carry|carries|carried|rather than|seamless|robust|leverage|unlock|crucial|journey)\b|plutôt que|la maison|TODO|lorem/i;
    for (const { at, said } of [...ALL, ...HISTORY]) expect(said, at).not.toMatch(never);
  });
  it('French has a space that never breaks before ? ! : ; and inside its quotes', () => {
    for (const { at, said } of ALL.filter((t) => french(t.at))) expect(said, at).not.toMatch(/[^\u00a0\s][?!;»]|\w:(?!\/\/)| [?!:;»]|«(?!\u00a0)/);
  });
  it('no address of ours and no email address is written in a text: the contact comes from the settings', () => {
    const urls = JSON.stringify([PRIVACY, TERMS, letters, join, opening, pages, history, guide]).match(/https?:\/\/[^"/]+/g) ?? [];
    expect([...new Set(urls)].sort()).toEqual(['https://cybertip.ca', 'https://laws-lois.justice.gc.ca', 'https://www.cai.gouv.qc.ca', 'https://www.sq.gouv.qc.ca']);
    for (const { at, said } of [...ALL, ...HISTORY]) expect(said, at).not.toMatch(/\w@\w/);
  });
});

describe('the sentences about data', () => {
  it('each one has an id of its own, and a proof that names its area and its fact', () => {
    expect(FACTS.length).toBeGreaterThan(80);
    expect(new Set(FACTS.map((f) => f.id)).size).toBe(FACTS.length);
    for (const f of FACTS) {
      expect(f.id, f.en).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(f.proof, f.id).toMatch(/^(settings|seal|sign|desk|people|mail|conf|chat|dates|files|search|ops|leave|board|public|kit)(, [a-z]+)*: .{10,}/);
    }
  });
  it('on the privacy page, a sentence with no proof is an introduction, a duty of the law or a way to reach us', () => {
    const bare = PRIVACY.parts.flatMap((p) => p.blocks.flatMap((b) => (b.kind === 'link' ? [] : saysOf(b).filter((s) => !isFact(s)).map((s) => `${p.id}: ${s.en}`))));
    expect(bare).toEqual([
      'who: {operator} runs {board} from Québec.',
      'who: The person in charge of personal information, {operator}, answers for everything on this page.',
      'who: You can write to them even if you have no account.',
      'taken: This is what you give us when you use the board.',
      'receives: We give information to the police or to a court when the law requires it.',
      'private: The law can also require us to open one.',
      'deletion: This is what stays after the deletion.',
      'rights: You can also withdraw a consent, ask a question or ask for a correction from the person in charge.',
      'rights: They answer in writing within 30 days.',
      'rights: You can complain to the Commission d’accès à l’information du Québec if our answer does not satisfy you.',
      'incidents: We notify the Commission and the people affected when an incident creates a risk of serious harm.',
      'changes: We announce a change on the board before it applies, and we change the date of this page.',
    ]);
  });
  it('everywhere else, a sentence that speaks of data has a proof, or it is an advice, a permission or the work of a person', () => {
    const speaks = /\b(keep|kept|store|copy|deletes?|deletion|erased|address|contains)\b.*[.?!]$/i, proven = new Set(FACTS.map((f) => f.en));
    const bare = SENTENCES.filter(({ at, sentence: { en } }) => !at.startsWith('privacy') && speaks.test(en) && !proven.has(en)).map(({ at, sentence }) => `${at}: ${sentence.en}`);
    expect(bare).toEqual([
      'terms.join: Anybody who is 16 or older and has an email address may join.',
      'terms.join: Your account is personal, and you keep the sign-in links you receive to yourself.',
      'terms.join: The operator suspends the account of a person who seems to be under 16, checks the facts, and deletes the account if this is the case.',
      'terms.allowed: You allow us to store, copy and show them so that the board can work.',
      'terms.allowed: This permission ends when you delete them.',
      'terms.allowed: It continues for what the privacy policy says we keep.',
      'terms.copyright: The notice gives your name, how to reach you, the work, your right in it, the address where it is, what you object to, and the date.',
      'terms.copyright: We keep your notice and the member number of that person for six months.',
      'terms.leaving: The privacy policy says what is erased and what stays.',
      'terms.guarantee: Keep your own copy of what matters to you.',
      'terms.changes: You can delete your account if you do not agree with the change.',
      'notFound.missing: The address is wrong, or you do not have access to what it shows.',
      'letters.signIn: Keep it to yourself, because it opens your account.',
      'letters.signIn: If you did not ask for this link, you can delete this letter.',
      'letters.barred: You can also ask us for a copy of your account or for its deletion.',
      'letters.deleted: Write to us right away if you did not ask for this deletion.',
    ]);
  });
  it('the privacy page names both cookies, both companies, the 30 days of the copies and the private messages', () => {
    for (const lang of ['fr', 'en'] as const) {
      const said = readPaper(PRIVACY, lang, VALUES).parts.map((p) => plain(p.blocks, lang)).join('\n');
      const words = ['__Host-session', '__Host-bbs_asked', 'Cloudflare', 'Resend', 'Commission d’accès à l’information', VALUES.contact];
      for (const word of [...words, lang === 'fr' ? 'chiffrés de bout en bout' : 'encrypted from end to end']) expect(said).toContain(word);
      expect(said).toMatch(lang === 'fr' ? /copie de sûreté .* 30 jours/ : /safety copy .* 30 days/);
    }
  });
});

describe('the letters', () => {
  it('each letter reads in both languages, with its values and the contact page', () => {
    for (const name of Object.keys(LETTERS) as letters.LetterName[]) for (const lang of ['fr', 'en'] as const) {
      const read = letterIn(name, lang, VALUES);
      expect(read.subject + read.plain, name).not.toMatch(/\{[a-z]+\}|undefined/);
      expect(read.plain, name).toContain(VALUES.contact);
    }
  });
  it('a letter that lacks a value stops, and never leaves with a hole', () => {
    const { link: _, ...without } = VALUES;
    expect(() => letterIn('signIn', 'en', without)).toThrow('link');
  });
  it('the sign-in letter says how long its link lives, and that nobody asks for a password', () => {
    expect(letterIn('signIn', 'en', VALUES).plain).toMatch(/works for 24 hours[^]*nobody will ever ask you for one/);
    expect(letterIn('signIn', 'fr', VALUES).plain).toMatch(/pendant 24 heures[^]*personne ne vous en demandera jamais un/);
  });
  it('the alerts to the operator take no value that could contain the reported item', () => {
    for (const name of ['alertReport', 'alertSealed'] as const) {
      const asked = [...JSON.stringify(LETTERS[name]).matchAll(/\{([a-z]+)\}/g)].map(([, v]) => v);
      expect(asked.filter((v) => !['board', 'number', 'reason', 'console'].includes(v!)), name).toEqual([]);
    }
  });
  it('a name cannot add a value or a line to a letter', () => {
    const read = letterIn('reportAnswered', 'en', { ...VALUES, name: '{contact}', number: 'R-1\r\nBcc: x' });
    expect(read.plain).toContain('Hello {contact},');
    expect(read.subject).toBe('Answer to your report R-1 Bcc: x');
  });
});

describe('sign-up and opening day', () => {
  it('an unknown error gets the general sentence, and so does one that lacks its value', () => {
    expect(join.joinError('taken', 'fr')).toBe('Ce pseudonyme est déjà pris. Essayez-en un autre.');
    for (const why of [undefined, 'nobody-wrote-this', 'constructor', 'slow']) expect(join.joinError(why, 'en')).toBe(join.JOIN_ERRORS.else.en);
  });
  it('eight subjects, six language rooms and a help desk have a purpose and admit visitors as readers', () => {
    expect(opening.CONFERENCES).toHaveLength(15);
    expect(new Set(opening.CONFERENCES.map((c) => c.name)).size).toBe(15);
    expect(opening.CONFERENCES.filter((c) => c.parent === 'c-languages').map((c) => c.name))
      .toEqual(['English', 'Français (Québec)', '日本語', '한국어', 'Español', 'Italiano']);
    for (const c of opening.CONFERENCES) {
      expect(c.about.split(/[.?!](?:\s|$)/).filter(Boolean).length, c.name).toBeLessThanOrEqual(2);
      expect([c.everyone, c.visitors], c.name).toEqual([c.key === 'languages' ? 'reader' : 'contributor', 'reader']);
      if (['front-desk', 'arrivals', 'languages'].includes(c.key)) expect(opening.FIRST_NEWS.body).toContain(c.name);
    }
  });
  it('each greeting names its reader, its writer and folders that exist, in both languages', () => {
    const names = opening.CONFERENCES.map((c) => c.name), known = [...names, 'Bulletin Boards', 'Create My BBS'];
    for (let i = 0; i < GREETINGS.length; i++) for (const lang of ['fr', 'en'] as const) {
      const { subject, body } = greetingIn(lang, i / GREETINGS.length, { name: 'Bo Finch', greeter: 'Ada Vale' });
      expect(`${subject}${body}`).not.toMatch(/[{}]/);
      expect([body.includes('Bo Finch'), body.endsWith('Ada Vale')]).toEqual([true, true]);
      for (const word of body.match(/(?:Introduce Yourself|General|Support|Games|Arts & Crafts)/g) ?? []) expect(known).toContain(word);
    }
    expect(greetingIn('en', 0.999, { name: 'a', greeter: 'b' }).subject).toBe(GREETINGS.at(-1)!.subject.en);
  });
  it('the welcome names conferences that exist', () => {
    for (const name of ['Introduce Yourself', 'Support']) {
      expect(opening.CONFERENCES.map((c) => c.name)).toContain(name);
      expect(letterIn('welcome', 'en', VALUES).plain).toContain(name);
    }
  });
  it('each empty list offers one act, whose command the page knows', () => {
    const COMMANDS = ('open close send reply next flag search history directory chat board mail files help profile settings'
      + ' icons calendar session offline compose new-conference attach invite console log').split(' ');
    for (const [name, e] of Object.entries(opening.EMPTY)) expect(COMMANDS, name).toContain(e.go);
  });
  it('the refusal of a closed country gives French first, then English', () => {
    expect(pages.closedCountry(VALUES).map((p) => p.lang)).toEqual(['fr', 'en']);
  });
  it('the guide has the period that its setting has', () => {
    expect(JSON.stringify(guide.GUIDE)).toContain(`for ${guide.SEALED_DAYS} days`);
  });
});

describe('the pieces', () => {
  it('fill puts each value once, and says which one is missing', () => {
    expect(fill('{a} and {b}', { a: '{b}', b: 2 })).toBe('{b} and 2');
    expect(() => fill('{a}', {})).toThrow('« a »');
  });
  it('plain text keeps paragraphs, lists and addresses', () => {
    const blocks = [text(both('Un.', 'One.'), both('Deux.', 'Two.')), link(both('Ici', 'Here'), '{home}')].map((b) => readBlock(b, 'fr', VALUES));
    expect(plain(blocks, 'fr')).toBe('Un. Deux.\n\nIci\u00a0:\nhttps://bbs.example.com/');
  });
});
