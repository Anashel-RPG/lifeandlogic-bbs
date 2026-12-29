// follows: proof, need
//   node tools/stage.mjs files --size 1280x800 --do test/files-page/page/proof.mjs
// What only a browser can prove: an upload that is cut, the players with the keyboard, one at a time, a file of this device that no request carries.
import assert from 'node:assert/strict';
import { at, bytes, rows, uploads } from '../answers.mjs';
import { withoutPlace } from '../../../workers/bbs/app/files/photo.ts';
import { exif, film, into, intoPng, movingGif, movingWebp, partsOf, piece, png, tiff, wav, webp, xmp, zip } from '../media.mjs';

async function until(what, fn, ms = 15_000) {
  for (const end = Date.now() + ms; ;) {
    const got = await fn();
    if (got) return got;
    assert.ok(Date.now() < end, `never: ${what}`);
    await new Promise((ok) => { setTimeout(ok, 50); });
  }
}
/** Runs in the page: a small photo as a camera writes it, with nothing in it but its picture. */
async function drawn([type, x = 0]) {
  const c = document.createElement('canvas'), pen = c.getContext('2d');
  c.width = 32; c.height = 16;
  pen.fillStyle = '#fd6'; pen.fillRect(x, 0, 9, 9); pen.fillStyle = '#246'; pen.fillRect(20, 4, 12, 12);
  return [...new Uint8Array(await (await new Promise((ok) => { c.toBlob(ok, type); })).arrayBuffer())];
}
/** Runs in the page: what a person sees of a photo, its size and each of its points. */
async function shown([type, list]) {
  const img = new Image(), c = document.createElement('canvas');
  img.src = URL.createObjectURL(new Blob([new Uint8Array(list)], { type }));
  await img.decode();
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  return { size: `${c.width} x ${c.height}`, points: [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data].join() };
}
/** Runs in the page: each frame of a picture that moves, how long it stays, and how often the whole plays. */
async function frames([type, list]) {
  const film = new ImageDecoder({ type, data: new Uint8Array(list) }), c = new OffscreenCanvas(1, 1), all = [];
  await film.tracks.ready; await film.completed;
  const { frameCount, repetitionCount } = film.tracks.selectedTrack;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    const { image } = await film.decode({ frameIndex });
    c.width = image.displayWidth; c.height = image.displayHeight;
    c.getContext('2d').drawImage(image, 0, 0);
    all.push(`${image.duration} ${c.width} x ${c.height} ${c.getContext('2d').getImageData(0, 0, c.width, c.height).data.join()}`);
    image.close();
  }
  return { all, frameCount, repetitionCount };
}
/** Runs in the page: how far the player can move. */
const ends = (w) => {
  const m = document.querySelector(`[data-win="${w}"] :is(video,audio)`);
  return [m.duration, m.seekable.length && m.seekable.end(0), m.currentTime];
};
export default async function proof({ page }) {
  const base = new URL(page.url()).origin, context = page.context(), done = (words) => console.log(`  holds: ${words}`), sent = [];
  page.on('request', (r) => sent.push({ url: r.url(), method: r.method(), body: r.postDataBuffer() }));
  const files = page.locator('#w-files');
  const item = (id) => files.locator(`[data-item="file:${id}"]`);
  const library = async () => { await page.goto('about:blank'); await page.goto(`${base}/#open=files`); await files.locator('tbody tr').first().waitFor(); };
  const player = (win) => page.evaluate((w) => {
    const m = document.querySelector(`[data-win="${w}"] :is(video,audio)`);
    return m && { paused: m.paused, at: m.currentTime, ready: m.readyState };
  }, win);
  const add = (name, buffer, mimeType = '') => files.locator('[name=file]').setInputFiles({ name, mimeType, buffer });
  // The stage serves a file whole. The board serves the piece that a player asks for, and a player moves only then. With one byte, a viewer learns the name, the size and the type.
  const tasted = [], MIME = { wav: 'audio/wav', mp4: 'video/mp4', png: 'image/png' };
  await page.route(/\/files\/c\/.*show=1$/, async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').pop(), body = bytes.get(id), { range = '' } = route.request().headers(), [, from, to] = /bytes=(\d+)-(\d*)/.exec(range) ?? [];
    if (range === 'bytes=0-0') tasted.push(id);
    if (!body || from === undefined) return route.fallback();
    const end = Math.min(Number(to || body.length - 1), body.length - 1), { name, type } = rows.find((r) => r.file.id === id).file, headers = { 'accept-ranges': 'bytes',
      'content-range': `bytes ${from}-${end}/${body.length}`, 'content-disposition': `inline; filename="file"; filename*=UTF-8''${encodeURIComponent(name)}` };
    return route.fulfill({ status: 206, headers, contentType: MIME[type] ?? 'application/octet-stream', body: body.subarray(Number(from), end + 1) });
  });
  bytes.set('f-scope', await film(context, 4));

  // A cut in the middle
  await library();
  at.part = 1_000_000; at.pause = 150;
  const heavy = Buffer.concat([zip(), Buffer.from(Array.from({ length: 5_200_000 }, (_, i) => i * 31 % 251))]);
  await add('heavy.zip', heavy, 'application/zip');
  const [up] = await until('the third part', () => { const [one] = [...uploads.values()]; return one?.parts.size >= 3 && [one]; });
  await context.setOffline(true);
  await files.locator('[data-state=paused]').waitFor();
  const had = [...up.parts.keys()], from = sent.length;
  assert.ok(had.length < 6, 'the cut came in the middle');
  await files.locator('[name=about]').fill('Every chart of the coast'); await page.keyboard.press('Enter');
  assert.equal(at.sent.length, 0);
  await page.keyboard.press('Escape'); await files.waitFor({ state: 'detached' });
  await context.setOffline(false);
  await until('the post', () => at.sent.length === 1, 30_000);
  const again = sent.slice(from).map((r) => Number(/parts\/(\d+)$/.exec(r.url)?.[1])).filter((n) => had.includes(n));
  assert.deepEqual(again, [], 'no part that had arrived goes again');
  assert.ok(bytes.get(up.id).equals(heavy));
  assert.equal(at.sent[0].body, 'Every chart of the coast');
  assert.deepEqual(at.sent[0].files, [up.id]);
  done('a file of six parts, cut after some, goes on by itself with its window closed, and joins the library with its description, the same byte for byte');
  at.pause = 0; at.part = 5 * 1024 * 1024;

  // A description is required, and Remove stops the file
  await library();
  assert.equal(await files.locator('tbody tr').first().locator('b').textContent(), 'heavy');
  await add('light.png', png(40, 40), 'image/png'); await files.locator('[data-state=ready]').waitFor();
  await files.locator('[data-go=add]').click();
  assert.equal(await page.evaluate(() => document.activeElement.name), 'about'); assert.equal(at.sent.length, 1);
  await files.locator('.adding [data-go=remove]').click();
  assert.equal(await files.locator('.adding').count(), 0);
  done('a file without a description is asked for one, and Remove takes it away');

  // A photo leaves with its picture and nothing else, and it shows the same
  const [flat, sheet, soft] = [await page.evaluate(drawn, ['image/jpeg']), await page.evaluate(drawn, ['image/png']), await page.evaluate(drawn, ['image/webp'])].map((b) => Buffer.from(b));
  const note = '<x drone-dji:Latitude="44,38.9N"/>', photo = into(flat, exif({ turn: 6 }), xmp(note));
  const wide = webp([...piece('VP8X', [0x1c, 0, 0, 0, 31, 0, 0, 15, 0, 0]), ...partsOf(soft), ...piece('EXIF', tiff({ turn: 6 })), ...piece('XMP ', [...Buffer.from(note)])]);
  for (const [type, full] of Object.entries({ 'image/jpeg': photo, 'image/png': intoPng(sheet, ['eXIf', tiff({ turn: 6 })], ['tEXt', [...Buffer.from(note)]]), 'image/webp': wide })) {
    const { bytes: left, read } = withoutPlace(new Uint8Array(full)), [was, now] = [await page.evaluate(shown, [type, [...full]]), await page.evaluate(shown, [type, [...left]])];
    assert.ok(read && !Buffer.from(left).includes('44,38.9N') && !Buffer.from(left).includes('Lamp 3'), type);
    assert.equal(now.size, was.size, type); assert.ok(now.points === was.points, `${type} shows the same points`);
    console.log(`  ${type}: ${full.length} bytes, then ${left.length}, and it shows ${now.size}`);
  }
  const steps = [];
  for (const x of [0, 8, 16]) steps.push(Buffer.from(await page.evaluate(drawn, ['image/webp', x])));
  const comment = [0x21, 0xfe, note.length, ...Buffer.from(note), 0], program = [0x21, 0xff, 11, ...Buffer.from('XMP DataXMP'), note.length, ...Buffer.from(note), 0];
  const moving = { 'image/webp': [movingWebp(steps, 32, 16, [...piece('EXIF', tiff()), ...piece('XMP ', [...Buffer.from(note)])]), 3], 'image/gif': [movingGif([...comment, ...program]), 4] };
  for (const [type, [full, count]] of Object.entries(moving)) {
    const { bytes: left, read } = withoutPlace(full), was = await page.evaluate(frames, [type, [...full]]), now = await page.evaluate(frames, [type, [...left]]);
    assert.deepEqual([read, was.frameCount, was.repetitionCount > 1, new Set(was.all).size], [true, count, true, count], `${type} moves before`);
    assert.ok(!Buffer.from(left).includes('44,38.9N') && !Buffer.from(left).includes('Lamp 3'), type);
    assert.deepEqual([now.frameCount, now.repetitionCount, now.all.every((one, i) => one === was.all[i])], [count, was.repetitionCount, true], `${type} moves the same`);
    console.log(`  ${type}, moving: ${full.length} bytes, then ${left.length}, and the same ${count} frames`);
  }
  const arrived = async () => { await files.locator('[data-state=ready]').waitFor(); return bytes.get([...uploads.keys()].at(-1)); };
  await add('pier.jpg', photo, 'image/jpeg');
  assert.ok((await arrived()).equals(Buffer.from(withoutPlace(new Uint8Array(photo)).bytes)), 'what arrived is what left');
  assert.equal(await files.locator('.adding .note:not([hidden])').count(), 0);
  await files.locator('.adding [data-go=view]').click();
  await until('the photo, upright', () => page.evaluate(() => { const i = document.querySelector('[data-win=picture] .viewer-image'); return i?.naturalWidth === 16 && i.naturalHeight === 32; }));
  await page.locator('[data-win=picture] .media-actions [data-go=close]').click(); await files.locator('.adding [data-go=remove]').click();
  // A photo that nobody can follow: the page says it, and every byte goes
  const lost = Buffer.concat([flat.subarray(0, 2), Buffer.from([0xff, 0xe1, 0xff, 0xff]), flat.subarray(2)]);
  await add('lost.jpg', lost, 'image/jpeg');
  assert.ok((await arrived()).equals(lost)); await files.getByText('could not read what the camera wrote').first().waitFor();
  await files.locator('.adding [data-go=remove]').click();
  done('a photo leaves with its picture and nothing else, and still shows upright. The page says when it could not read one');

  // The viewers and their keys
  await library();
  for (const [win, id] of [['movie', 'f-scope'], ['sound', 'f-beacon']]) {
    if (!(await files.isVisible())) await library();
    await page.evaluate(() => { document.querySelector('#w-files').focus(); });
    await item(id).locator('[data-go=view]').evaluate((b) => b.click());
    await until(`the ${win}`, async () => (await player(win))?.ready >= 2);
    assert.ok((await player(win)).paused, `${win} waits for Play`);
    await until('the focus on the player', () => page.evaluate(() => /^(VIDEO|AUDIO)$/.test(document.activeElement?.tagName)));
    await page.keyboard.press('Space'); await until(`${win} plays`, async () => { const p = await player(win); return !p.paused && p.at > 0; });
    await page.keyboard.press('Space'); await until(`${win} pauses`, async () => (await player(win)).paused);
    await page.keyboard.press('Home'); const start = await until('the start', async () => { const p = await player(win); return p.at < 0.2 && p; });
    await page.keyboard.press('ArrowRight');
    await until(`${win} moves, ${JSON.stringify(await page.evaluate(ends, win))}`, async () => (await player(win)).at > start.at + 0.2);
    done(`the ${win} plays, pauses and moves with Space, Home and the arrows`);
  }
  const play = (win) => page.evaluate((w) => { void document.querySelector(`[data-win="${w}"] :is(video,audio)`).play().catch(() => {}); }, win);
  await play('movie'); await until('the film', async () => !(await player('movie')).paused); await play('sound');
  await until('the film stops for the sound', async () => (await player('movie')).paused && !(await player('sound')).paused);
  await play('movie'); await until('the sound stops for the film', async () => (await player('sound')).paused && !(await player('movie')).paused);
  done('one plays at a time');
  const words = await page.locator('[data-win=movie]').innerText();
  for (const need of [/Harbour-scope\.mp4/, /MP4 · 0:0\d · \d+K/]) assert.match(words, need);
  let loads = 0; page.on('download', () => { loads++; });
  await library(); await item('f-scope').locator('[data-go=view]').click();
  await page.locator('[data-win=movie] [data-go=download]').click({ timeout: 15_000 }); await until('the download', () => loads > 0);
  await new Promise((ok) => { setTimeout(ok, 600); }); assert.equal(loads, 1, 'one press, one download');
  done('Download gives the file once');

  // The link of a stranger says a name, a size and a type. The viewer shows what the board says of the file.
  const picture = page.locator('[data-win=picture]'), seen = () => page.evaluate(() => (document.querySelector('[data-win=picture] .viewer-image')?.naturalWidth ?? 0) > 0);
  // The film and the sound of before come back with the page, and each of them asks the board too.
  const asked = () => tasted.filter((id) => id === 'f-harbour').length;
  await page.goto('about:blank'); tasted.length = 0;
  await page.goto(`${base}/#${new URLSearchParams({ open: 'picture', href: '/files/c/c-files/12/f-harbour', id: 'f-other', name: 'Statement.gif', size: '999000', type: 'gif', from: 'The office' })}`);
  await until('the picture', seen); const told = await picture.innerText();
  for (const need of [/Harbour-at-night/, /PNG · \d+ × \d+ · \d+/]) assert.match(told, need);
  assert.doesNotMatch(told, /Statement|GIF|999|976|office/); assert.equal(asked(), 1);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/files-link.png` });
  await picture.locator('.media-actions [data-go=close]').click(); await library(); tasted.length = 0; await item('f-harbour').locator('[data-go=view]').click(); await until('the picture', seen);
  assert.equal(await picture.innerText(), told); assert.equal(asked(), 0);
  // A file that is gone, or closed to this person, says so in the same window.
  await page.goto('about:blank'); await page.goto(`${base}/#${new URLSearchParams({ open: 'picture', href: '/files/c/c-files/12/f-nothing', name: 'Statement.gif' })}`);
  await picture.locator('.fault').waitFor(); assert.doesNotMatch(await picture.innerText(), /Statement/);
  done('a viewer that an address opened shows the name, the size and the type that the board gives, and a file of the library opens with no other question');

  // A type that no window shows
  await library(); const many = await page.locator('.window').count(), said = files.locator('[role=status]').filter({ hasText: 'This type does not open in a window. You can download it.' });
  await item('f-logs').locator('b').dblclick(); await said.waitFor(); assert.equal(await page.locator('.window').count(), many);
  await item('f-notes').locator('b').click(); await until('the sentence leaves with the next press', async () => !(await said.count()));
  done('a press on a ZIP says that this type does not open in a window');

  // A file of this device
  await library();
  const mine = png(60, 90), quiet = sent.length, media = files.locator('[name=media]');
  await media.setInputFiles({ name: 'my-secret-garden.png', mimeType: 'image/png', buffer: mine });
  await until('the picture', () => page.evaluate(() => document.querySelector('[data-win=picture] .viewer-image')?.naturalWidth === 60));
  assert.match(await page.locator('[data-win=picture]').innerText(), /only on this device/);
  assert.equal(await page.locator('[data-win=picture] [data-go=download]').count(), 0);
  await media.setInputFiles({ name: 'my-secret-song.wav', mimeType: 'audio/wav', buffer: wav(2) }); await until('the sound', async () => (await player('sound'))?.ready >= 1);
  const open = () => page.locator('.window').count(), count = await open();
  await media.setInputFiles({ name: 'my-secret-pack.zip', mimeType: 'application/zip', buffer: zip() });
  await files.locator('[role=status], [role=alert]').filter({ hasText: 'cannot' }).first().waitFor();
  assert.equal(await open(), count);
  // Long enough for the page to save the places of the windows.
  await new Promise((ok) => { setTimeout(ok, 3_000); });
  const out = sent.slice(quiet).filter((r) => !/^(blob|data):/.test(r.url));
  for (const r of out) { assert.ok(!/my-secret/.test(decodeURIComponent(r.url)) && !r.body?.includes('my-secret')); assert.ok(!r.body?.includes(mine.subarray(0, 64))); }
  done(`three files of this device: one refused in words, and none of the ${out.length} requests holds a name or a file`);

  // The library a page at a time, a yes, and a file that waits for the others
  at.each = 2; await library();
  assert.equal(await files.locator('tbody tr').count(), 2); await files.locator('[data-go=more]').click(); await until('two more', async () => (await files.locator('tbody tr').count()) === 4);
  at.each = 50; at.can = { approve: false, post: false }; await library();
  assert.equal(await item('f-wait').locator('a, button').count(), 0); assert.equal(await files.locator('[name=file]').count(), 0);
  at.can = {}; await library(); assert.equal(await item('f-wait').locator('a').count(), 1); assert.ok(rows.length > 4);
  done('a page at a time; a file that waits opens for those who approve; who may not post has no « Add a file »');

  // What the menus do with a file, and the two choices of Settings
  await library(); loads = 0;
  // The look with stripes has a mouse of one button: there, the same acts are in the bar.
  const oneButton = await page.evaluate(() => document.querySelector('#stage').classList.contains('stripes'));
  const menu = async (id, name) => {
    await item(id).locator('b').click(oneButton ? {} : { button: 'right' });
    if (oneButton) await page.locator('[data-menu]').filter({ hasText: 'File' }).first().click();
    await page.locator(`#menu [data-go="${name}"]`).click();
  };
  await menu('f-logs', 'download'); await until('the download', () => loads === 1);
  await menu('f-notes', 'open'); await page.locator('[data-win=text] pre').filter({ hasText: 'Wind from the west' }).waitFor();
  await page.keyboard.press('Escape'); await page.locator('[data-win=text]').waitFor({ state: 'detached' });
  await item('f-wait').locator('b').click(); assert.equal(await item('f-wait').locator('.badge').count(), 1);
  await page.locator('[data-menu]').filter({ hasText: 'Bulletin Boards' }).click();
  await page.locator('#menu [data-go=approve]').click(); await until('the yes', async () => (await item('f-wait').locator('.badge').count()) === 0);
  await page.evaluate(() => fetch('/api/desk/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{"single":true,"autoplay":true}' }));
  await library(); await item('f-beacon').locator('b').click(); await until('the sound', async () => (await player('sound'))?.ready >= 1);
  await until('it plays by itself, or says how', async () => !(await player('sound')).paused || /Press Play/.test(await page.locator('#say').textContent()));
  done('Open, Download and Approve from the menus; one click opens, and a sound starts by itself');

  // The page is loaded again while a file of a draft is on its way
  await page.goto('about:blank'); await page.goto(`${base}/#open=compose`);
  const letter = page.locator('[data-win=compose]'), known = new Set(uploads.keys()), press = () => letter.locator('[data-go=send]').first();
  await letter.locator('[name=body]').fill('With the charts of the coast.');
  at.part = 1_000_000; at.hold = (n) => (n > 2 ? new Promise(() => {}) : undefined);
  await letter.locator('[name=file]').setInputFiles({ name: 'charts.zip', mimeType: 'application/zip', buffer: heavy });
  const half = await until('two parts', () => [...uploads.values()].find((u) => !known.has(u.id) && u.parts.size === 2));
  await until('the draft with its file', () => at.draft?.files.includes(half.id)); const { id } = at.draft;
  // The third part of the page before may leave at this very moment: the count starts when that page is gone.
  await page.goto('about:blank'); at.hold = null; const then = sent.length;
  await page.goto(`${base}/#open=compose&id=${id}`);
  await letter.locator('[data-state=ready]').waitFor(); assert.ok(await press().count());
  assert.ok(bytes.get(half.id).equals(heavy));
  assert.deepEqual(sent.slice(then).map((r) => /parts\/(\d+)$/.exec(r.url)?.[1]).filter(Boolean), ['3', '4', '5', '6']);
  done('a page loaded again goes on with the file of the draft, from its third part');

  // The device lost its copy of a photo: the same photo, chosen again, goes on
  await page.goto('about:blank'); await page.goto(`${base}/#open=compose`);
  // The window of the message before comes back too. This one is in front.
  const front = page.locator('.window.active[data-win=compose]');
  await front.locator('[name=body]').fill('With the pier.'); known.clear(); for (const one of uploads.keys()) known.add(one);
  at.hold = () => new Promise(() => {});
  await front.locator('[name=file]').setInputFiles({ name: 'pier.jpg', mimeType: 'image/jpeg', buffer: photo });
  const cut = await until('the photo opens', () => [...uploads.values()].find((u) => !known.has(u.id)));
  await until('the draft with its photo', () => at.draft?.files.includes(cut.id)); const { id: second } = at.draft;
  await page.evaluate(async () => {
    const [{ name }] = (await indexedDB.databases()).filter((d) => d.name.startsWith('bbs-'));
    await new Promise((ok) => {
      const asked = indexedDB.open(name);
      asked.onsuccess = () => { const all = asked.result.transaction('copies', 'readwrite'); all.objectStore('copies').clear(); all.oncomplete = () => { asked.result.close(); ok(); }; };
    });
  });
  at.hold = null; await page.goto('about:blank'); await page.goto(`${base}/#open=compose&id=${second}`);
  const pick = front.locator('input[data-go=again]'); await pick.waitFor({ state: 'attached' });
  await pick.setInputFiles({ name: 'pier.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([flat, zip()]).subarray(0, 300) });
  await page.locator('#say').filter({ hasText: 'another file' }).waitFor({ state: 'attached' }); await front.locator('[data-state=lost] .wrong').filter({ hasText: 'This is another file.' }).waitFor();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/files-another.png` });
  await pick.setInputFiles({ name: 'pier.jpg', mimeType: 'image/jpeg', buffer: photo }); await front.locator('[data-state=ready]').waitFor();
  assert.ok(bytes.get(cut.id).equals(Buffer.from(withoutPlace(new Uint8Array(photo)).bytes)));
  assert.equal(await front.locator('[data-item^="file:"] .wrong').count(), 0); done('a photo chosen again is known as the same one, and another file is refused where its state stands');
}
