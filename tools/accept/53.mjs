// follows: proof
// 53 · Each public page and each window of the board, on a phone, on a tablet and on a wide screen.
// Red when: `overflow-wrap` leaves `.text` in app/looks/base.css, so that a long address passes the edge, a window joins a part of the page and this script does not open it,
// the app starts on a paper and draws the board over its words (`still` of src/public/doors.ts), `settle` of app/shell/windows.ts stops at 32 px for a finger too, two events of the same hour
// lose their 44 px on a tablet (app/looks/wide.css), a long word does not break in the name of an icon (`.cell>span` of base.css), or a new rule of the sheets shortens a text with « … » in a
// place that `SHORT` does not name.
import { join } from 'node:path';
import { asPerson, conference, draft, id, letter, mailOf, post, program, room, talk, upload, wait, word } from './kit.mjs';
import { corners, film, wav } from './media.mjs';
import { outOfReach, screen } from './screens.mjs';
export const line = 53, place = 'live', needs = ['a', 'b'], letters = {}, makes = { a: 1 }, after = [2, 3], minutes = 6.5;
/** What stands on the screen at each public address: a window of the board, or the paper itself (null). */
const PAGES = { '/': 'splash', '/help': 'help', '/conferences': 'board', '/about': null, '/history': null, '/terms': null, '/conditions': null, '/privacy': null, '/confidentialite': null };
const HOUR = 3_600_000, DAY = 24 * HOUR, NOTICE = { id: 'a-notice', at: 1, text: 'The board rests tonight from two to four, and every message that you wrote stays where it is.' };
/** Where the design of the model shortens a text with « … » and the reason: where the same words stand whole. A text that is shortened in another place is a fault. */
const SHORT = {
  '.title b, .title b span': 'The title bar has one line, as in the model. A subject stands whole in its message, and the name of a conference stands whole in About.',
  '#menubar b span': 'The bar of a phone has one line for the title, between its two buttons. A subject and the title of a date stand whole in their own window. ' +
    'The name of a conference stands whole in About, and that of a file in its message. The list of rooms has more place for the name of a room.',
  '.row span': 'A row of a list has one line for each column, as in the model. What the row opens has the whole words. About has the whole name of a conference, and a message those of its files.',
  '.leaf>span': 'A conference takes one line in the tree, as in the model. Its whole name stands in About.',
  '.bottom span': 'The foot of a window has one line, as in the model. The whole name of the conference stands in About.',
  '.media-actions span': 'The name of a file has one line beside its buttons, as in the model. The message that carries the file has the whole name.',
  '[data-win=results] .note span': 'A result shows the beginning of a long message. The message opens whole.',
};
/** Runs in the page: how far the last button of the form at the front is under the edge of its window. It counts where the window cannot be made higher by hand, and on a tablet,
 *  whose controls are taller than those of a computer. A window as high as the screen scrolls. */
const under = (finger) => {
  const w = document.querySelector('.window.active'), last = w?.querySelector('.form > .bar:last-child > :last-child'), by = w?.querySelector(':scope > .bottom i');
  const end = (id) => { const bar = document.getElementById(id); return bar?.offsetHeight ? bar.offsetTop + bar.offsetHeight : 0; }, room = Math.max(end('menubar'), end('notice'));
  if (!last || (by && !finger) || w.offsetHeight > document.querySelector('#stage').clientHeight - room - 16) return 0;
  return Math.max(0, Math.round(last.getBoundingClientRect().bottom - w.querySelector(':scope > .content').getBoundingClientRect().bottom));
};
/** Runs in the page: waits until each list has come. One that never comes shows « … » in its place, and that is a fault. */
const settled = () => new Promise((go) => { const end = Date.now() + 15_000;
  const look = () => { if (!document.querySelector('.busy') || Date.now() > end) go(true); else setTimeout(look, 100); }; look(); });
/** Runs in the page: waits for the end of what moves, such as the card that turns. A thing that turns for ever is not waited for. */
const still = () => Promise.race([new Promise((go) => { setTimeout(go, 2000); }),
  Promise.allSettled(document.getAnimations().filter((one) => one.effect?.getComputedTiming().endTime !== Infinity).map((one) => one.finished))]).then(() => true);
