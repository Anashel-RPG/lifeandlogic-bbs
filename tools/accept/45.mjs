// follows: proof, vault
// 45 · The end of an account. Live: both devices, the receipt within ten minutes, what the others see, a new start. Practice: the second visit, and a search in every store.
// Red when: a place is taken out of `placesOf` in src/leave/places.ts or its « forget » removes nothing, `sessions.endEvery()` leaves src/leave/person.ts,
// or a store of stores.txt has a visit that the end of an account does not make.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, conference, draft, id, item, letter, mailOf, png, post, room, talk, timed, until, upload, wait, word } from './kit.mjs';
import { openConference, openMail, postItem } from './play.mjs';
import { goodbye, receipt } from './last.mjs';
export const line = 45, place = 'both', needs = ['a', 'b'], letters = { b: 2 }, makes = { a: 1 }, after = [], minutes = { live: 2.5, practice: 3 }, last = true;
const HOUR = 3_600_000;
/** Every store that the end of an account visits: the last column of the register. « self » is the object of the member, which the receipt calls « account ». A row that « stays » says why. */
const visits = () => [...new Set(readFileSync(join(ROOT, 'workers/bbs/stores.txt'), 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split(' | ').at(-1).trim())
  .filter((what) => !what.startsWith('stays:')))].map((what) => (what === 'self' ? 'account' : what)).sort();
/** Leaves something of B in each part of the board. Each word is new, so a search finds it anywhere.
 *  `whole`: with a report, which calls the operator, and a copy of the account, which sends a letter. Both are for the practice place. */
async function life(a, b, whole = false) {
  const w = Object.fromEntries(['post', 'answered', 'sent', 'draft', 'about', 'place', 'line', 'date', 'folder', 'got', 'filed', 'held', 'note'].map((k) => [k, word(`${k} of b `)])),
    conf = await conference(a, word('Ends ')), r = await room(a, word('Room of the end ')), me = await b.me();
  const file = async (kind, bytes) => { const name = `${word(kind)}.${bytes[0] === 137 ? 'png' : 'txt'}`; return { name, id: (await upload(b, name, bytes)).id }; };
  const filed = await file('filed', Buffer.from(w.filed)), held = await file('held', Buffer.from(w.held)), gift = await file('gift', await png()), face = await file('face', await png());
  const rows = [await post(b, conf, word('Alone '), w.post, { files: [filed.id] }), await post(b, conf, word('Answered '), w.answered)];
  const answer = await post(a, conf, word('Re of a '), `> ${w.answered}\nI answer you.`, { parent: { kind: 'post', conference: conf.id, n: rows[1].n } });
  const subject = word('Last letter '); await letter(b, [a], subject, w.sent, { files: [gift.id] }); await letter(a, [b], word('To b '), w.got);
  const d = draft([], word('Half '), w.draft, { files: [held.id] }); await b.ask('PUT /api/drafts/:id', { id: d.id }, d);
  await b.ask('PUT /api/people/me', {}, { name: me.name, location: w.place, about: w.about, picture: face.id }); await talk(b, r.id, w.line);
  await b.ask('POST /api/mail/folders', {}, { name: w.folder, parent: null });
  const date = id(), day = Date.now() + 24 * HOUR;
  await b.ask('PUT /api/dates/:id', { id: date },
    { id: date, title: w.date, place: '', note: '', starts: day, ends: day + HOUR, day: null, zone: 'America/Toronto', colour: 1, invite: [] });
  if (whole) {
    await b.ask('POST /api/reports', {}, { id: id(), target: { kind: 'post', conference: conf.id, n: answer.n }, reason: 'spam', note: w.note });
    await b.ask('POST /api/export'); await until('the copy of the account', async () => (await b.ask('GET /api/export')).state === 'ready', 120_000, 500);
  }
  return { w, conf, rows, answer: answer.n, subject, me, names: [filed, held, face, d, ...rows].map((x) => x.name ?? x.subject) };
}
const count = (r) => r.stores.reduce((n, s) => n + s.left, 0);
const every = (t, r) => t.same(r.stores.map((s) => s.store).sort(), visits(), `the receipt lists the ${visits().length} stores that stores.txt gives to the end of an account`);
export async function run(t) { return t.where === 'live' ? live(t) : after_(t); }

