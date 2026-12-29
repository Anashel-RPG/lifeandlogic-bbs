// follows: proof
// 27 · A right that falls while B is writing: the commands change, the post is refused, the text stays. A reader still searches, downloads, and reads what the conference is for.
// Red when: a reader can post (`this.may(this.me, who, 'post'` in workers/bbs/src/conf/posts.ts), or the page does not hear of its new right (`case 'rights'` in workers/bbs/app/kit/lines.ts).
import { conference, download, item, png, post, print, role, until, upload, wait, word } from './kit.mjs';
import { address, compose, find, kept, openConference, openPost, postItem } from './play.mjs';
export const line = 27, place = 'live', needs = ['a', 'b'], letters = {}, makes = { a: 1 }, after = [2, 3], minutes = 0.3;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(a, word('Rights '), { everyone: 'reader', visitors: 'reader' }), bytes = await png();
  await role(a, conf, b, 'contributor');
  const row = await post(a, conf, word('Chart '), 'With a file.', { files: [(await upload(a, `${word('c')}.png`, bytes)).id] }), subject = word('Too late '),
    body = `My long answer. ${word('kept')}`;
  let loads = 0; b.page.raw.on('load', () => { loads += 1; });
  await openConference(b, conf); await openPost(b, conf, row, 'With a file.'); await b.see('[data-go="reply"]:not([disabled]):not([aria-disabled="true"])', { win: 'post' });
  await compose(b, { subject, body }); await address(b, 'to', conf.name); await kept(b, body);
  await a.tidy(); await openConference(a, conf); await a.press('access'); await a.window('access'); const him = await b.me();
  await a.pick(`person:${him.id}`, { win: 'access' }); await a.choose('role', 'reader', { win: 'access' }); await t.picture(a, 'access');
  await a.ok('access');
  await until('the change of the commands', async () => !(await b.offers('reply', { win: 'post' })), 5000 * t.place.pace); t.same(loads, 0, 'the commands of B changed with no reload');
  await t.picture(b, 'reader');
  await b.press('send', { win: 'compose' }).catch((error) => { if (!/closed/.test(error.message)) throw error; }); await wait(1500);
  const [mine] = (await b.ask('GET /api/drafts')).rows.filter((d) => d.subject === subject); t.must(mine && mine.body.includes(body), 'the text of B is still a draft');
  const tried = await b.door('POST /api/drafts/:id/send', { id: mine.id }, { rev: mine.rev });
  t.must(tried.status >= 400 || (await b.ask('GET /api/drafts/:id', { id: mine.id })).returned, `the board refuses the post: ${tried.status} ${tried.json?.why ?? ''}`);
  t.same((await a.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows.filter((r) => r.subject === subject), [], 'nothing was posted');
  const [file] = (await b.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: row.n })).attached;
  t.same(print((await download(b, file.path)).bytes), print(bytes), 'a reader with an account downloads');
  const sought = row.subject.split(' ').at(-1); await until('the words of the post', async () => (await b.ask('GET /api/search', {}, { q: sought, where: 'all' })).hits.length > 0, 4 * b.long);
  await find(b, sought); await b.see(item(postItem(conf, row)), { win: 'results', ms: b.long }); t.must(true, 'a reader searches, and finds the post');
  // The controller writes again what the conference is for, and the reader reads it.
  const about = word('Charts of the bay '); await a.press('about', { win: `conf-${conf.id}` }); await a.window('about'); await a.press('change', { win: 'about' });
  await a.type('about', about, { win: 'about' }); await a.press('save', { win: 'about' }); await a.see('.panelhead', { win: 'about', text: about });
  await b.press('about', { win: `conf-${conf.id}` }); await b.see('', { win: 'about', text: about }); t.must(true, 'A changes the description, and B reads the new one in About');
  const v = await t.visitor(); await v.goto('/');
  t.must((await download(v, file.path)).status >= 400, 'the right of the conference alone is not enough: a visitor is refused, though visitors may read it');
  await role(a, conf, b, 'browser'); await until('the refusal', async () => (await download(b, file.path)).status >= 400, 5000 * t.place.pace);
  t.must(true, 'the account alone is not enough: B, who may only list, is refused');
  return `B became a reader while writing « ${subject} », and the text is still a draft`;
}