/** The receipt of an account that ended, with every store and everything that stays: a true one exists only after line 45. */
export const RECEIPT = (now) => ({ number: 'ABCD-EFGH-JKLM-NPQR', asked: now - 60_000, ended: now,
  stores: ['account', 'prints', 'files', 'letters-files', 'conferences', 'rooms', 'people', 'directory', 'words', 'desk', 'exports']
    .map((store) => ({ store, removed: 128, left: 0, visited: now, again: now + DAY })),
  stays: [['visit-list', 'second-visit'], ['letters', 'reader'], ['answered-posts', 'conference'], ['receipt', 'no-end'], ['log', 'no-end'], ['counts', 'days-31'], ['barred', 'operator'],
    ['sealed-for-the-law', 'legal-end'], ['copies', 'days-30']].map(([what, until]) => ({ what, until })) });

export async function run(t) {
  const [a, b] = await t.people('a', 'b'), me = await a.me(), all = await kinds(), it = await life(a, b, me), first = (await a.ask('GET /api/desk')).settings, seen = {}, found = {};
  const places = Object.keys(SHORT), short = new Map();
  try {
    await a.ask('PUT /api/desk/settings', {}, { remember: false }); // each window then opens alone, at its first place
    for (const device of ['phone', 'tablet', 'wide']) {
      const s = await t.visitor(device), { raw } = s.page, faults = [], looked = new Set(); seen[device] = 0; found[device] = [faults, looked];
      // The page as somebody else would have it: the board says who is here, and the page draws the rest. On a tablet a notice of the operator stands above each window.
      let who = {}; await raw.route('**/api/hello', async (r) => { const got = await r.fetch(), hello = await got.json(), { board, me: mine } = hello;
        await r.fulfill({ response: got, json: { ...hello, board: device === 'tablet' ? { ...board, notice: NOTICE } : board, me: Object.keys(who).length ? { ...me, ...who } : mine } }); });
      const look = async (name, kind) => {
        // The Desktop turns to its page first and asks for News then. A list that is on its way is no screen yet: it is judged once it is there, at the third look at the latest.
        let m;
        for (let turn = 0; turn < 3; turn++) {
          await s.page.eval(settled); await s.page.eval(still); await s.page.eval(() => new Promise((go) => { requestAnimationFrame(() => { requestAnimationFrame(go); }); }));
          m = await screen(s, device === 'wide' ? 0 : 44, places); if (!m.short.some(({ what }) => what.includes('.busy>'))) break; }
        const lost = await outOfReach(s), no = (what) => faults.push(`${name}: ${what}`); seen[device]++; if (kind) looked.add(kind);
        for (const { place, what } of m.short) if (place) short.set(place, [...(short.get(place) ?? []), `${device} · ${name} · ${what}`]); else no(`shortened ${what}`);
        if (m.sideways > 0) no(`${m.sideways} px sideways`); if (m.out.length) no(`outside ${m.out[0]}`); if (m.cut.length) no(`cut ${m.cut[0]}`);
        const low = await s.page.eval(under, device === 'tablet'); if (low) no(`its last button is ${low} px under the edge of the window`);
        if (lost.length) no(`out of reach ${lost[0]}`); for (const one of m.small) no(`small ${one}`); await t.shot(s, `${device}-${name.replace(/\W+/g, '-')}`); };
      /** The window that a link opens: the same way as from a letter of the board. */
      const open = async (kind, given = {}) => { await s.page.eval((to) => { location.hash = to; }, `${new URLSearchParams({ open: kind, ...given })}`);
        await s.see(`.window[data-win="${kind}"]:not([aria-busy])`, { ms: s.long }); await look(kind, kind); };
      const as = async (somebody, kind) => { who = somebody; await s.goto('/'); await s.window(kind); await look(kind, kind); who = {}; };
      try {
        await raw.context().clearCookies();
        for (const [path, win] of Object.entries({ ...PAGES, [`/c/${it.conf.id}`]: `conf-${it.conf.id}`, [`/c/${it.conf.id}/${it.row.n}`]: 'post' })) {
          await s.goto(path); if (win) await s.see(`.window[data-win="${win.split('-')[0]}"]:not([aria-busy])`, { ms: s.long }); else { await s.see('article h1', { ms: s.long }); await wait(1000); }
          if (!win && (await s.all('.window')).length) faults.push(`${path}: the board stands over the words of the page`); await look(path, path === '/' ? 'splash' : null); }
        await raw.route('**/api/receipts/*', (r) => r.fulfill({ json: RECEIPT(Date.now()) })); await open('receipt', { number: 'ABCD-EFGH-JKLM-NPQR' });
        await s.goto('/sign-in'); await s.window('login'); await look('login', 'login');
        await raw.route('**/sign-in/ask', (r) => r.fulfill({ json: { sent: true, again: Date.now() + 60_000, now: Date.now() } })); // no letter leaves for a look at its card
        await s.type('email', a.email, { win: 'login' }); await s.ok('login'); await s.window('sent'); await look('sent', 'sent'); await raw.unroute('**/sign-in/ask');
        await as({ standing: 'new', name: '' }, 'join');
        await as({ standing: 'suspended', suspended: { why: `Three messages that sell something. ${'long'.repeat(30)}`, until: Date.now() + 7 * DAY } }, 'suspended');
        await raw.context().addCookies(await a.page.cookies()); await s.goto('/'); await s.inside(); await look('desktop', 'desktop');
        for (const [kind, given] of Object.entries(it.opens)) { await s.tidy();
          if (kind === 'home') { await s.page.eval((to) => { location.hash = to; }, `${new URLSearchParams({ open: kind, id: given.id })}`); await s.see('.window .home-door .poster', { ms: s.long }); await look('home, its splash'); await s.tidy(); }
          await open(kind, given);
          if (kind === 'settings') { await s.press('more-settings', { win: kind }); await look('settings, second page'); }
          if (kind === 'home-edit') for (const part of ['folders', 'members']) { await s.click(`[data-tab="${part}"]`, { win: kind }); await look(`home-edit, ${part}`); } }
        await s.tidy(); if (device === 'phone') await s.click('#menubar .more'); else await s.page.click((await s.see('[data-menu]')).spot);
        await s.see('#menu [data-go]'); await look('a menu'); await s.key('Escape');
      } finally { await raw.context().clearCookies(); }
      await t.keep(`${device}.txt`, faults.join('\n'));
    }
    for (const [device, [faults, looked]] of Object.entries(found)) {
      t.same(all.filter((kind) => !looked.has(kind)), [], `${device}: each of the ${all.length} kinds of windows of the page was looked at`);
      t.same(faults, [], `${device}: ${seen[device]} screens, no sideways scroll, nothing cut, nothing out of reach${device === 'wide' ? '' : ', targets of 44 px'}`); }
    await t.keep('shortened.txt', places.map((css) => `${css}\n  ${SHORT[css]}\n${(short.get(css) ?? ['none today']).map((one) => `  ${one}`).join('\n')}`).join('\n'));
  } finally {
    await a.ask('PUT /api/desk/settings', {}, { remember: first.remember }); await cleared(a, it);
  }
  return `${Object.entries(seen).map(([d, n]) => `${d}: ${n} screens`).join(', ')}. The model shortens a text in ${short.size} places, and each one has its reason`;
}
export async function kinds() {
  const { code, out } = await program(process.execPath, [join(import.meta.dirname, 'kinds.mjs')]); if (code) throw new Error(`kinds.mjs: ${out.slice(0, 300)}`);
  return Object.keys(JSON.parse(out));
}
/** What `life` leaves on the desk of A: a BBS, two dates, a draft and a case. A BBS that A had before stays. */
export async function cleared(a, it) { if (it.nest.fresh) await a.ask('DELETE /api/conferences/:id', { id: it.nest.id }, { sure: true });
  for (const one of it.days) await a.ask('DELETE /api/dates/:id', { id: one }); await a.ask('DELETE /api/drafts/:id', { id: it.half });
  await a.ask('POST /api/ops/cases/:id', { id: it.report }, { verdict: 'nothing', why: 'End of the test.' }); }