async function live(t) {
  const [a, b] = await t.people('a', 'b'), phone = await t.seat('b', 'phone'), it = await life(a, b), old = [await b.cookie(), await phone.cookie()];
  const found = async (words) => (await a.ask('GET /api/search', {}, { q: words.split(' ').at(-1), where: 'all' })).hits.length;
  await until('the words of B in the index', async () => await found(it.w.post) > 0 && await found(it.w.answered) > 0, 4 * a.long);
  const asked = () => Promise.all(old.map(async (cookie) => (await t.place.call('/api/mail', { headers: { cookie } })).status));
  t.must((await phone.me()).id === it.me.id && old[0] !== old[1] && String(await asked()) === '200,200', 'B is signed in on a computer and on a phone');
  t.must(Date.now() - (await b.me()).signedIn < 12 * HOUR, 'B signed in less than 12 hours ago'); await b.press('leave'); await b.window('leave');
  await b.see('[data-go="export"]', { win: 'leave' }); t.must(true, 'the copy of the account is offered first'); await t.picture(b, 'leave'); await b.ok('leave');
  await b.see('[name="sure"]', { win: 'leave' }); t.same(await asked(), [200, 200], 'one more question is asked, and nothing has happened yet');
  await t.picture(b, 'sure'); for (const s of [b, phone]) s.page.allow(/\b40[13]\b/); // a page of B still asks for a moment after its account left, and the board says no
  await b.type('sure', b.name, { win: 'leave' }); await b.ok('leave');
  const ms = await timed(() => until('the end of both sessions', async () => (await asked()).every((n) => n === 401), 5000, 100));
  t.must(true, `both sessions of B ended in ${Math.round(ms)} ms`);
  await phone.see('#notice', { text: 'You are signed out on this device', ms: phone.long }); t.must(true, 'the phone says it, and nobody touched it'); await t.picture(phone, 'phone');
  const { text } = await b.see('', { win: 'receipt', text: 'Keep this number', ms: b.long }), number = /([A-Z2-9]{4}-){3}[A-Z2-9]{4}/.exec(text)?.[0];
  t.must(number, `the receipt has the number ${number}`);
  await t.picture(b, 'receipt');
  const paper = await receipt(t.site, number); t.figures.left = count(paper); every(t, paper);
  t.must(paper.stores.every((s) => s.visited && s.again), 'each store was visited, and has the day of its second visit');
  // The conferences are visited first and tell the index at once, so the visit to the index may find nothing: the search itself says that the words are gone.
  t.same(paper.stores.filter((s) => !s.removed && !['desk', 'exports', 'words'].includes(s.store)).map((s) => s.store), [], 'each store where B had something gave it up');
  t.same([await found(it.w.post), await found(it.w.answered)], [0, 0], 'and the search, which found the words of both posts, finds neither');
  t.same(paper.stores.filter((s) => s.left).map((s) => s.store), [], 'nothing is left in any of them, but what the list of « stays » says');
  t.must(paper.stays.length > 0 && paper.ended - paper.asked <= 600_000, `all within ${Math.round((paper.ended - paper.asked) / 1000)} s`);
  const place = `conf-${it.conf.id}`; await openConference(a, it.conf);
  const { text: row } = await a.see(item(postItem(it.conf, it.rows[1])), { win: place, text: 'Message removed by its author' });
  t.must(row.includes('Former member') && !(await a.text(place)).includes(b.name), 'the answered post reads « Message removed by its author », of a former member'); await t.picture(a, 'post');
  const all = await a.door('GET /api/conferences/:id/posts', { id: it.conf.id }, {}), one = (n) => a.door('GET /api/conferences/:id/posts/:n', { id: it.conf.id, n });
  t.same(all.json.rows.map((x) => x.n), [it.rows[1].n, it.answer], 'the post that nobody answered has left the list');
  const words = [all.text, ...await Promise.all([it.rows[0].n, it.rows[1].n, it.answer].map(async (n) => (await one(n)).text))].join('\n');
  t.same([it.w.post, it.w.answered, ...it.rows.map((x) => x.subject), b.name].filter((x) => words.includes(x)), [], 'no word of B is in the conference, the answer that quoted them included');
  await a.tidy(); await openMail(a, await mailOf(a, it.subject), it.w.sent); await a.see('', { win: 'read', text: 'Former member' });
  t.must(!(await a.text('read')).includes(b.name), 'the letter that A received stays, signed « Former member »'); await t.picture(a, 'letter');
  t.same((await a.door('GET /api/people/:id', { id: it.me.id })).status, 404, 'the profile of B does not exist');
  await t.place.shut('b', 'computer', { empty: true }); const again = await t.seat('b'), me = await again.me();
  t.must(me.id !== it.me.id, 'the same address joined again as a new person'); const mail = (await again.ask('GET /api/mail')).rows;
  t.same([mail.length, (await again.ask('GET /api/drafts')).rows.length, (await again.ask('GET /api/desk')).shortcuts.length], [1, 0, 0],
    'with a welcome letter and nothing of the old account');
  return `receipt ${number}: ${paper.stores.length} stores visited, ${count(paper)} things left, and the address joined again`;
}

