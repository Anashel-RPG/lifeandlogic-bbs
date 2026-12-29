// follows: proof
// 72 · Menus: pressed and slid, clicked, typed, and the menu of the right button. Then every line of every menu, in every window.
// The live board gets the commands that only open a window or show something, for five minutes at most. The practice place gets them all.
// Red when: a command only says that it did something (`own('restore-positions', …)` in app/shell/commands.ts loses `restoreAll`), a line of a menu acts in no window,
// or Escape leaves the focus on the menu bar (`closeMenu` in `keyed`, app/shell/menu.ts).
import { asPerson, conference, draft, go, id, item, letter, mailOf, post, role, room, rowOf, talk, until, upload, wait, word } from './kit.mjs';
import { RECEIPT, cleared, kinds, life } from './53.mjs';
import { byKeys } from './69.mjs';
import { lending, marksLeft, wear } from './look.mjs';
import { wav } from './media.mjs';
import { listen, pressAll } from './menus.mjs';
import { menusOf, openConference, openPost, postItem } from './play.mjs';
export const line = 72, place = 'both', needs = ['a', 'b'], letters = {}, makes = { a: 1, b: 1 }, after = [2, 3], minutes = { live: 5, practice: 12 };
export async function run(t) {
  if (t.where === 'practice') return everyLine(t);
  const [a, b] = await t.people('a', 'b'); return `${await gestures(t, a, b)}. ${await shown(t, a, b)}`;
}

async function gestures(t, a, b) {
  const conf = await conference(b, word('Menus ')), text = `First line. ${word('copy me ')}`, row = await post(b, conf, word('Menu '), text),
    heads = () => a.all('[data-menu]'),
    openMenu = () => a.page.eval(() => { const m = document.querySelector('#menu'); return !!m && !m.hidden && m.getBoundingClientRect().height > 0; });
  /** Each act on « New Message » opens one window more: two acts would open two. */
  const once = async (how) => { await a.window('compose'); await wait(600); t.same((await a.open_()).filter((w) => w === 'compose').length, 1, `${how}, it acts once`); await a.tidy(); };
  // pressed, slid to another menu, released on a command
  const mouse = a.page.raw.mouse,
    slide = async (release) => { const [first, ...rest] = await heads(); await mouse.move(...first.spot); await mouse.down(); await wait(150);
      for (const h of rest) { await mouse.move(...h.spot, { steps: 3 }); await wait(120); const [l] = await a.all(`#menu ${go('compose')}`);
        if (l?.spot) { if (release) await mouse.move(...l.spot, { steps: 3 }); else await mouse.move(600, 640, { steps: 5 }); await mouse.up(); return; } }
      await mouse.up(); t.must(false, 'sliding opens each menu in turn'); };
  await slide(true); await once('released on a command'); await slide(false); await wait(600);
  t.same(await a.open_(), ['desktop'], 'released outside, nothing happens'); if (await openMenu()) await a.key('Escape');
  for (const head of await heads()) { await a.page.click(head.spot); const [l] = await a.all(`#menu ${go('compose')}`); if (l) { await a.page.click(l.spot); break; } await a.key('Escape'); }
  await once('with two clicks'); await byKeys(t, a, 'compose'); await once('with the keyboard');
  await a.open('desk:mail', { win: 'desktop', shows: 'mail' }); await a.see('.window[data-win="mail"]:not([aria-busy]) [data-item]');
  // F10 belongs to the browser: the letter A goes to the menus, from anywhere but a field. The focus stands on something of the window first, because Tab can also leave the page.
  const inside = () => a.page.eval(() => !!document.activeElement?.closest('.window[data-win="mail"]') && !document.activeElement.closest('input, textarea, select'));
  for (let i = 0; i < 20 && !await inside(); i++) await a.key('Tab');
  const spot = async () => { const { win, item, go: act, tag } = await a.focus(); return { win, item, act, tag }; }, held = await spot();
  await a.key('a'); await until('the focus on a menu', () => a.page.eval(() => !!document.activeElement?.dataset.menu)); await a.key('Enter');
  t.must(await openMenu(), 'the keyboard opens a menu'); await t.picture(a, 'menu');
  await a.key('Escape'); await until('the closed menu', async () => !(await openMenu()));
  t.same(await spot(), held, 'one Escape closes it and gives the focus back');
  // the right button
  await lending(a, async () => {
    for (const look of ['stripes', 'office', 'early']) {
      await wear(a, look); await a.tidy(); await openConference(a, conf); const bar = new Set((await menusOf(a)).map((l) => l.go));
      for (const [id, win] of [['desk:mail', 'desktop'], [postItem(conf, row), `conf-${conf.id}`]]) {
        if (win === 'desktop') await a.tidy(); else if (!(await a.open_()).includes(win)) await openConference(a, conf);
        const lines = (await a.context(id, { win })).map((l) => l.text).filter(Boolean),
          named = await a.page.eval(() => [...document.querySelectorAll('#menu [data-go]')].map((l) => l.dataset.go));
        t.must(lines.length > 0, `${look}: the right button on ${id.split(':')[0]} opens ${lines.length} commands`); await t.picture(a, `${look}-${win === 'desktop' ? 'icon' : 'message'}`);
        t.same(named.filter((n) => !bar.has(n)), [], `${look}: each one is in the menu bar too`); await a.click('#menu [data-go="open"]');
        await a.window(win === 'desktop' ? 'mail' : 'post'); }
    }
    await wear(a, 'stripes');
  });
  // Select All, then Copy
  await a.browser.context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: t.site }); await a.tidy(); await openConference(a, conf);
  await openPost(a, conf, row, text); await a.press('select'); await a.press('copy');
  const got = await until('the clipboard', async () => { const c = await a.page.raw.evaluate(() => navigator.clipboard.readText()); return c.includes(text) && c; });
  t.must(got.length < text.length + 400, 'Select All and Copy put the text of the message in the clipboard');
  return 'one act for each gesture, nothing outside, the focus given back, and the clipboard holds the message';
}

