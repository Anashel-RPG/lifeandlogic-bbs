// follows: proof
// 25 · A post that waits for approval: its author knows it, and a reader sees its title and nothing else.
// Red when: a post that waits opens for a reader (`case 'pending'` in workers/bbs/src/conf/rules.ts), or its file does (`#seesPending` in workers/bbs/src/files/conference.ts).
import { conference, download, item, png, post, role, until, word } from './kit.mjs';
import { address, compose, itsTurn, openConference, postItem, sendIt } from './play.mjs';
export const line = 25, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { a: 1 }, after = [1, 2, 3], minutes = 0.5;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), conf = await conference(a, word('Watched '), { supervised: true, everyone: 'reader' }); await role(a, conf, b, 'contributor');
  const subject = word('Wreck '), body = word('sealed text '), name = `${word('plan')}.png`;
  await compose(b, { subject, body }); await address(b, 'to', conf.name); await b.file([t.keep(name, await png())], { win: 'compose' }); await sendIt(b);
  await itsTurn(b, subject);
  const row = await until('the post', async () => (await b.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows.find((r) => r.subject === subject)),
    id = postItem(conf, row);
  t.same(row.state, 'pending', 'the post waits');
  await openConference(b, conf); const seen = await b.see(item(id), { win: `conf-${conf.id}` }); t.must(seen.state.includes('pending'), 'B sees it as waiting');
  await b.open(id, { win: `conf-${conf.id}`, shows: 'post' }); await b.see('', { win: 'post', text: 'waiting for approval' }); t.must(true, 'B reads « waiting for approval »');
  await t.picture(b, 'waiting');
  const [file] = (await b.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: row.n })).attached;
  await c.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: conf.id, name: conf.name, icon: 'board' }); await c.reload(); await c.tidy();
  const cut = (await c.ask('GET /api/desk')).shortcuts.find((s) => s.target === conf.id);
  for (const way of ['the list', 'a shortcut']) {
    await c.tidy(); if (way === 'the list') await openConference(c, conf); else await c.open(`shortcut:${cut.id}`, { win: 'ground', shows: `conf-${conf.id}` });
    const title = await c.see(item(id), { win: `conf-${conf.id}`, text: subject }); t.must(title.state.includes('pending'), 'C sees the title, as waiting');
    await c.open(id, { win: `conf-${conf.id}` }); await c.never('', { win: 'post', text: body }); t.must(true, `C cannot open it from ${way}`);
    await t.picture(c, way.replace(/^\w+ /, ''));
  }
  t.must((await c.refused('GET /api/conferences/:id/posts/:n', { id: conf.id, n: row.n })).text.includes(body) === false, 'the door of the post refuses C');
  const got = await download(c, file.path); t.must(got.status >= 400 && !got.text.includes(name), 'the link of the file refuses C');
  await c.goto(`/c/${conf.id}/${row.n}`); await c.never('', { text: body });
  t.must(!(await c.page.eval(() => document.documentElement.outerHTML)).includes(body), 'the direct link of the post shows no text');
  // The search learns a post a moment after it is sent. Once C finds a later one of the same conference, the board has had the time to give away the one that waits.
  const hits = async (q) => (await c.ask('GET /api/search', {}, { q, where: 'all' })).hits, w = word('lighthouse'), later = await post(a, conf, word('Later '), `A ${w}.`);
  await until('the later post in the search of C', async () => (await hits(w)).some((h) => h.target.n === later.n), 4 * c.long); t.must(true, 'the search gives C a later post of the same conference');
  for (const q of [body.split(' ')[2], subject.split(' ')[1], name])
    t.same((await hits(q)).filter((h) => h.piece?.includes(body) || h.target.kind === 'file'), [], 'and it opens nothing of the one that waits');
  return `post ${row.n} waits: B knows it, and C sees a title that opens nowhere`;
}