async function after_(t) {
  const place = await t.own(), { clock } = place.practice, a = await t.seat('a', 'computer', { place }), old = await t.seat('b', 'computer', { place });
  const it = await life(a, old, true), pass = async (ms) => { await clock.move(ms); for (let i = 0; i < 20; i++) { await clock.move(30_000); await wait(100); } };
  await pass(13 * HOUR); await old.refused('POST /api/leave', {}, { sure: old.name }, { status: 403, why: 'recent' });
  t.must(true, 'thirteen hours after the sign-in, the board asks for a new one before it deletes anything');
  await place.shut('b', 'computer', { empty: true }); const b = await t.seat('b', 'computer', { place }); b.page.allow(/\b40[13]\b/);
  const number = await goodbye(b); await pass(0); const first = await receipt(place.site, number, 120_000); every(t, first);
  await pass(25 * HOUR); const second = await until('the end of the second visit',
    async () => { const r = await receipt(place.site, number); return r.stays.every((s) => s.what !== 'visit-list') && r; }, 120_000, 1000);
  t.must(second.stores.every((s) => s.visited > first.ended + 23 * HOUR), 'the second visit went to every store, a day later');
  t.same(second.stores.filter((s) => !s.removed).map((s) => s.store), [], 'each store had something of B, and gave it up'); t.same(count(second), 0, 'the receipt says that nothing is left');

  // The stand-in keeps the letters that left the board, as a mail box outside does. All the rest is searched, and the copies of the nights are what docs/data.md says stays.
  const dump = await place.practice.dump(), ours = { ...dump, objects: dump.objects.filter((o) => o.class !== 'PostOffice') }, num = it.me.id, mineOnly = `Person ${(await a.me()).id}`;
  t.must(ours.files.some((f) => f.bucket === 'COPIES'), `${ours.objects.length} objects and ${ours.files.length} files are searched, and a night has made its copies`);
  const find = async (what) => (await place.practice.find(what, ours)).filter((x) => x.bucket !== 'COPIES'), told = (all) => all.map((x) => x.where);
  const { sent, got, ...gone } = it.w, left = [];
  for (const text of [...Object.values(gone), ...it.names, b.email, b.name]) left.push(...told(await find(text)).map((where) => `${text}: ${where}`));
  // Its number stays in the operator's log, and in the lists of the numbers that ended. The name of an object is of the practice place: Cloudflare keeps none.
  const kept = (x) => x.where.endsWith('its name') || x.table === `entry erased:${num}` || (x.object?.startsWith('Desk ') && x.table === 'log');
  left.push(...told((await find(num)).filter((x) => !kept(x))).map((where) => `the number of B: ${where}`));
  t.figures.left = left.length; t.same(left, [], 'a search in every table, entry and file finds no text, name, address, file or number of B');
  for (const text of [sent, got]) { const where = [...new Set((await find(text)).map((x) => x.object))]; t.same(where, [mineOnly], 'a letter between A and B is still with A, and nowhere else'); }
  return `after the second visit, ${Object.keys(gone).length + it.names.length + 3} words of B were searched in every store, and ${left.length} were left`;
}
