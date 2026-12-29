// follows: proof
// 11 · A read post marked unread stays so after a new sign-in, and keeps the first reading in its History.
// Red when: a second reading takes the place of the first (`INSERT OR IGNORE INTO first_reads` in workers/bbs/src/desk/person.ts),
// or « Mark all read » of one member also marks for another one (`POST /api/desk/marks` in workers/bbs/src/desk/doors.ts).
import { conference, post, until, word } from './kit.mjs';
import { historyOf, openConference, openPost, postItem, signOut } from './play.mjs';
export const line = 11, place = 'live', needs = ['a', 'b'], letters = { a: 1 }, after = [2, 3, 4], makes = { b: 1 }, minutes = 0.7;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(b, word('Again ')), rows = [];
  for (const n of ['One ', 'Two ', 'Three ']) rows.push(await post(b, conf, word(n)));
  await openConference(a, conf); await openPost(a, conf, rows[0]); await openPost(a, conf, rows[1]);
  const read = async () => (await a.ask('GET /api/conferences/:id/posts/:n/history', { id: conf.id, n: rows[0].n })).rows.find((r) => r.act === 'read');
  const before = await until('the first reading in History', read); t.must(before.at > 0, 'the first reading has its time');
  await a.pick(postItem(conf, rows[0]), { win: `conf-${conf.id}` }); await a.press('flag'); await a.unread(postItem(conf, rows[0]), true, { win: `conf-${conf.id}` });
  await a.press('desktop'); await signOut(a); t.same((await a.door('GET /api/mail')).status, 401, 'A is signed out');
  await a.signIn(); await a.tidy(); await openConference(a, conf);
  await a.unread(postItem(conf, rows[0]), true, { win: `conf-${conf.id}` }); await a.unread(postItem(conf, rows[1]), false, { win: `conf-${conf.id}` });
  t.must(true, 'the flag is back after the new sign-in, on that post alone');
  await a.pick(postItem(conf, rows[1]), { win: `conf-${conf.id}` }); await a.press('next'); await a.window('post');
  const found = await a.text('post'); t.must([rows[0], rows[2]].some((r) => found.includes(r.subject)), 'Next Unread opens an unread post');
  if (!found.includes(rows[0].subject)) { await a.press('next'); await a.see('', { win: 'post', text: rows[0].subject }); } t.must(true, 'Next Unread finds the marked post');
  // The page sends its marks a moment later. A History that is read before the second reading arrived would prove nothing.
  await until('the second reading at the board', async () => { const m = (await a.ask('GET /api/desk')).marks.find((x) => x.conference === conf.id);
    return m && !m.unread.includes(rows[0].n) && (m.upto >= rows[0].n || m.read.includes(rows[0].n)); });
  const text = await historyOf(a, a.name); t.must(/read/i.test(text) && text.includes(a.name), 'History shows the reading by A');
  t.same((await read()).at, before.at, 'it is the first reading, with its own time');
  const marks = async (s) => (await s.ask('GET /api/desk')).marks.find((m) => m.conference === conf.id), four = await post(b, conf, word('Four '));
  await b.ask('POST /api/desk/marks', {}, { conference: conf.id, all: rows[1].n, unread: [rows[0].n] }); const other = await marks(b); // B keeps the first, the third and the fourth unread
  await a.tidy(); await openConference(a, conf); await a.press('read-all');
  await a.gone('[data-state~="unread"]', { win: `conf-${conf.id}` }); t.must(true, 'Mark all read clears every flag of A');
  // The page sends its marks a moment later. The marks of B are compared once the board has the one of A.
  await until('the mark of A at the board', async () => { const m = await marks(a); return m.upto >= four.n && !m.unread.length; }); t.must(true, 'the board has every post as read by A');
  t.same(await marks(b), other, 'then the marks of B are the ones of before, with three posts unread');
  return `post ${rows[0].n} came back unread after the sign-in, and its first reading kept its time`;
}
