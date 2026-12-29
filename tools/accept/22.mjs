// follows: proof
// 22 · A profile is found by two parts of a name, in any order, without accents, and opens from everywhere.
// Red when: the Directory keeps the accents in the words under which a name is found (`folded` in `wordsOf`, workers/bbs/src/people/names.ts).
import { letter, mailOf, png, room, talk, until, word } from './kit.mjs';
import { historyOf, itemsIn, openMail, openRoom } from './play.mjs';
export const line = 22, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.2;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), about = `Keeps the light. ${word('about')}`, me = await a.me(), item = `person:${me.id}`;
  await a.press('profile'); await a.window('profile'); await a.type('location', 'The old wharf', { win: 'profile' }); await a.type('about', about, { win: 'profile' });
  await a.file([t.keep('face.png', await png())], { win: 'profile' }); await a.see('img.portrait', { win: 'profile' }); await a.ok('profile');
  await until('the profile', async () => (await b.ask('GET /api/people/:id', { id: me.id })).about === about);
  const parts = a.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(' ');
  for (const q of [parts.join(' '), [...parts].reverse().join(' '), [...parts].reverse().map((p) => p.slice(0, 3)).join(' ')]) {
    await b.tidy(); await b.open('desk:directory', { shows: 'directory' }); await b.type('q', q, { win: 'directory' });
    // Before the answer, the list shows everybody. Somebody who was found stands alone in it.
    await until(`A alone for « ${q} »`, async () => String(await itemsIn(b, 'person', { win: 'directory' })) === item); t.must(true, `« ${q} » finds A, and nobody else`);
  }
  await b.open(item, { win: 'directory', shows: 'person' }); await b.see('', { win: 'person', text: about });
  t.must(await until('the picture', () => b.page.eval(() => document.querySelector('#w-person img.portrait')?.naturalWidth === 16)),
    'the profile shows the text and the picture'); await t.picture(b, 'profile');
  const subject = word('Hello '), r = await room(a, word('Pier ')); await letter(a, [b], subject); const line = word('Good evening '); await talk(a, r.id, line);
  const opens = async (win, from) => { await b.open(item, { win }); await b.see('', { win: 'person', text: about });
    t.must(true, `the name opens the same profile from ${from}`); await b.press('close', { win: 'person' }); };
  await b.tidy(); await openMail(b, await mailOf(b, subject)); await opens('read', 'a message'); await historyOf(b); await opens('history', 'History');
  await b.tidy(); await openRoom(b, r); await b.see('', { win: `room-${r.id}`, text: line }); await opens(`room-${r.id}`, 'a chat');
  await t.picture(b, 'chat');
  return `« ${parts.join(' ')} » in either order finds ${a.name}, and four doors lead to one profile`;
}
