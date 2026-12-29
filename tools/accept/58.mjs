// follows: proof
// 58 · The words of the board, in two languages, and the code behind each sentence on data.
// Red when: a sentence on data of src/words (privacy.ts, terms.ts, join.ts, letters.ts) loses its `fact`, the file that docs/facts.json names loses its words,
// `send` of src/sign/letter.ts writes to somebody in a language that they did not choose, the app draws the board over a paper (`still` of src/public/doors.ts),
// or a promise that a person keeps changes its words in src/words and docs/operator.md still tells the operator the old ones.
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NAMES, ROOT, Thin, post, until, wait, word } from './kit.mjs';
export const line = 58, place = 'both', needs = ['v'], letters = {}, after = [1], minutes = { live: 1, practice: 2 };
const PAGES = [['/terms', '/conditions'], ['/privacy', '/confidentialite']], LANGS = ['en', 'fr'], NAME = { en: 'English', fr: 'French' };
/** The small words of each language. A short message has a few of its own, and none of the other one. An accent is a letter: « forêt » holds no « for ». */
const small = (words) => new RegExp(`(?<!\\p{L})(${words})(?!\\p{L})`, 'giu');
const FRENCH = small('vous|votre|vos|nous|le|la|les|un|une|du|des|cet|cette|est|sont|pour|avec|dans|sur|qui|que|et'),
  ENGLISH = small('you|your|we|the|and|of|this|that|is|are|was|has|for|with|from|to|it'), SPEAKS = { en: [ENGLISH, FRENCH], fr: [FRENCH, ENGLISH] };
const ON_DATA = new RegExp(`\\b(${[
  'keep|kept|stor(e|es|ed|age)|delet\\w+|eras\\w+|cop(y|ies)|days?|hours?|minutes?|address|cookie|contains?|encrypt\\w*|server',
  'garde\\w*|conserv\\w+|supprim\\w+|effac\\w+|copies?|jours?|heures?|adresse|t[ée]moin|contient|chiffr\\w+|serveur'].join('|')})\\b`, 'i');
