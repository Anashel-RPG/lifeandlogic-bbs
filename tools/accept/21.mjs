// follows: proof
// 21 · What A deletes can be put back for thirty days, and the copies of B do not change.
// Red when: a folder with contents leaves at the first question (`if (sure)` in workers/bbs/src/mail/box.ts), or what is deleted is gone at once (`TRASH_DAYS`, the same file).
import { conference, draft, asPerson, item, letter, mailOf, post, print, rowOf, send, until, word } from './kit.mjs';
import { openConference, postItem } from './play.mjs';
export const line = 21, place = 'both', needs = ['a', 'b'], letters = {}, makes = { a: 1 }, after = [2, 3], minutes = { live: 0.3, practice: 0.7 };
export async function run(t) { return t.where === 'live' ? live(t) : month(t); }
async function live(t) {
  const [a, b] = await t.people('a', 'b'), one = word('Single '), inside = [word('In one '), word('In two ')], name = word('Box '), conf = await conference(a, word('Removed '));
  for (const s of [one, ...inside]) await letter(a, [a, b], s); const own = await post(a, conf, word('Mine '));
  const copies = async () =>
    print(JSON.stringify(await Promise.all([one, ...inside].map(async (s) => { const { id, subject, folder, at } = await mailOf(b, s);
      return { id, subject, folder, at, body: (await b.ask('GET /api/mail/:id', { id })).body }; })))),
    before = await copies();
  const folder = await a.ask('POST /api/mail/folders', {}, { name, parent: null }), mails = [await mailOf(a, inside[0]), await mailOf(a, inside[1])],
    single = await mailOf(a, one), win = `conf-${conf.id}`;
  await a.ask('POST /api/mail/move', {}, { ids: mails.map((m) => m.id), folder: folder.id });
  await a.reload(); await a.tidy(); await a.open('desk:mail', { shows: 'mail' }); await a.pick(`letter:${single.id}`, { win: 'mail' }); await a.press('delete');
  await a.gone(item(`letter:${single.id}`), { win: 'mail' });
  await a.pick(`folder:${folder.id}`, { win: 'mail' }); await a.press('delete'); const first = await a.see('[role=alertdialog]', { text: '2 items' }),
    boxes = async () => (await a.ask('GET /api/mail/folders')).rows.find((f) => f.id === folder.id);
  await a.press('delete', { win: 'question' }); const second = await a.see('[role=alertdialog]', { text: 'Are you sure' });
  t.must((await boxes())?.parent === null, `the folder asks twice before it goes: « ${first.text.slice(0, 60)} », then « ${second.text.slice(0, 60)} »`);
  await a.press('delete', { win: 'question' }); await a.gone(item(`folder:${folder.id}`), { win: 'mail' });
  // A post leaves by « Remove », and its author gives no reason: the board asks whether it is meant.
  await openConference(a, conf); await a.pick(postItem(conf, own), { win }); await a.press('remove'); await a.press('remove', { win: 'question' });
  await until('the end of the post', async () => (await rowOf(b, conf.id, own.subject))?.state !== 'live'); t.must(true, 'the message, the folder and the post are gone');
  t.same(await copies(), before, 'the copies of B did not change');
  const loose = (await a.ask('GET /api/mail', {}, { folder: 'trash' })).rows.find((r) => r.id === single.id), box = await boxes(), now = (at) => Math.abs(at - Date.now()) < 10 * 60_000;
  t.must(loose && now(loose.gone) && box?.parent === 'trash' && box.count === 2 && now(box.gone), 'the trash holds the letter, and the folder with its two letters, from this moment');
  await a.open('folder:trash', { win: 'mail', shows: 'folder-trash' }); await a.pick(`letter:${single.id}`, { win: 'folder-trash' }); await t.picture(a, 'trash');
  await a.press('restore');
  await until('the message back', () => mailOf(a, one));
  await a.pick(`folder:${folder.id}`, { win: 'folder-trash' }); await a.press('restore');
  await until('the folder back', async () => (await boxes()).parent === null && (await a.ask('GET /api/mail', {}, { folder: folder.id })).rows.length === 2);
  await a.pick(postItem(conf, own), { win }); await a.press('restore');
  await until('the post back', async () => (await rowOf(b, conf.id, own.subject))?.state === 'live'); t.must(true, 'the three are back, the folder with its two messages');
  t.same(await copies(), before, 'the copies of B still did not change'); return 'a message, a folder of two and a post were deleted, then put back whole';
}
/** Of each kind, one thing that comes back in time and one that nobody asks for: a letter, a folder with a letter in it, and a post. */
async function month(t) {
  const place = await t.own(), a = await t.seat('a', 'computer', { place }), me = asPerson(await a.me()), conf = await conference(a, word('Removed ')), DAY = 86_400_000, all = [];
  for (const start of ['Early ', 'Late ']) {
    const subject = word(start), inside = word(`${start}inside `), folder = await a.ask('POST /api/mail/folders', {}, { name: word(`${start}box `), parent: null });
    for (const s of [subject, inside]) await send(a, draft([me], s, 'A letter to myself.'));
    const loose = await until(subject, () => mailOf(a, subject)), held = await until(inside, () => mailOf(a, inside));
    await a.ask('POST /api/mail/move', {}, { ids: [held.id], folder: folder.id });
    all.push({ subject, inside, letter: loose.id, folder: folder.id, post: await post(a, conf, word(`${start}post `)) });
  }
  const [early, late] = all, folderOf = async (id) => (await a.ask('GET /api/mail/folders')).rows.find((f) => f.id === id);
  for (const x of all) { await a.ask('POST /api/mail/delete', {}, { ids: [x.letter] }); await a.ask('DELETE /api/mail/folders/:id', { id: x.folder }, { sure: true });
    await a.ask('POST /api/conferences/:id/remove', { id: conf.id }, { n: x.post.n }); }
  await place.practice.clock.move(29 * DAY);
  await a.ask('POST /api/mail/restore', {}, { ids: [early.letter, early.folder] }); await a.ask('POST /api/conferences/:id/restore', { id: conf.id }, { n: early.post.n });
  t.must(await mailOf(a, early.subject), 'after 29 days, a letter is put back');
  t.must((await folderOf(early.folder))?.parent === null && await mailOf(a, early.inside, 'in', early.folder), 'and a folder, with the letter that it held');
  t.must((await rowOf(a, conf.id, early.post.subject))?.state === 'live', 'and a post');
  await place.practice.clock.move(2 * DAY);
  await until('the end of what nobody put back', async () => !(await a.ask('GET /api/mail', {}, { folder: 'trash' })).rows.some((r) => r.id === late.letter)
    && !await folderOf(late.folder) && !await rowOf(a, conf.id, late.post.subject));
  t.must(true, 'after 31 days, the other letter, the other folder and the other post have left the trash');
  return 'a letter, a folder and a post put back after 29 days, and three others gone after 31';
}