/** What the windows show: long names, a long address, four files, a case. And what each window needs to open. */
export async function life(a, b, me) {
  const conf = await conference(a, word('Anticonstitutionnellement, a name that is long '), { visitors: 'reader' }), him = await b.me(), of = async (name, bytes) => (await upload(b, name, bytes)).id;
  const files = [await of(`${word('A picture with a long name ')}.png`, corners()), await of(`${word('film')}.mp4`, await film(b, 2)), await of(`${word('sound')}.wav`, wav(2)),
    await of(`${word('text')}.txt`, Buffer.from(`${'Some words of a text. '.repeat(80)}\n${'long'.repeat(60)}`))];
  const row = await post(b, conf, word('A title that is long enough to touch the edge '), `${'words '.repeat(60)}\nhttps://example.com/${'long'.repeat(40)}`, { files }),
    { attached } = await a.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: row.n }), subject = word('A letter with quite a long subject '),
    r = await room(a, word('A room with a long name '));
  await letter(b, [a], subject, 'x'.repeat(300)); await talk(b, r.id, `${'words '.repeat(30)}${'long'.repeat(30)}`); await room(b, word('A private room '), { hidden: true, invite: [me.id] });
  const mail = await mailOf(a, subject), half = draft([asPerson(him)], word('A draft with a long subject '), 'long'.repeat(60)), days = [id(), id()], [day] = days,
    noon = Math.floor(Date.now() / HOUR) * HOUR; // today: the calendar opens on this week
  await a.ask('PUT /api/drafts/:id', { id: half.id }, half);
  // Two dates in the same hour, so that they share its place in the week.
  for (const [i, one] of days.entries()) await a.ask('PUT /api/dates/:id', { id: one }, { id: one, title: word('A date with a long title '), place: 'A long place', note: 'long'.repeat(40),
    starts: noon + i * 34 * 60_000, ends: noon + HOUR, day: null, zone: 'America/Toronto', colour: 1, invite: [] });
  const mine = await post(a, conf, word('Reported ')), report = id(), nest = await nestOf(a, b);
  await b.ask('POST /api/reports', {}, { id: report, target: { kind: 'post', conference: conf.id, n: mine.n }, reason: 'spam', note: 'long'.repeat(40) });
  const found = (await a.ask('GET /api/ops/cases', {}, { state: 'open' })).rows.find((c) => c.target.kind === 'post' && c.target.conference === conf.id),
    at = { id: conf.id }, one = { id: him.id, name: him.name };
  const seen = (end) => { const f = attached.find((x) => x.name.endsWith(end)); return { id: f.id, href: f.path, name: f.name, size: f.size, type: f.type, from: conf.name }; };
  const opens = { board: {}, settings: {}, icons: {}, offline: {}, help: {}, search: {}, results: { q: 'words', where: 'all' }, session: {}, mail: {}, folder: { id: 'trash' }, read: { id: mail.id },
    compose: { id: half.id }, history: { id: mail.id }, move: { items: `letter:${mail.id}` }, 'new-folder': {}, conf: at, post: { ...at, n: row.n }, about: at, access: at, 'new-conference': {}, 'new-announcement': at,
    reason: { ...at, n: row.n, act: 'remove' }, chat: {}, room: { id: r.id }, 'new-room': {}, invite: { room: r.id }, invited: {}, calendar: {}, date: { id: day }, files: {}, picture: seen('.png'),
    movie: seen('.mp4'), sound: seen('.wav'), text: seen('.txt'), directory: {}, person: { id: him.id }, profile: {}, blocked: {}, export: {}, leave: {}, report: { kind: 'letter', letter: mail.id },
    home: { id: nest.id, in: '1' }, 'home-new': {}, 'home-edit': { id: nest.id }, 'pick-icon': { icon: 'desktop' }, 'board-edit': {}, reports: {}, console: {}, case: { id: found.id }, log: {}, members: {}, notice: {}, unbar: {}, suspend: one, unsuspend: one, ban: one, erase: one };
  return { conf, row, day, days, half: half.id, report: found.id, mail, mine, room: r, nest, opens };
}
/** The BBS of A, with long words, a folder, a message, and B who asks to come in. */
async function nestOf(a, b) {
  const { home } = await a.ask('GET /api/desk'), { id: at, name } = await a.ask('POST /api/homes', {}, { name: word('A BBS with a long name '), about: 'words '.repeat(30), entry: 'ask', theme: 'plum', art: 'harbour' });
  await a.ask('PUT /api/homes/:id/folders', { id: at }, { name: word('A folder with a long name ') }); await post(a, { id: at, name }, word('A first message with a long title '));
  await b.ask('POST /api/homes/:id/join', { id: at }); return { id: at, name, fresh: !home };
}