/** What only opens a window or shows something. A command that is not in this list is pressed in the practice place alone. */
const SHOWS = `open desktop mail files search new-folder new-conference attach download export leave close select copy compose reply history reply-sender reply-conference reply-all quote forward
  next-thread prev-thread report board next access post about directory chat profile settings offline new-room invite blocked reports session console members log notice suspend unsuspend calendar
  icons make-home open-home edit-home edit-this-home edit-board new-date today day week month sort menus move-window size-window zoom shade arrange tile stack cycle restore-positions help login`.split(/\s+/);
/** These windows show something that A alone may open. The others open for B too. */
const HERS = `desktop read compose history move access reason invite date report console case log members notice unbar suspend unsuspend ban erase home home-edit board-edit`.split(' ');
/** What a page writes for its own person while it shows something: the start of an answer, which leaves with its window, and the mark of a letter that is open.
 *  A visitor asks for a letter too, and this script answers in place of the board. */
const ITS_OWN = /^\S+: (POST \/api\/drafts\/answer|(PUT|DELETE) \/api\/drafts\/[\w-]+|POST \/api\/mail\/[\w-]+\/read|POST \/sign-in\/ask) 200$/;
/** A page that leaves at the moment when a draft does still has it on the shelf of its device. The next page asks the board for it, hears that it is gone, and forgets it. */
const LEFT = /^GET \/api\/drafts\/[\w-]+ 404$/;
/** In each kind of window of the live board, each command that only shows. Two computers of A, the one of B and a visitor share the windows. */
async function shown(t, a, b) {
  const [me, him] = [await a.me(), await b.me()], all = await kinds(), it = await life(a, b, me), book = await sweeper(t, t.place, { only: SHOWS, last: [] }), far = await t.seat('a', 'second'),
    v = await t.visitor(), { settings: hers } = await a.ask('GET /api/desk'), { settings: his } = await b.ask('GET /api/desk'), began = Date.now(), late = [];
  const windows = { desktop: {}, ...it.opens }, left = Object.keys(windows).filter((kind) => kind !== 'invited');
  // A page that leaves with an answer open keeps its draft on the board. Those of the sweep are taken away, and an older one is never touched.
  const drafts = async (seat) => (await seat.ask('GET /api/drafts')).rows, [hers_, his_] = [await drafts(a), await drafts(b)], held = new Set([...hers_, ...his_].map((d) => d.id)),
    since = hers_.find((d) => d.id === it.half).at;
  const next = (seat) => { const own = left.find((kind) => HERS.includes(kind) === (seat.who === 'a')) ?? (seat.who === 'a' ? left[0] : undefined);
    if (own) left.splice(left.indexOf(own), 1); return own; };
  // « Next Unread » finds a message in each window, although the other windows read them.
  const unread = [it.row.n, it.mine.n], one = async (seat, kind) => { for (const chosen of [null, true]) await book.sweep(seat, kind, async () => {
    await seat.ask('POST /api/desk/marks', {}, { conference: it.conf.id, unread }); await seat.goto('/'); await seat.inside();
    return { given: kind === 'person' && seat.who === 'b' ? { id: me.id } : windows[kind], chosen }; }); };
  const share = async (seat) => { for (let kind = next(seat); kind; kind = next(seat)) if (Date.now() - began < 300_000 * t.place.pace) await one(seat, kind); else late.push(kind); };
  try {
    for (const s of [a, b]) await s.ask('PUT /api/desk/settings', {}, { remember: false }); for (const s of [a, b, far]) await s.page.raw.addInitScript(listen);
    // An invitation opens in front of everything on each new page of A: its window comes first, and then A refuses it.
    await one(a, 'invited'); for (const x of (await a.ask('GET /api/invitations')).rows) await a.door('POST /api/invitations/:id', { id: x.id }, { yes: false });
    await Promise.all([share(a), share(far), share(b), outside(t, v, a, me, it, book.sweep)]);
  } finally { await a.ask('PUT /api/desk/settings', {}, { remember: hers.remember }); await b.ask('PUT /api/desk/settings', {}, { remember: his.remember }); await cleared(a, it);
    for (const s of [a, b]) for (const d of await drafts(s)) if (!held.has(d.id) && d.at >= since) await s.ask('DELETE /api/drafts/:id', { id: d.id }); }
  const took = Math.round((Date.now() - began) / 1000); t.same(late, [], `the live board gave each window in ${took} s`); book.judged(all);
  t.same(book.wrote.filter((w) => !ITS_OWN.test(w)), [], 'and none of these commands wrote anything on the board but the start of an answer and the mark of a letter that is open');
  t.must(him.id !== me.id, 'two people pressed them');
  return `On the live board, ${book.acts.length} presses of the ${new Set(book.acts.map((x) => x.go)).size} commands that only open or show, in ${all.length} kinds of windows, in ${took} s`;
}
/** Presses the commands of one window after another, and keeps what each one did. */
async function sweeper(t, place, { only = null, last }) {
  const { OPENS } = await import('../../workers/bbs/app/shell/tables.ts'), { LIST, POST } = await import('../../workers/bbs/app/conf/words.ts'), { COMPOSE, MAIL } = await import('../../workers/bbs/app/mail/words.ts'),
    most = 1500 * place.pace, ends = { next: [LIST.noneLeft, MAIL.noUnread], 'next-thread': [POST.last], 'prev-thread': [POST.first], 'save-draft': [COMPOSE.saved] };
  const done = {}, acts = [], stuck = [], bare = [], wrote = [], lines = new Map(), gone = new Set();
  /** The question for a draft that left, once for each one. A page that asked again would never have forgotten it. */
  const left = (call) => { const first = LEFT.test(call) && !gone.has(call); gone.add(call); return first; };
  const written = () => t.keep('acts.txt', [...acts.map((x) =>
    `${x.good ? 'acts' : 'DEAD'} ${x.kind} · ${x.go} · ${(x.changed ?? []).join(' ')} · ${(x.sent ?? []).map((s) => s.join(' ')).join(', ')} · ${
    x.front ?? ''} · ${x.said}`), ...wrote.map((w) => `wrote ${w}`)].join('\n'));
  const sweep = async (seat, kind, open, more) => {
    const key = `${seat.who === 'v' ? 'v' : 'in'}:${kind}`, how = { kind, open, done: done[key], last, opens: OPENS, ends, skip: ['sign-out'], only, most, ...more };
    const got = await pressAll(seat, how); done[key] = got.done;
    for (const l of got.lines) lines.set(l.go, l);
    acts.push(...got.report.map((r) => ({ kind, ...r })),
      ...got.refused.map((r) => r.join(' ')).filter((call) => !left(call)).map((go_) => ({ kind, go: go_, good: false, said: 'refused by the server' })));
    wrote.push(...got.wrote.map((w) => `${kind}: ${w.join(' ')}`)); if (got.stuck) stuck.push(kind); if (got.none) bare.push(kind); written(); };
  const judged = (all) => {
    t.same(all.filter((kind) => !done[`in:${kind}`] && !done[`v:${kind}`]), [], `each of the ${all.length} kinds of windows of the page was opened`);
    t.same([...new Set(stuck)], [], 'and stayed whole to the end'); t.same(all.filter((kind) => !acts.some((x) => x.kind === kind)), [], 'with commands to press in each one');
    t.same(acts.filter((x) => !x.good).map((x) => `${x.kind}: ${x.go}`), [], `each of the ${acts.length} commands that a menu offered in a window did something`);
    t.same(acts.filter((x) => ['join', 'suspended'].includes(x.kind) && x.front === 'login').map((x) => `${x.kind}: ${x.go}`), [], 'nobody who is in is asked to sign in again');
    const wanted = only ?? [...lines.keys()].filter((name) => name !== 'sign-out'); t.same(wanted.filter((name) => !lines.has(name)), [], 'no command that this script names has left the menus');
    t.same(wanted.filter((name) => !acts.some((x) => x.go === name && x.good)), [], `each of the ${wanted.length} commands acts in one window at least, or on the background`);
    t.must([...lines.values()].every((l) => l.name), 'and each one has its name'); };
  return { sweep, judged, acts, bare, wrote };
}
/** The windows of somebody who is not in yet. */
async function outside(t, v, a, me, it, sweep) {
  const { raw } = v.page, at = { id: it.conf.id }, also = ['login']; await raw.addInitScript(listen);
  const as = (who) => async () => { await raw.unroute('**/api/hello'); await raw.route('**/api/hello', async (r) => { const got = await r.fetch();
    await r.fulfill({ response: got, json: { ...await got.json(), me: { ...me, ...who } } }); }); await v.goto('/'); return {}; };
  await raw.route('**/api/receipts/*', (r) => r.fulfill({ json: RECEIPT(Date.now()) }));
  await raw.route('**/sign-in/ask', (r) => r.fulfill({ json: { sent: true, again: Date.now() + 60_000, now: Date.now() } }));
  await raw.route('**/api/export', async (r) => r.fulfill({ json: await a.ask('GET /api/export', {}) })); // a suspended person still takes their copy
  const first = async (given) => { await v.goto('/'); await v.window('splash'); return { given }; };
  await sweep(v, 'splash', () => first(null).then(() => ({})), { also }); await sweep(v, 'login', () => first({}), { also });
  await sweep(v, 'receipt', () => first({ number: 'ABCD-EFGH-JKLM-NPQR' }), { also }); await sweep(v, 'board', () => first({}), { also });
  await sweep(v, 'conf', () => first(at), { also }); await sweep(v, 'post', () => first({ ...at, n: it.row.n }), { also });
  await sweep(v, 'sent', async () => { await first(null); await v.press('login'); await v.window('login'); await v.type('email', a.email, { win: 'login' }); await v.ok('login');
    return {}; }, { also });
  await sweep(v, 'join', as({ standing: 'new', name: '' }));
  await sweep(v, 'suspended', as({ standing: 'suspended', suspended: { why: 'A reason.', until: Date.now() + 48 * 3_600_000 } }));
}

