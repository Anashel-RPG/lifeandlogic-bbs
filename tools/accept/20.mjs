// follows: proof
// 20 · Unsend takes back what was not filed, and says what became of each copy.
// Red when: an unsent letter leaves the folder where somebody filed it (`every((place) => …)` in workers/bbs/src/mail/person.ts), or the result of one person stands
// beside the name of another one (`result` in `unsend`, workers/bbs/src/mail/person.ts).
import { item, letter, mailOf, mailsOf, until, word } from './kit.mjs';
import { openMail } from './play.mjs';
export const line = 20, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.3;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), kept = word('Filed '), gone = word('Loose '), name = word('Drawer '); await letter(a, [a, b], kept); await letter(a, [b], gone);
  await b.open('desk:mail', { shows: 'mail' }); await b.press('new-folder'); await b.type('name', name); await b.key('Enter');
  const folder = await until('the folder', async () => (await b.ask('GET /api/mail/folders')).rows.find((f) => f.name === name)), mail = await mailOf(b, kept),
    loose = await mailOf(b, gone);
  await b.pick(`letter:${mail.id}`, { win: 'mail' }); await b.press('move'); await b.window('move'); await b.choose('folder', folder.id, { win: 'move' }); await b.key('Enter');
  await b.gone(item(`letter:${mail.id}`), { win: 'mail' }); t.must(true, 'B filed the message in a folder');
  // The first table of History has one line for each person: the name, then what became of the copy.
  const unsend = async (subject) => { await a.tidy(); await openMail(a, await mailOf(a, subject, 'out')); await a.press('unsend'); await a.see('.banner', { win: 'history', text: 'unsent' });
    return (await a.all('.banner + table tr:has(td)', { win: 'history' })).map((r) => r.text).sort(); };
  t.same(await unsend(kept), [`${a.name} Taken back`, `${b.name} Kept, because it is in a folder`].sort(),
    'A reads beside each name what became of the copy: the one of A is taken back, and B keeps the filed one');
  await until('the end of the copy of A', async () => !(await mailOf(a, kept))); t.must(true, 'the unfiled copy of A is gone');
  await b.open(`folder:${folder.id}`, { win: 'mail', shows: `folder-${folder.id}` }); await b.open(`letter:${mail.id}`, { win: `folder-${folder.id}`, shows: 'read' });
  await b.see('', { win: 'read', text: kept }); t.must(true, 'the filed copy of B stays readable');
  await b.see(item(`letter:${loose.id}`), { win: 'mail' }); t.same(await unsend(gone), [`${b.name} Taken back`], 'the copy of B that nobody filed is taken back');
  await b.gone(item(`letter:${loose.id}`), { win: 'mail' });
  t.same([(await mailsOf(b, gone)).length, (await mailsOf(b, gone, undefined, 'trash')).length, (await b.door('GET /api/mail/:id', { id: loose.id })).status], [0, 0, 404],
    'the unread, unfiled one disappeared: MailBox, trash and address');
  return `« ${kept} » stays with B who filed it, and « ${gone} » left no trace`;
}
