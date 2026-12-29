// follows: proof
// 42 · The board on a phone of 375 points. The keyboard of a true phone is in a picture of it: record 42-keyboard, with
//   proof: { device, picture, sha256, width, height, screen, keyboardTop, sendBottom }
//   `picture` is a file beside the record, « New Message » with its keyboard open. `width`, `height`, `keyboardTop` and `sendBottom` are pixels of it, and `screen` is [width, height] in points.
// Red when: the page no longer follows what the keyboard leaves (`--vv` in `seen`, workers/bbs/app/shell/phone.ts), or a target of the phone has less than 44 points
// (workers/bbs/app/looks/phone.css). The record is refused when it is of another commit than the one that answers, when its picture is older than this commit or was
// already the proof of another one, and when a number does not fit the picture.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { asConference, conference, draft, field, git, go, png, post, role, room, rowOf, same, send, until, word } from './kit.mjs';
import { find, itsTurn, openConference, openPost, openRoom, postItem, saidIn, say } from './play.mjs';
import { narrow, normal } from './screens.mjs';
export const line = 42, place = 'live', needs = ['a', 'b', 'c'], letters = { b: 1 }, makes = { c: 1 }, after = [1, 2, 3], minutes = 0.6;
export async function run(t) {
  const [a, c] = await t.people('a', 'c'), b = await t.seat('b', 'phone', { signed: false }),
    look = async (name) => { await narrow(t, b, name); await normal(t, b, name); await t.picture(b, name.replace(/-.*/, '')); };
  await b.goto('/'); await look('splash'); await b.press('login'); await b.window('login'); await look('login');
  const link = await b.askLink({ from: null }); await look('sent'); await b.goto(link.link); await b.join(); await look('desktop'); t.must(true, 'B signed in on the phone');
  const conf = await conference(c, word('Pocket '), { hidden: true, supervised: true }), w = word('mooring'), text = `read me ${w}`, row = await post(c, conf, word('Small '), text);
  await role(c, conf, b, 'moderator'); await role(c, conf, a, 'contributor'); const r = await room(a, word('Phone ')); // in an open conference, an operator posts with no wait
  await b.open('desk:board', { shows: 'board' }); await look('board'); await openConference(b, conf); await look(`conf-${conf.id}`);
  await openPost(b, conf, row, text); await look('post'); t.must(true, 'B reads');

  // the answer with a photo, then the same screen with what a keyboard leaves of it
  const reply = word('from my pocket '), name = `${word('photo')}.png`; await b.press('reply-conference'); await b.window('compose');
  await b.type('body', reply, { win: 'compose' }); await b.file([t.keep(name, await png())], { win: 'compose' }); await b.see('', { win: 'compose', text: name }); await look('compose');
  await typing(t, b, 'body', 'send', 'compose');
  await b.press('send', { win: 'compose' }); await b.shut('compose', { ms: 2 * b.long }); await itsTurn(b, `Re: ${row.subject}`);
  const mine = await until('the reply', async () => (await c.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows.find((x) => x.parent === row.n));
  t.same([mine.files, mine.from.name], [1, b.name], 'B replied with a photo');

  // a yes, a line of talk, a search
  const judged = draft([asConference(conf)], word('Judge me '), 'Waiting.'); await send(a, judged);
  const waits = await until('the waiting post', () => rowOf(a, conf.id, judged.subject)); t.same(waits.state, 'pending', 'a post of A waits');
  await b.tidy(); await openConference(b, conf); await openPost(b, conf, waits); await look('post'); await b.press('approve');
  await until('the yes', async () => (await rowOf(a, conf.id, judged.subject)).state === 'live'); t.must(true, 'B approves from the phone');
  await b.tidy(); await openRoom(b, r); await typing(t, b, 'line', 'post', `room-${r.id}`); const said = word('hello from the bus '); await say(b, r, said);
  await until('the line', async () => (await saidIn(a, r)).some((l) => l.text === said)); await look(`room-${r.id}`); t.must(true, 'B chats');
  await b.tidy(); await until('the words', async () => (await b.ask('GET /api/search', {}, { q: w, where: 'all' })).hits.length, 2 * b.long); await find(b, w);
  await b.see(`[data-item="${postItem(conf, row)}"]`, { win: 'results' }); await look('results'); t.must(true, 'B searches');
  return `sign-in, reading, a reply with a photo, a yes, a chat and a search, one screen at a time at 375 points · ${await keyboard(t)}`;
}
/** What a phone does when its keyboard opens: the page keeps its size, and says that 476 of its 812 points can be seen. The button that sends stands in them. */
async function typing(t, b, name, command, win) {
  const keys = (height) => b.page.eval((h) => { const view = window.visualViewport;
    if (h) Object.defineProperty(view, 'height', { configurable: true, get: () => h }); else delete view.height; view.dispatchEvent(new Event('resize')); }, height);
  await b.click(field(name), { win }); await keys(476);
  const foot = async (css) => { const [hit] = await b.all(css, { win }); return hit?.spot ? Math.round(hit.box[1] + hit.box[3]) : 9999; }, kind = win.replace(/-.*/, '');
  await until(`Send above the keyboard in ${kind}`, async () => (await foot(go(command))) <= 476 && (await foot(field(name))) <= 476);
  t.must(true, `${kind}: with a keyboard of 336 points, the field and the button that sends stay above it`); await t.picture(b, `typing-${kind}`); await keys(0);
}
/** What the picture of a true phone proves. It shows the commit that answers now, and the numbers are of the picture itself: a number that does not fit it stops the line. */
async function keyboard(t) {
  const { proof, commit, time } = t.record('keyboard'), { device, picture, sha256, width, height, screen, keyboardTop, sendBottom } = proof, at = join(t.folder, 'records'),
    file = join(at, basename(String(picture))), live = await t.place.commit(), print = String(sha256).toLowerCase();
  t.must(same(commit, live), `the record is of the commit that answers now, ${live.slice(0, 10)}`);
  t.must(typeof device === 'string' && device.length > 2, 'the record names the phone'); t.must(existsSync(file), `its picture is beside it: ${basename(file)}`);
  const bytes = readFileSync(file), [w, h] = sizeOf(bytes), whole = [w, h, ...screen, keyboardTop, sendBottom];
  t.same([createHash('sha256').update(bytes).digest('hex'), [w, h]], [print, [width, height]], 'the picture is the one of the record, with its size');
  // A picture that was there before the commit, or that an earlier record holds for another one, shows an earlier page.
  const born = Date.parse(await git('log', '-1', '--format=%cI', commit)),
    all = readdirSync(at).filter((f) => /^42-keyboard.*\.json$/.test(f)).map((f) => JSON.parse(readFileSync(join(at, f), 'utf8')));
  t.must(Date.parse(time) >= born && statSync(file).mtimeMs >= born, `the record and its picture are younger than the commit, which is of ${new Date(born).toISOString()}`);
  t.same(all.filter((r) => String(r.proof?.sha256).toLowerCase() === print && !same(r.commit, commit)).map((r) => r.commit), [], 'no record of another commit holds this picture');
  t.must(whole.every((n) => Number.isInteger(n) && n > 0), 'each number is a whole number of pixels or of points');
  const scale = w / screen[0];
  t.must([1, 2, 3].includes(scale) && Math.abs(h / screen[1] - scale) < 0.01 && w < h && screen[0] >= 320 && screen[0] <= 480,
    `the picture is the whole screen of a phone, ${screen.join(' × ')} points at ${scale} pixels for one`);
  const least = 200 * scale; t.must(keyboardTop < h && h - keyboardTop >= least && h - keyboardTop <= h * 0.65, `a keyboard of ${Math.round((h - keyboardTop) / scale)} points stands at the foot`);
  t.must(sendBottom >= 44 * scale && sendBottom <= keyboardTop, `on ${device}, Send ends at ${sendBottom}, and the keyboard begins at ${keyboardTop}`);
  return `${device}: Send ends ${Math.round((keyboardTop - sendBottom) / scale)} points above the keyboard`;
}
/** The width and the height that a PNG or a JPEG says of itself. */
export function sizeOf(bytes) {
  if (bytes.subarray(1, 4).toString() === 'PNG') return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  for (let at = 2; bytes[0] === 0xff && bytes[1] === 0xd8 && at + 9 < bytes.length && bytes[at] === 0xff; at += 2 + bytes.readUInt16BE(at + 2))
    if (bytes[at + 1] >= 0xc0 && bytes[at + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(bytes[at + 1])) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
  throw new Error('the picture is no PNG and no JPEG');
}
