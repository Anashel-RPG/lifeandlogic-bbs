// follows: proof
// 24 · A file goes to the library while a message is being written, and B sees it and takes it. While it goes, A writes, talks and searches. A file that is stopped leaves nothing.
// Red when: a file that a person stops stays on the board (the call in `stop`, workers/bbs/app/files/uploads.ts).
import { INVENTED, download, item, letter, mailOf, png, print, room, until, word, zip } from './kit.mjs';
import { compose, find, itsTurn, kept, openRoom, saidIn, say } from './play.mjs';
export const line = 24, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 1.2;
/** Holds the second part of a file on the device, so that the file is still on its way when the steps are done. `go()` lets it leave, on a network that is no longer slow. */
async function held(seat) {
  const { raw } = seat.page, at = '**/api/files/*/parts/2'; let go; const free = new Promise((ok) => { go = ok; });
  await raw.route(at, async (r) => { await free; await r.continue().catch(() => {}); }); return async () => { seat.browser.network.slow(0); go(); await raw.unroute(at); };
}
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), text = `The tide turns at six. ${word('tide')}`,
    all = [[`${word('chart')}.png`, await png(), 'picture'], [`${word('notes')}.txt`, Buffer.from(text), 'text'], [`${word('pack')}.zip`, zip(8 * 1024 * 1024), null]],
    about = word('For the club '), talks = await room(a, word('Quay ')), lantern = word('Lantern '); await letter(b, [a], lantern);
  const body = word('While it goes '); await compose(a, { subject: word('Busy '), body });
  const library = (await a.ask('GET /api/desk/board')).conferences.find((c) => c.kind === 'library'); t.must(library, 'the board has a File Library');
  a.browser.network.slow(150);
  try {
    for (const [name, bytes] of all) {
      if (!(await a.open_()).includes('files')) await a.open('desk:files', { win: 'desktop', shows: 'files' }); await a.press('attach', { win: 'files' });
      const go = name.endsWith('.zip') ? await held(a) : null; await a.file([t.keep(name, bytes)], { win: 'files' }); await a.type('about', `${about} ${name}`, { win: 'files' }); await a.key('Enter');
      if (go) { await a.see(INVENTED.progress); await a.type('body', `${body} still typing`, { win: 'compose' }); await a.pick('desk:mail', { win: 'desktop' });
        await t.picture(a, 'sending'); t.must(true, 'while the file goes, the draft and the Desktop answer');
        const line = word('good evening '), found = item(`letter:${(await mailOf(a, lantern)).id}`); await openRoom(a, talks); await say(a, talks, line);
        await until('the line of A', async () => (await saidIn(b, talks)).some((l) => l.text === line)); t.must(true, 'A says a line in a room, and the board has it');
        await find(a, lantern); await a.see(found, { win: 'results', ms: a.long }); t.must(true, 'A searches, and the window shows what was sought');
        t.same((await a.all(`.adding ${INVENTED.progress}`, { win: 'files', every: true })).length, 1, 'and the file is still on its way'); await go(); }
      // The card of a file leaves the window once the file is in the list.
      await a.gone('.adding', { win: 'files', ms: 2 * a.long }); await itsTurn(a, name); await a.see('[data-item^="file:"]', { win: 'files', text: name, ms: a.long });
    }
    await stopped(t, a, library);
  } finally { a.browser.network.slow(0); }
  await kept(a, 'still typing'); await b.open('desk:files', { win: 'desktop', shows: 'files' });
  for (const [name, bytes, win] of all) {
    const row = await until(name, async () => (await b.ask('GET /api/conferences/:id/library', { id: library.id }, {})).rows.find((r) => r.file.name === name));
    t.same(row.about, `${about} ${name}`, `${name} has its description`); await b.see(item(`file:${row.file.id}`), { win: 'files', text: name });
    if (win) { await b.open(`file:${row.file.id}`, { win: 'files', shows: win });
      if (win === 'text') await b.see('', { win, text });
        else await until('the picture', () => b.page.eval(() => document.querySelector('[data-win="picture"] .viewer-image')?.naturalWidth === 16));
      await t.picture(b, win); t.must(true, `B sees ${name} in a window`); await b.press('close', { win }); }
    t.same(print((await download(b, row.file.path)).bytes), print(bytes), `B downloads the same bytes of ${name}`);
    await a.ask('POST /api/conferences/:id/remove', { id: library.id }, { n: row.n, why: 'end of the test' });
  }
  return `three files with their description, seen and taken by B while A was writing, and a fourth one stopped on its way`;
}
/** A person stops a file that is halfway: the library, the board and the space of this person keep nothing of it. */
async function stopped(t, a, library) {
  const { used } = await a.ask('GET /api/files'), name = `${word('half')}.zip`, go = await held(a); await a.press('attach', { win: 'files' });
  await a.file([t.keep(name, zip(8 * 1024 * 1024))], { win: 'files' }); const id = (await a.see('.adding .transfer', { win: 'files', text: name })).item.slice(5);
  await until('the first part', async () => (await a.ask('GET /api/files/:id', { id })).have.length === 1); await a.press('stop', { win: 'files' }); await a.gone('.adding', { win: 'files' });
  await until('the end of the stopped file', async () => (await a.door('GET /api/files/:id', { id })).status === 404); await go(); await a.never('[data-item^="file:"]', { win: 'files', text: name });
  t.same([(await a.ask('GET /api/files')).used, (await a.ask('GET /api/conferences/:id/library', { id: library.id }, {})).rows.some((r) => r.file.name === name)], [used, false],
    'A stops a file halfway: it is not in the library, the board does not know it any more, and it takes no space');
}