/** What a person does by hand, because no code can. The guide of the operator has each promise in the same words, and says beside it what to do. */
const PROMISES = [
  'The operator suspends the account of a person who seems to be under 16, checks the facts, and deletes the account if this is the case.', 'They answer in writing within 30 days.',
  'We keep your notice and the member number of that person for six months.', 'We announce a change on the board at least 30 days before it applies.',
  'You can also ask us for a copy of your account or for its deletion.',
];
/** These use such a word, and no code stands behind them. Each is given in English, and src/words has its French. One that the board no longer says is a fault. */
const BY_HAND = [...PROMISES,
  // a title or a label
  'This is what stays after the deletion.', 'Email address', 'Use another address', 'Your account on {board} is deleted', 'The copy of your account is ready',
  'You can ask for another letter in {left}.', 'Copy of My Account…', 'Delete My Account…',
  // what the reader does or allows
  'Anybody who is 16 or older and has an email address may join.', 'Your account is personal, and you keep the sign-in links you receive to yourself.',
  'You allow us to store, copy and show them so that the board can work.', 'This permission ends when you delete them.', 'It continues for what the privacy policy says we keep.',
  'The notice gives your name, how to reach you, the work, your right in it, the address where it is, what you object to, and the date.', 'The privacy policy says what is erased and what stays.',
  'Keep your own copy of what matters to you.', 'You can delete your account if you do not agree with the change.', 'Keep other people’s information private.',
  'Keep it to yourself, because it opens your account.', 'If you did not ask for this link, you can delete this letter.', 'Write to us right away if you did not ask for this deletion.',
];
const count = (text, form) => (text.match(form) ?? []).length, flat = (text) => text.replace(/[\s\u00a0]+/g, ' ').replace(/'/g, '’').trim();
/** The name of the board has an English word in it, and a French letter says that name too. */
const unnamed = (text) => text.replaceAll('Life and Logic', '');
/** A sentence of src/words as a person reads it, with any value in each of its places. */
const shown = (text) => new RegExp(`^${flat(text).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.+?')}$`);
const sentences = (text) => text.split('\n').flatMap((l) => l.split(/(?<=[.?!])\s+/)).map(flat).filter(Boolean);
/** What the board says, read in its source: each sentence in both languages, the facts, and the letters. */
export async function source() {
  const from = `export { SENTENCES, FACTS } from './facts'; export { RULES } from './join'; export { LETTERS } from './letters'; export { SENT_MORE, SUSPENDED_MORE } from '../../app/sign/words';`;
  const made = await build({ stdin: { contents: from, resolveDir: join(ROOT, 'workers/bbs/src/words'), loader: 'ts' }, bundle: true, format: 'esm', write: false, logLevel: 'error' });
  const { SENTENCES, FACTS, RULES, LETTERS, SENT_MORE, SUSPENDED_MORE } = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].contents).toString('base64')}`);
  const all = [SENTENCES.map((s) => s.sentence), RULES, Object.values(SENT_MORE), Object.values(SUSPENDED_MORE)].flat(), byHand = all.filter((one) => BY_HAND.includes(one.en));
  const known = Object.fromEntries(LANGS.map((lang) => [lang, [...FACTS, ...byHand].map((one) => shown(one[lang]))]));
  return { FACTS, LETTERS, all, stale: BY_HAND.filter((one) => !byHand.some((it) => it.en === one)),
    /** The sentences on data that no line of code stands behind. */
    bare: (said, lang) => said.filter((one) => ON_DATA.test(one) && !known[lang].some((form) => form.test(one))) };
}
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;|&rsquo;|&apos;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const blocks = (html) => [...(/<main[\s\S]*<\/main>/.exec(html)?.[0] ?? '').matchAll(/<(p|li|td)\b([^>]*)>([\s\S]*?)<\/\1>/g)]
  .map(([, , marks, inside]) => ({ fact: /data-fact="([^"]+)"/.exec(marks)?.[1] ?? null, text: flat(plain(inside)) }));
const cardOf = (seat, key) => seat.page.eval((id) => document.getElementById(id).innerText, `w-${key}`);
/** The list of languages of the card. */
async function turn(seat, win, lang) {
  await seat.page.eval(({ id, to }) => { const list = document.querySelector(`#w-${id} [data-go="language"]`); if (list.value !== to) { list.value = to; list.dispatchEvent(new Event('change', { bubbles: true })); } }, { id: win, to: lang });
}
/** Whether a text speaks this language, and whether each sentence on data in it is a fact. */
const reader = (t, words) => (what, text, lang) => {
  const [own, other] = SPEAKS[lang], said = unnamed(text);
  t.must(count(said, own) >= 3 && count(said, other) < count(said, own) / 3, `${what} speaks ${NAME[lang]}: « ${flat(said).slice(0, 60)} »`);
  t.same(words.bare(sentences(text), lang).map((one) => one.slice(0, 60)), [], `${what} in ${NAME[lang]}: each sentence on data has its line of code`);
};
export async function run(t) { return t.where === 'live' ? pages(t) : people(t); }