/** The windows that always hold a row to choose here. In another one, there may be none. */
const LISTS = ['board', 'results', 'history', 'access', 'chat', 'files', 'blocked', 'console', 'case', 'members'];
/** These acts last. Each one is done at the end of its window, which then opens again with everything back in its place. */
const LAST = ['end-session', 'block', 'unblock', 'read-all', 'delete', 'restore', 'approve', 'accept', 'maybe', 'decline', 'join-home', 'keep', 'send'];
async function everyLine(t) {
  const place = await t.own(), [a, b, c] = [await t.seat('a', 'computer', { place }), await t.seat('b', 'computer', { place }), await t.seat('c', 'computer', { place })];
  const me = await a.me(), her = await c.me(), all = await kinds(), it = await life(a, b, me), { conf } = it, book = await sweeper(t, place, { last: LAST });
  // What gives a window its other commands: a thread, a message that waits, a letter of A, an answer, a folder, a line of somebody else, a file in the library, a date with a guest.
  const under = (n) => ({ parent: { kind: 'post', conference: conf.id, n } }), second = await post(b, conf, word('Re: a '), 'An answer.', under(it.row.n)),
    third = await post(b, conf, word('Re: b '), 'The last one.', under(second.n)), watched = await conference(a, word('Watched '), { supervised: true, everyone: 'contributor' });
  // Two places that A can leave: a room of their own that nobody else sees, and a conference that is closed to the others. B and C run it together,
  // because the sweep blocks each of them, and a closed conference that one blocked person runs alone leaves the Desktop of A.
  const alone = await room(a, word('Alone '), { hidden: true }), shut = await conference(b, word('Closed '), { hidden: true });
  await role(b, shut, c, 'controller'); await role(b, shut, a, 'contributor');
  const out = word('Mine '), answer = word('Re: mine '); await letter(a, [b], out);
  await letter(b, [a], answer, 'An answer.', { parent: { kind: 'letter', id: (await mailOf(b, out)).id } });
  const mine = await mailOf(a, out, 'out'), back = await mailOf(a, answer), folder = await a.ask('POST /api/mail/folders', {}, { name: word('Folder '), parent: null }), old = word('Old ');
  await letter(b, [a], old); const thrown = await mailOf(a, old); await a.ask('POST /api/mail/delete', {}, { ids: [thrown.id] });
  const library = (await a.ask('GET /api/desk/board')).conferences.find((x) => x.kind === 'library'), file = await upload(a, `${word('sound')}.wav`, wav(1));
  await post(a, library, word('A sound '), 'A file.', { files: [file.id] }); const line = (await talk(b, it.room.id, word('A line of Ben '))).n;
  // Both events are today, because the calendar opens on this week. Ben invites A to the first one, and it carries his number in the calendar of A.
  const HOUR = 3_600_000, now = Math.floor(Date.now() / HOUR) * HOUR, event = async (seat, one, invite) => {
    await seat.ask('PUT /api/dates/:id', { id: one }, { id: one, title: word('Come '), place: '', note: '', starts: now, ends: now + HOUR, day: null, zone: 'America/Toronto', colour: 1, invite });
    return one; }, him = (await b.me()).id, invited = async () => `${await event(b, id(), [me.id])}.${him}`; let date = await invited();
  await a.ask('PUT /api/desk/settings', {}, { remember: false }); let half = it.half, spare = id(), day = it.day, waits, far;
  await t.seat('a', 'second', { place, join: false }); // the device that A signs out from here. To sign this one out would end the sweep.
  const shortcut = () => a.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: library.id, name: library.name, icon: 'board' }); let cut = await shortcut();
  /** Everything is back in its place, and the page is a new one. */
  const again = async (kind) => {
    // An invitation opens in front of everything on each new page: one waits for A when it is the window of the sweep, and none otherwise.
    const { rows: asked } = await a.ask('GET /api/invitations'); if (kind !== 'invited') for (const x of asked) await a.door('POST /api/invitations/:id', { id: x.id }, { yes: false });
    else if (!asked.length) await room(b, word('Hidden '), { hidden: true, invite: [me.id] });
    if (kind === 'session') far = (await a.ask('GET /api/sessions')).rows.find((r) => !r.here);
    if (kind === 'calendar' || kind === 'date') { const there = async () => (await a.door('GET /api/dates/:id', { id: date })).status < 400;
      if (!await there()) date = await invited(); // A declined it, and it left
      await until('the invitation', there); if (kind === 'calendar') await a.ask('POST /api/dates/:id/answer', { id: date }, { answer: 'yes' }); } // the calendar holds what was accepted
    await marksLeft(a); const { shortcuts } = await a.ask('GET /api/desk'), { rows } = await a.ask('GET /api/drafts'), has = (one) => rows.some((d) => d.id === one);
    for (const s of shortcuts) if (s.id !== cut.id) await a.ask('DELETE /api/desk/shortcuts/:id', { id: s.id });
    if (!shortcuts.some((s) => s.id === cut.id)) cut = await shortcut();
    await a.ask('POST /api/desk/marks', {}, { conference: conf.id, unread: [it.row.n, second.n, third.n] }); await a.ask('POST /api/people/:id/block', { id: her.id });
    for (const x of [it.mail, mine, back]) await a.door('POST /api/mail/restore', {}, { ids: [x.id] }); await a.door('POST /api/mail/delete', {}, { ids: [thrown.id] });
    if ((await a.door('GET /api/dates/:id', { id: day })).status >= 400) day = await event(a, id(), []);
    const write = async () => { const d = draft([asPerson(await b.me())], word('A draft '), 'Some words.'); await a.ask('PUT /api/drafts/:id', { id: d.id }, d); return d.id; };
    if (!has(half)) half = await write(); if (!has(spare)) spare = await write();
    waits = (await a.ask('GET /api/conferences/:id/posts', { id: watched.id }, {})).rows.find((r) => r.state === 'pending') ?? await pending(b, a, watched);
    await a.goto('/'); await a.inside(); };
  const at = { id: conf.id }, held = { id: watched.id }, rows = { desktop: ['desk:mail'], conf: [postItem(conf, second), postItem(conf, it.mine)],
    mail: [`letter:${back.id}`, `letter:${mine.id}`, () => `draft:${spare}`, `folder:${folder.id}`], folder: [`letter:${thrown.id}`], room: [`line:${it.room.id}:${line}`],
    session: [() => (far ? `session:${far.id}` : null)],
    calendar: [() => `date:${date}`, () => `date:${day}`], directory: [`person:${her.id}`] };
  const plan = Object.entries({ desktop: {}, ...it.opens, compose: () => ({ id: half }), date: () => ({ id: day }) }).flatMap(
    ([kind, given]) => [null, ...(rows[kind] ?? [true])].map((chosen) => ({ kind, given, chosen })));
  plan.push({ kind: 'post', given: { ...at, n: second.n } }, { kind: 'read', given: { id: back.id } }, { kind: 'read', given: { id: mine.id } }, { kind: 'date', given: () => ({ id: date }) },
    { kind: 'room', given: { id: alone.id } }, { kind: 'conf', given: { id: shut.id } });
  for (const kind of ['conf', 'post']) plan.push({ kind, given: () => (kind === 'post' ? { ...held, n: waits.n } : held), chosen: kind === 'conf' ? () => postItem(watched, waits) : null });
  // The BBS of somebody else, that A only looks at.
  const hers = await c.ask('POST /api/homes', {}, { name: word('Her BBS '), about: '', entry: 'open', theme: 'forest', art: 'icon' }); plan.push({ kind: 'home', given: { id: hers.id, in: '1' } });
  await a.page.raw.addInitScript(listen);
  const of = (x) => (typeof x === 'function' ? x() : x);
  for (const { kind, given, chosen } of plan) await book.sweep(a, kind, async () => { await again(kind); return { given: of(given), chosen: of(chosen) }; });
  await outside(t, await t.visitor('computer', { place }), a, me, it, book.sweep); await again('desktop'); await behind(t, a, `shortcut:${cut.id}`, book.acts);
  book.judged(all); t.same(LISTS.filter((kind) => book.bare.includes(kind)), [], 'each window with a list had a row to choose');
  await a.goto('/'); await a.inside(); await a.press('sign-out'); await a.see('#w-login, #w-splash', { ms: a.long }); t.must(true, '« Sign Out » leaves the board');
  return `${book.acts.length} commands pressed in ${all.length} kinds of windows, none dead`;
}
/** The two commands of the background, which act in no window: an icon goes one square down by the keys, the board keeps its place, and the icons go back. */
async function behind(t, a, cut, acts) {
  const kept = async () => (await a.ask('GET /api/desk')).icons.length, win = 'ground', did = (go_, said) => acts.push({ kind: win, go: go_, good: true, said });
  const top = async () => (await a.see(item(cut), { win })).spot[1], was = await top(), before = await kept();
  await a.pick(cut, { win }); await a.press('move-icon'); await a.key('ArrowDown'); await a.key('Enter');
  await until('the place that the board keeps', async () => await kept() === before + 1); t.must(await top() > was, '« Move Icon » puts the icon one square down, and the board keeps its place');
  did('move-icon', 'one square down'); await t.picture(a, 'background');
  await a.press('icons-back'); await until('the icons back', async () => await kept() === before && await top() === was); t.must(true, '« Put Icons Back » gives each icon its first place again');
  did('icons-back', 'back in its first place');
}
/** A message of B in a conference where A approves. */
async function pending(b, a, conf) {
  const subject = word('Waiting '), d = draft([{ kind: 'conference', id: conf.id, name: conf.name }], subject, 'It waits.'), { rev } = await b.ask('PUT /api/drafts/:id', { id: d.id }, d);
  await b.ask('POST /api/drafts/:id/send', { id: d.id }, { rev }); return until('the message that waits', () => rowOf(a, conf.id, subject));
}
