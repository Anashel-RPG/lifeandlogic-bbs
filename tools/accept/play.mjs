// follows: simple
// The gestures that many lines share, done on the screen as a person does them.
import { INVENTED, MAIN, field, go, item } from './names.mjs';
import { mailOf, until } from './ground.mjs';
import { wait } from './ask.mjs';

/** From the Desktop to the open window of a conference, through the conferences that hold it. */
export async function openConference(seat, conf, ...inside) {
  if (!(await seat.open_()).includes('board')) await seat.open('desk:board', { shows: 'board' });
  let win = 'board';
  for (const c of [...inside, conf]) { await seat.open(`conf:${c.id}`, { win, shows: `conf-${c.id}` }); win = `conf-${c.id}`; }
  return win;
}
export const postItem = (conf, row) => `post:${conf.id}:${row.n}`;
/** Opens one post of a conference whose window is open, and waits for its text. */
export async function openPost(seat, conf, row, text) {
  await seat.open(postItem(conf, row), { win: `conf-${conf.id}`, shows: 'post' });
  await seat.see('.message', { win: 'post', text: text ?? row.subject }); // the title comes from the list, and the message from the board, a moment later
}
export async function openMail(seat, row, text) {
  if (!(await seat.open_()).includes('mail')) await seat.open('desk:mail', { shows: 'mail' });
  await seat.open(`letter:${row.id}`, { win: 'mail', shows: 'read' });
  await seat.see('.message', { win: 'read', text: text ?? row.subject });
}
/** A new message, typed whole. A name in `to`, `cc` or `bcc` is typed and accepted as an address. */
export async function compose(seat, { to = [], cc = [], bcc = [], subject, body }) {
  await seat.press('compose'); await seat.window('compose');
  for (const [name, list] of Object.entries({ to, cc, bcc })) for (const person of list) await address(seat, name, person);
  if (subject !== undefined) await seat.type('subject', subject, { win: 'compose' });
  if (body !== undefined) await seat.type('body', body, { win: 'compose' });
}
/** Cc, Bcc and Priority show after one press, or by themselves when they hold something. */
export async function copies(seat) { if (!(await seat.all(field('cc'), { win: 'compose' })).length) await seat.press(INVENTED.copies, { win: 'compose' }); }
export async function address(seat, name, person) {
  if (name !== 'to') await copies(seat);
  await seat.type(name, person, { win: 'compose', add: true }); await seat.key('Enter');
}
export async function sendIt(seat) { await seat.press('send', { win: 'compose' }); await seat.shut('compose', { ms: seat.long }); }
/** A post that was sent on the screen waits its turn when its author has just written a lot. The board says when it leaves, and this waits until then. */
export async function itsTurn(seat, subject, ms = 30_000) {
  const { leaves } = await until(`« ${subject} » among the sent messages`, () => mailOf(seat, subject, 'out'), ms);
  if (leaves) await wait(Math.min(120_000, Math.max(0, leaves - seat.letters.now()) + 1000));
}
/** Waits until the draft on the screen is kept by the board: it answers with the text that was typed. */
export const kept = (seat, body) => until('the saved draft', async () => (await seat.ask('GET /api/drafts')).rows.find((d) => d.body.includes(body)));
/** The first page, with nobody signed in. A browser that an earlier line or run left signed in is signed out first. */
export async function asVisitor(seat) { await seat.goto('/'); if ((await seat.ask('GET /api/hello')).me) { await seat.inside(); await signOut(seat); } }
export const signOut = async (seat) => { await seat.press('sign-out'); await seat.see('#w-login, #w-splash', { ms: seat.long }); };
/** Says one line in the open window of a room. */
export async function say(seat, room, text) { await seat.type('line', text, { win: `room-${room.id}` }); await seat.key('Enter'); }
export const linesOf = async (seat, room) => (await seat.all(INVENTED.lineOfTalk, { win: `room-${room.id}`, every: true })).map((l) => l.text);
/** The lines that stand in the open window of a room, from the top to the bottom, as line:<room>:<number>. A line that the board has not numbered yet gives null. */
export const laidIn = async (seat, room) =>
  (await seat.all(INVENTED.lineOfTalk, { win: `room-${room.id}`, every: true })).sort((x, y) => x.box[1] - y.box[1]).map((l) => l.item);