async function pages(t) {
  const file = join(ROOT, 'docs/facts.json'), words = await source(), read = reader(t, words), byKey = new Map(words.FACTS.map((one) => [one.id, one])), used = {}, set = new Set();
  t.must(existsSync(file), 'docs/facts.json ties each sentence on data to its line of code'); const facts = JSON.parse(readFileSync(file, 'utf8'));
  t.same(words.stale, [], 'each sentence that needs no code is still one that the board says');
  const guide = readFileSync(join(ROOT, 'docs/operator.md'), 'utf8').split('\n').filter((l) => /^\| .+ \|$/.test(l)).map((l) => l.slice(2, -2).split(' | ').map(flat));
  t.same(PROMISES.filter((one) => !guide.some(([says, act]) => says === flat(one) && act?.split(' ').length > 8)), [],
    `docs/operator.md gives the operator the ${PROMISES.length} promises that a person keeps, in the same words, and beside each one what to do`);
  for (const pair of PAGES) for (const [i, path] of pair.entries()) {
    const lang = LANGS[i], page = await t.place.call(path), text = flat(plain(page.text.replace(/<(script|style|head)[\s\S]*?<\/\1>/g, ' '))), [own, other] = SPEAKS[lang];
    t.must(page.status === 200 && new RegExp(`<html[^>]*lang="${lang}`).test(page.text), `${path} answers, and says that it is in ${NAME[lang]}`);
    t.must(count(text, own) > 60 && count(text, other) < count(text, own) / 10, `${path} is written whole in ${NAME[lang]}`);
    t.must(page.text.includes(`href="${pair[1 - i]}"`), `${path} leads to the other language`);
    const all = blocks(page.text), wrong = all.filter((b) => b.fact && !(byKey.has(b.fact) && shown(byKey.get(b.fact)[lang]).test(b.text)));
    t.same(wrong.map((b) => b.fact), [], `${path}: each key stands on the sentence that src/words has for it`);
    t.same(words.bare(all.filter((b) => !b.fact).flatMap((b) => sentences(b.text)), lang).map((one) => one.slice(0, 60)), [], `${path}: each sentence on data has its fact`);
    used[path] = [...new Set(all.map((b) => b.fact).filter(Boolean))].sort();
    for (const one of [page.headers['set-cookie'] ?? []].flat()) set.add(one.split('=')[0]);
  }
  const told = (await t.place.call(PAGES[1][0])).text;
  t.same([...set].filter((name) => !told.includes(name)), [], `the privacy page names each cookie that comes with a page: ${[...set].join(', ') || 'none here'}`);
  for (const [en, fr] of PAGES) t.same(used[en], used[fr], `${en} and ${fr} say the same facts`);
  t.must(used['/privacy'].length >= 15 && used['/terms'].length >= 5, `the privacy page states ${used['/privacy'].length} facts, and the terms ${used['/terms'].length}`);
  t.same([...byKey.keys()].sort(), Object.keys(facts).sort(), 'docs/facts.json has a line for each sentence on data, and none more');
  for (const key of byKey.keys()) {
    const it = facts[key]; t.must(it?.file && it.holds, `the fact « ${key} » has its file and its words`);
    const at = join(ROOT, it.file); t.must(existsSync(at) && readFileSync(at, 'utf8').includes(it.holds), `« ${key} »: ${it.file} holds « ${it.holds.slice(0, 50)} »`);
  }
  const v = await t.visitor();
  // The scripts of a page run in a person's browser, and the words must still stand on the screen after them.
  for (const path of [...PAGES.flat(), '/about', '/history']) {
    await v.goto(path); await wait(1500);
    const [title, letters] = await v.page.eval(() => { const h = document.querySelector('article h1'); return [h?.checkVisibility() ? h.textContent : null, document.body.innerText.length]; });
    t.must(title && letters > 700, `${path} stands on the screen of a person: « ${title} », ${letters} letters`);
  }
  await v.goto('/sign-in'); await v.window('login');
  for (const lang of ['fr', 'en']) { await turn(v, 'login', lang); read('the sign-in card', await cardOf(v, 'login'), lang); }
  return `four pages and the card in two languages, ${byKey.size} facts, each with its line of code, and ${PROMISES.length} promises that a person keeps, each one in the guide of the operator`;
}

