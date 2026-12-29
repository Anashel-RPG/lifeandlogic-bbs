// follows: proof
// 65 · A picture, a film, a sound and a text of the library, each in its own viewer. A type that has no window says so.
// Red when: `size` (app/kit/words.ts) counts a file in another unit than its bytes, or a row of the library has no « View »,
// `object-fit` of `.media-body :is(video,.viewer-image)` in app/looks/base.css becomes `none`, the page does not say why a film that it cannot read stays black,
// or an attachment that no window shows no longer says so (`noWindow` in app/mail/envelope.ts and app/files/library.ts).
import { readFileSync } from 'node:fs';
import { INVENTED, asPerson, download, draft, go, item, print, send, until, upload, word, zip } from './kit.mjs';
import { corners, cornersIn, film, onPlayer, player, wav } from './media.mjs';
import { addFile, openMail, sizeIn, view } from './play.mjs';
export const line = 65, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 2;
const VIEWS = { picture: 'png', movie: 'mp4', sound: 'wav', text: 'txt' }, NO_WINDOW = 'This type does not open in a window. You can download it.';
/** It begins as a film does, and holds none: no browser can show it. */
const broken = (whole) => Buffer.concat([whole.subarray(0, whole.readUInt32BE(0)), Buffer.alloc(4000, 7)]);
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), library = (await a.ask('GET /api/desk/board')).conferences.find((c) => c.kind === 'library'), movie = await film(a),
    words = `High water at noon. ${word('tide ')}`, bytes = { picture: corners(), movie, sound: wav(), text: Buffer.from(words), other: zip(900), spoiled: broken(movie) }, files = {}, rows = [];
  for (const kind of Object.keys(bytes)) {
    const name = `${word(kind)}.${VIEWS[kind] ?? (kind === 'other' ? 'zip' : 'mp4')}`, about = `A ${kind} for the viewers.`; files[kind] = { name }; await addFile(a, t.keep(name, bytes[kind]), about);
    const row = await until(name, async () => (await b.ask('GET /api/conferences/:id/library', { id: library.id }, {})).rows.find((r) => r.file.name === name)); rows.push(row);
    t.same([row.about, row.file.size], [about, bytes[kind].length], `A puts the ${kind} in the library with the page, and B's board has it with its description and its ${row.file.size} bytes`);
  }
  await t.picture(a, 'added'); const again = {}; for (const kind of Object.keys(bytes)) again[kind] = (await upload(a, files[kind].name, bytes[kind])).id;
  const subject = word('With media '); await send(a, draft([asPerson(await b.me())], subject, 'The same files.', { files: Object.values(again) }));
  const mail = await until('the letter', async () => (await b.ask('GET /api/mail')).rows.find((r) => r.subject === subject));
  const see = async (kind, from) => {
    // The name of the file ends with its type: the type and the size are looked for in the rest of the window.
    const { name } = files[kind]; await b.window(kind); const { text } = await b.see('', { win: kind, text: name }), rest = text.replaceAll(name, '');
    const size = sizeIn(bytes[kind].length), sizes = rest.match(/(?<![\w.,])\d[\d.,]*\s?(?:K|MB)(?!\w)/g) ?? [];
    t.must(new RegExp(`\\b${VIEWS[kind]}\\b`, 'i').test(rest), `${from}: « ${kind} » opens in its own window, with its name and its type`);
    t.same([...new Set(sizes)], [size], `${from}: its size is the one of its ${bytes[kind].length} bytes`);
    if (kind === 'text') { await b.see('', { win: kind, text: words }); return null; }
    const got = await until('the media', async () => { const p = await player(b, kind); return p && (p.kind === 'IMG' ? p.width > 0 : p.ready >= 2) && p; }, b.long); return got;
  };
  const plays = async (kind) => {
    t.must(await onPlayer(b, kind), `Tab reaches the player of the ${kind}`); const paused = async () => (await player(b, kind)).paused;
    t.must(await paused(), `the ${kind} waits for Play`);
    await b.key('Space'); await until('the play', async () => { const p = await player(b, kind); return !p.paused && p.at > 0.2; }); await b.key('Space'); await until('the pause', paused);
    const was = (await player(b, kind)).at; await b.key('Home'); await until('the first moment', async () => (await player(b, kind)).at === 0);
    await b.key('ArrowRight'); const { at } = await until('a later moment', async () => { const p = await player(b, kind); return p.at > 1 && p; });
    t.must(was > 0 && await paused(), `the ${kind} plays, pauses at ${was.toFixed(1)} s, and moves with the keyboard, to 0 then to ${at.toFixed(1)} s`);
  };
  await b.open('desk:files', { shows: 'files' });
  for (const kind of Object.keys(VIEWS)) {
    // The viewers that are open cover the library: its command brings it to the front.
    const row = rows.find((r) => r.file.name === files[kind].name); await b.press('files'); await view(b, row.file.id, 'files');
    const p = await see(kind, 'from the library');
    if (kind === 'picture') {
      t.must(p.box[0] <= p.room[0] + 1 && p.box[1] <= p.room[1] + 1, 'the picture stays inside its window');
      const shot = await b.page.raw.locator('.window[data-win="picture"] .viewer-image').last().screenshot(); await t.keep('viewer.png', shot);
      t.same(await cornersIn(shot), ['top left', 'top right', 'bottom left', 'bottom right'], 'the picture shows whole, with its four corners');
    } else if (kind !== 'text') await plays(kind);
    await t.picture(b, kind);
    const saved = b.page.raw.waitForEvent('download', { timeout: b.long }); await b.press('download', { win: kind });
    t.same(print(readFileSync(await (await saved).path())), print(bytes[kind]), `Download gives the same bytes of the ${kind}`);
  }
  const start = async (kind) => { await b.window(kind); await onPlayer(b, kind); await b.key('Space'); await until(`the ${kind}`, async () => !(await player(b, kind)).paused); };
  /** The browser says « play » to the page a moment after the player began. */
  const silent = (kind) => until(`the pause of the ${kind}`, async () => (await player(b, kind)).paused, 1000 * t.place.pace, 20);
  await start('movie'); await start('sound'); await silent('movie'); const heard = await player(b, 'sound'); // a short sound may be at its end already
  t.must(!heard.paused || heard.at >= heard.long - 0.1, 'the sound pauses the film, and goes on'); await start('movie');
  await silent('sound'); t.must(!(await player(b, 'movie')).paused, 'and the film pauses the sound, and goes on');
  await b.tidy(); await openMail(b, mail, subject); const { attached } = await b.ask('GET /api/mail/:id', { id: mail.id });
  for (const kind of Object.keys(VIEWS)) { const f = attached.find((x) => x.name === files[kind].name); await view(b, f.id, 'read'); await see(kind, 'from a message');
    await b.press('close', { win: kind }); }
  // a film that no browser can read, then a kind of file that has no viewer
  const spoiled = attached.find((x) => x.name === files.spoiled.name); await view(b, spoiled.id, 'read'); await b.window('movie');
  await b.see('[role=alert]', { win: 'movie', text: 'cannot display that file', ms: b.long }); t.must(true, 'a file that the browser cannot show says so'); await t.picture(b, 'cannot');
  const saved = b.page.raw.waitForEvent('download', { timeout: b.long }); await b.press('download', { win: 'movie' });
  t.same(print(readFileSync(await (await saved).path())), print(bytes.spoiled), 'and Download still gives its bytes'); await b.press('close', { win: 'movie' });
  const plain = attached.find((x) => x.name === files.other.name); await b.see('', { win: 'read', text: plain.name }); await t.picture(b, 'letter');
  t.same((await b.all(`${item(`file:${plain.id}`)} ${go(INVENTED.show)}`)).length, 0, 'a file with no viewer has no View');
  await b.see(item(`file:${plain.id}`), { win: 'read', text: NO_WINDOW }); t.must(true, `and says: ${NO_WINDOW}`);
  t.same(print((await download(b, plain.path)).bytes), print(bytes.other), 'and its Download works');
  const { file } = rows.find((r) => r.file.name === files.other.name); await b.press('files'); await b.open(`file:${file.id}`, { win: 'files' });
  await b.see('[role=status]', { win: 'files', text: NO_WINDOW }); t.must(true, 'the library says the same to whom opens that file');
  for (const r of rows) await a.ask('POST /api/conferences/:id/remove', { id: library.id }, { n: r.n, why: 'End of the test.' });
  return 'three kinds of media and a text opened from two places, played with the keyboard, one at a time';
}
