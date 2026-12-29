// follows: proof
// 9 · A new post is unread for each person apart, and the flag clears by itself on the original and on the shortcut.
// Red when: an open post stays unread (`markRead(id, n)` in workers/bbs/app/conf/post.ts).
import { conference, post, until, word } from './kit.mjs';
import { openPost, postItem } from './play.mjs';
export const line = 9, place = 'live', needs = ['a', 'b', 'c'], letters = {}, after = [1, 2, 3], makes = { c: 1 }, minutes = 0.2;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), conf = await conference(c, word('Flags '));
  const cut = await a.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: conf.id, name: conf.name, icon: conf.icon }), id = `shortcut:${cut.id}`;
  // Another step can leave the Desktop window over the whole screen: the shortcuts stand behind it.
  for (const s of [a, b]) { await s.reload(); await s.tidy(); await s.press('restore-positions'); await s.open('desk:board', { shows: 'board' }); }
  const loads = [a, b].map((s) => { const seen = { n: 0 }; s.page.raw.on('load', () => { seen.n += 1; }); return seen; });
  const row = await post(c, conf, word('Beacon '));
  for (const s of [a, b]) await s.unread(`conf:${conf.id}`, true, { win: 'board' });
  await a.unread(id, true, { win: 'ground' }); t.must(true, 'the new post is unread for A, on the original and the shortcut, and for B');
  await a.open(id, { win: 'ground', shows: `conf-${conf.id}` }); await a.unread(postItem(conf, row), true, { win: `conf-${conf.id}` });
  await openPost(a, conf, row);
  await Promise.all([a.unread(postItem(conf, row), false, { win: `conf-${conf.id}` }), a.unread(`conf:${conf.id}`, false, { win: 'board' }),
    a.unread(id, false, { win: 'ground' })]);
  t.same(loads.map((l) => l.n), [0, 0], 'the three flags of A cleared with no reload');
  await b.unread(`conf:${conf.id}`, true, { win: 'board' }); await b.open(`conf:${conf.id}`, { win: 'board', shows: `conf-${conf.id}` });
  await b.unread(postItem(conf, row), true, { win: `conf-${conf.id}` });
  const mark = await until('the marks of B', async () => ((await b.ask('GET /api/desk')).marks.find((m) => m.conference === conf.id) ?? { upto: 0, read: [], unread: [] }));
  t.must((mark.upto < row.n && !mark.read.includes(row.n)) || mark.unread.includes(row.n), 'the flag of B is still there, on the screen and at the board');
  return `post ${row.n} read by A everywhere at once, and still unread for B`;
}