/** Somebody signs up on the screen in each language, and goes through all that makes the board write to a member. Each letter is read in the language that this person chose. */
async function people(t) {
  const place = await t.own(), words = await source(), read = reader(t, words), a = await new Thin(place, place.settings.people.a.email, NAMES.a).enter(), seats = {}, came = new Set();
  const letter = async (name, address, lang, act) => {
    const since = place.letters.now(), form = shown(words.LETTERS[name].subject[lang]); await act();
    const it = await until(`the letter « ${name} » in ${NAME[lang]}`, async () => (await place.practice.letters(address, { since })).find((l) => form.test(flat(l.subject))), 90_000, 300);
    read(`the letter « ${name} »`, `${it.subject}\n${it.text}`, lang); came.add(name);
    t.must(new RegExp(`<html[^>]*lang="${lang}"`).test(it.html) && flat(plain(it.html)).includes(flat(sentences(it.text)[0])), `its page is in ${NAME[lang]} too, with the same words`);
  };
  const paper = async (name, seat, lang, fits) => {
    const { id } = await until(`the message « ${name} » in ${NAME[lang]}`, async () => (await seat.ask('GET /api/mail')).rows.find((r) => fits(flat(r.subject))), 60_000, 300);
    const { subject, body } = await seat.ask('GET /api/mail/:id', { id }); read(`the message « ${name} »`, `${subject}\n${body}`, lang); came.add(name);
  };
  const subjectOf = (name, lang) => { const form = shown(words.LETTERS[name].subject[lang]); return (text) => form.test(text); };
  const act = (who, body) => a.must('POST', `/api/ops/members/${who}`, { why: 'A test of the letters.', ...body });

  for (const lang of ['fr', 'en']) {
    place.settings.people[lang] = { email: `${lang}@example.test` };
    const seat = seats[lang] = await t.seat(lang, 'computer', { signed: false, place }); seat.name = { fr: 'Odile Roy', en: 'Owen Reed' }[lang];
    await seat.goto('/sign-in'); await seat.window('login'); await turn(seat, 'login', lang); read('the sign-in card', await cardOf(seat, 'login'), lang);
    let link; await letter('signIn', seat.email, lang, async () => { ({ link } = await seat.askLink({ from: null })); });
    read('the other side of the card', await cardOf(seat, 'sent'), lang); await t.picture(seat, `sent-${lang}`);
    await seat.goto(link); await seat.window('join', { ms: seat.long }); read('the choice of a name', await cardOf(seat, 'join'), lang); await t.picture(seat, `name-${lang}`);
    await seat.join(); await paper('welcome', seat, lang, subjectOf('welcome', lang)); await letter('copyReady', seat.email, lang, () => seat.ask('POST /api/export'));
  }
  // Each of the two reports a post of the other one: one receives the answer, and the other learns that the post is gone.
  const conf = await a.must('POST', '/api/conferences', { name: word('Letters '), about: '', parent: null, hidden: false, supervised: false });
  for (const [lang, other] of [['fr', 'en'], ['en', 'fr']]) {
    const row = await post(seats[other], conf, word('Reported ')), slip = await seats[lang].ask('POST /api/reports', {},
      { id: `${lang}${row.n}aaaaaaaaaaaaaaaaaa`.slice(0, 20), target: { kind: 'post', conference: conf.id, n: row.n }, reason: 'spam', note: '' });
    await paper('receipt', seats[lang], lang, (subject) => subject.includes(slip.number));
    const { id } = await until('the case', async () => (await a.must('GET', '/api/ops/cases?state=open')).rows.find((x) => x.number === slip.number));
    await a.must('POST', `/api/ops/cases/${id}`, { verdict: 'remove', why: 'Off topic.' });
    await paper('reportAnswered', seats[lang], lang, subjectOf('reportAnswered', lang)); await paper('removed', seats[other], other, subjectOf('removed', other));
  }
  for (const lang of ['fr', 'en']) {
    const seat = seats[lang], { id } = await seat.me(); seat.page.allow(/\b40[13]\b/); // a page asks for a moment after its session ended
    await letter('suspended', seat.email, lang, () => act(id, { act: 'suspend', days: 3 }));
    await seat.window('suspended', { ms: seat.long }); read('the page of a suspended member', await cardOf(seat, 'suspended'), lang); await t.picture(seat, `suspended-${lang}`);
    await letter('suspendedOpen', seat.email, lang, () => act(id, { act: 'suspend' })); await letter('restored', seat.email, lang, () => act(id, { act: 'restore' }));
    await seat.signIn({ from: '/sign-in', join: false }); await seat.inside();
    await letter('deleted', seat.email, lang, () => seat.ask('POST /api/leave', {}, { sure: seat.name }));
    const barred = await new Thin(place, `out-${lang}@example.test`, { fr: 'Paul Lebel', en: 'Peter Lane' }[lang]).enter(lang);
    await letter('barred', barred.email, lang, () => act(barred.me.id, { act: 'ban' }));
    const ended = await new Thin(place, `ended-${lang}@example.test`, { fr: 'Luc Morin', en: 'Lucy Moore' }[lang]).enter(lang);
    await letter('suspendedOpen', ended.email, lang, () => act(ended.me.id, { act: 'suspend' }));
    await letter('erased', ended.email, lang, () => act(ended.me.id, { act: 'erase', sure: true }));
  }
  // The alerts are for the operator, whose console is in English.
  const missing = Object.keys(words.LETTERS).filter((name) => !came.has(name) && !name.startsWith('alert')); t.same(missing, [], 'every letter that a member can receive came in both languages');
  return `the sign-up and ${came.size} letters in two languages, and each sentence on data has its line of code or is one of the ${PROMISES.length} promises that a person keeps`;
}