/** What the board has of a room, page after page and in its own order: each line that was said, with the name that it has on the screen. */
export async function saidIn(seat, room) {
  const all = [];
  for (let more = true; more;) {
    const got = await seat.ask('GET /api/rooms/:id', { id: room.id }, all.length ? { before: all[0].n } : {}); all.unshift(...got.lines); more = got.more && got.lines.length > 0; }
  return all.filter((l) => l.kind === 'said').map((l) => ({ ...l, item: `line:${room.id}:${l.n}` }));
}
export async function openRoom(seat, room) {
  if (!(await seat.open_()).includes('chat')) await seat.open('desk:chat', { shows: 'chat' });
  await seat.open(`room:${room.id}`, { win: 'chat', shows: `room-${room.id}` });
}
/** Asks the Find window. */
export async function find(seat, q) {
  await seat.press('search'); await seat.window('search'); await seat.type('q', q, { win: 'search' }); await seat.click(MAIN, { win: 'search' }); await seat.window('results');
}
/** Seeks somebody by name, and waits for the answer. Until it comes, the rows are those of before, and they move under the pointer. */
export async function seek(seat, name, win = 'directory') {
  await seat.type('q', name, { win });
  await until(`the answer for « ${name} »`, async () => { const rows = await seat.all('[data-item^="person:"]', { win }); return rows.length > 0 && rows.every((r) => r.text.includes(name)); });
}
/** Opens the History of what is at the front, and gives its text once its lines are there. `name`: a word whose line is waited for, because a reading reaches the list a moment later. */
export const historyOf = async (seat, name) => { await seat.press('history'); await seat.see('table', { win: 'history' }); return (await seat.see('', { win: 'history', text: name })).text; };
export const itemsIn = async (seat, kind, how) => (await seat.all(`[data-item^="${kind}:"]`, how)).map((h) => h.item);
export const boxOf = async (seat, key) => (await seat.window(key)).box.map(Math.round);
export { item };
/** Operator: opens the console and one of its windows. */
export async function console_(seat, key) { await seat.press('console'); await seat.window('console');
  if (key !== 'console') { await seat.press(key, { win: 'console' }); await seat.window(key); } }
/** Changes the settings of the board on the console, with the reason that the board asks. */
export async function boardSetting(seat, name, yes, why) { await console_(seat, 'console'); await seat.tick(name, yes, { win: 'console' });
  await seat.type('why', why, { win: 'console' }); await seat.ok('console'); }
export const mine = async (seat) => { const { settings } = await seat.ask('GET /api/desk'); return settings; };
/** Escape closes an open menu. Without one, it would close the window at the front. */
const noMenu = async (seat) => { if ((await seat.all('#menu')).length) await seat.key('Escape'); };
/** Opens each menu, one after the other, and gives the lines of each: { menu, go, name, off }. No command is done. */
export async function menusOf(seat) {
  const lines = [];
  for (const heading of await seat.all('[data-menu]')) {
    await seat.page.click(heading.spot);
    lines.push(...await seat.page.eval((menu) =>
      [...document.querySelectorAll('#menu [data-go]')].map((l) =>
        ({ menu, go: l.dataset.go, name: l.innerText.trim(), off: l.disabled || l.getAttribute('aria-disabled') === 'true' })),
      heading.text));
    await noMenu(seat);
  }
  return lines;
}
export const inMenus = async (seat, command) => (await menusOf(seat)).some((l) => l.go === command && !l.off);
/** The same command, by a line of the menu bar and never by a button of the window that has the same name. */
export async function byMenu(seat, command) {
  for (const heading of await seat.all('[data-menu]')) {
    await seat.page.click(heading.spot); const [line] = (await seat.all(`#menu ${go(command)}`)).filter((l) => !l.disabled && l.spot);
    if (line) { await seat.page.click(line.spot); return; }
    await noMenu(seat);
  }
  await until(`« ${command} » in the menus`, () => false, 100);
}
/** « View » beside one file: the button of its row, and no other way. */
export async function view(seat, file, win) { await seat.see(item(`file:${file}`), { win }); await seat.click(`${item(`file:${file}`)} ${go(INVENTED.show)}`, { win }); }
/** Puts a file in the File Library with the page, as a person does: the choice of the file, its description, and the button. It waits for the row, which comes when the board has the file. */
export async function addFile(seat, path, about) {
  const win = 'files', name = path.split(/[\\/]/).at(-1); if (!(await seat.open_()).includes(win)) await seat.open('desk:files', { win: 'desktop', shows: win });
  await seat.press('attach', { win }); await seat.file([path], { win }); await seat.type('about', about, { win }); await seat.click(`.adding ${MAIN}`, { win });
  await seat.gone('.adding', { win, ms: 2 * seat.long }); await itsTurn(seat, name); await seat.see('[data-item^="file:"]', { win, text: name, ms: seat.long });
}
/** A size as the board writes it: whole kilobytes under one megabyte, and « 1K » for the smallest one. */
export const sizeIn = (bytes) => (bytes < 1024 ** 2 ? `${Math.max(1, Math.ceil(bytes / 1024)).toLocaleString('en-CA')}K` : `${Math.round(bytes / 1024 ** 2 * 10) / 10} MB`);
/** Sets the four sides of a window aside by dragging its title and its corner. */
export async function drag(seat, win, css, dx, dy) {
  await seat.window(win); let hit = await seat.see(css, { win });
  if (!hit.spot && hit.front) { await seat.page.click(hit.front); hit = await seat.see(css, { win }); } // covered: the window comes to the front first
  for (let i = 0; !hit.spot && !hit.active && i < 12; i++) { await byMenu(seat, 'cycle'); hit = await seat.see(css, { win }); } // nothing of it shows: « Next Window », as a person does
  const from = hit.spot ?? hit.box.slice(0, 2).map((n, i) => n + hit.box[i + 2] / 2);
  await seat.page.drag(from, [from[0] + dx, from[1] + dy]);
}
