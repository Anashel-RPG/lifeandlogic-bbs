// follows: proof
// 36 · A suspension ends the sessions at once, says why, and loses nothing.
// Red when: the page that is open hears that its sessions are over and not why (`suspended` in `standing`, workers/bbs/src/sign/person.ts, or `over` in workers/bbs/app/kit/store.ts),
// or a session goes on (`this.sessions.endEvery()` in `#endEvery`, workers/bbs/src/sign/person.ts), or the suspension takes the posts or the chat lines away (`standing`, same file).
import { conference, download, draft, id, letter, mailOf, png, post, print, room, talk, timed, until, upload, word } from './kit.mjs';
import { console_, saidIn, seek } from './play.mjs';
export const line = 36, place = 'live', needs = ['a', 'b'], letters = { b: 1 }, makes = { b: 1 }, after = [2, 3, 42], minutes = 0.3;
const DAY = 86_400_000;
/** What B has on the board, piece by piece, by the doors that the page uses. */
async function belongings(b, conf, near, hall) {
  const desk = await b.ask('GET /api/desk'), { rows: folders } = await b.ask('GET /api/mail/folders'), { id: num } = await b.me(), all = {};
  for (const folder of new Set(['mailbox', ...folders.map((f) => f.id)])) all[`the letters of « ${folder} »`] = (await b.ask('GET /api/mail', {}, { folder })).rows;
  const { online, ...profile } = await b.ask('GET /api/people/:id', { id: num }), at = { id: conf.id }, { rows: titles } = await b.ask('GET /api/conferences/:id/posts', at, {});
  return { ...all, 'the folders': folders, 'the drafts': (await b.ask('GET /api/drafts')).rows, 'the settings': desk.settings, 'the shortcuts': desk.shortcuts, 'the marks of reading': desk.marks,
    'the posts of a conference': titles, 'the text of each post': await Promise.all(titles.map(({ n }) => b.ask('GET /api/conferences/:id/posts/:n', { ...at, n }))),
    'the chat rooms': (await b.ask('GET /api/rooms')).rows, 'the lines of a room': await saidIn(b, hall),
    'the closed conferences': desk.seats, 'the rights in a conference': await b.ask('GET /api/conferences/:id/rights', at), 'the profile': profile,
    'the people blocked': (await b.ask('GET /api/people/blocked')).rows, 'the calendar': (await b.ask('GET /api/dates', {}, near)).rows };
}
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), phone = await t.seat('b', 'phone'), him = await b.me(), why = `Three rude posts. ${word('why')}`,
    { contact } = (await a.ask('GET /api/hello')).board, bytes = await png(), titles = ['Kept ', 'Filed ', 'Thrown '].map((x) => word(x));
  // one thing of each kind for B: letters in three places, a file, a draft, a folder, a shortcut, a flag, a closed conference with two posts, a room with two lines, a date
  const file = await upload(a, `${word('kept')}.png`, bytes); for (const [i, subject] of titles.entries()) await letter(a, [b], subject, undefined, i ? {} : { files: [file.id] });
  const [kept, filed, thrown] = [await mailOf(b, titles[0]), await mailOf(b, titles[1]), await mailOf(b, titles[2])];
  const box = await b.ask('POST /api/mail/folders', {}, { name: word('Box '), parent: null });
  await b.ask('POST /api/mail/move', {}, { ids: [filed.id], folder: box.id }); await b.ask('POST /api/mail/delete', {}, { ids: [thrown.id] });
  const it = draft([], word('Half '), 'Not finished.'); await b.ask('PUT /api/drafts/:id', { id: it.id }, it);
  const conf = await conference(b, word('Mine '), { hidden: true }); await post(b, conf, word('Read ')); const row = await post(b, conf, word('Flag '));
  // both posts are read, and the second one gets its flag back
  for (const mark of [{ all: row.n }, { unread: [row.n] }]) await b.ask('POST /api/desk/marks', {}, { conference: conf.id, ...mark });
  const hall = await room(b, word('Hall '), { hidden: true }); for (const said of ['First ', 'Second ']) await talk(b, hall.id, word(said));
  const cut = await b.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: conf.id, name: conf.name, icon: 'board' }), date = id(), starts = Date.now() + DAY, { made } = b.place;
  made.dates.push(date); made.of[date] = 'b';
  await b.ask('PUT /api/dates/:id', { id: date }, { id: date, title: word('Mine '), place: '', note: '', starts, ends: starts + 3600_000, day: null, zone: 'America/Toronto', colour: 2, invite: [] });
  const near = { from: starts - 3 * DAY, to: starts + 3 * DAY }, before = await belongings(b, conf, near, hall), none = Object.keys(before).filter((k) => (before[k].rows ?? before[k]).length === 0);
  // Another line may have left an empty folder in the MailBox of B.
  const may = (k) => k === 'the people blocked' || (k.startsWith('the letters of « f-') && !k.includes(box.id));
  t.same(none.filter((k) => !may(k)), [], `B has something of each kind on the board: ${Object.keys(before).filter((k) => !k.startsWith('the letters of « f-')).join(', ')}`);

  // the act of the operator, while B is on the board with a computer and a phone
  await console_(a, 'members'); await seek(a, b.name, 'members'); await a.pick(`person:${him.id}`, { win: 'members' }); await a.press('suspend');
  await a.type('why', why, { win: 'suspend' }); await t.picture(a, 'suspend'); await a.key('Enter');
  const asks = async (s) => { const mail = await s.door('GET /api/mail'), live = await s.door('GET /api/line', {}, undefined, { line: true });
    return [mail.status, mail.json?.error, live.status, live.json?.error]; };
  const ms = await timed(() => until('the end of the two sessions of B', async () => (await Promise.all([b, phone].map(asks))).every((x) => String(x) === '401,SIGN_IN,401,SIGN_IN'),
    5000 * t.place.pace, 100));
  t.must(true, `the two sessions of B ended ${Math.round(ms)} ms after the act: the board asks for a sign-in, and no live line opens`);
  for (const s of [b, phone]) {
    const page = await s.see('[data-state~="suspended"]', { win: 'suspended', ms: s.long }); t.must(page.text.includes(why), `${s.called}: the page that was open says the reason, by itself`);
    const links = await s.page.eval(() => [...document.querySelectorAll('#w-suspended a[href]')].map((l) => l.getAttribute('href')));
    t.must(links.includes(contact) || links.includes(`mailto:${contact}`), `${s.called}: and it gives the address where B can answer`); await t.picture(s, `suspended-${s.device}`); }

  // the restore, then B returns and finds each thing
  await a.pick(`person:${him.id}`, { win: 'members' }); await a.press('unsuspend'); await a.type('why', 'A mistake.', { win: 'unsuspend' }); await a.key('Enter');
  await until('the restore', async () => (await a.ask('GET /api/ops/members', {}, { q: b.name })).rows.find((r) => r.id === him.id)?.standing === 'member');
  await b.signIn(); t.same((await b.me()).id, him.id, 'B signs in again and is in the same account'); const now = await belongings(b, conf, near, hall);
  for (const [what, had] of Object.entries(before)) t.same(now[what], had, `${what}: the same as before`);
  const back = await b.ask('GET /api/mail/:id', { id: kept.id }), again = await download(b, back.attached[0].path);
  t.same(print(again.bytes), print(bytes), 'and the file of a letter opens, byte for byte');
  await b.ask('DELETE /api/desk/shortcuts/:id', { id: cut.id }, {}); await b.ask('DELETE /api/mail/folders/:id', { id: box.id }, { sure: true });
  return `B was out in ${Math.round(ms)} ms on two devices, with the reason on each, then found ${Object.keys(before).length} kinds of things again`;
}
