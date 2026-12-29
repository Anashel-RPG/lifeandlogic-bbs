// follows: proof
// 18 · An attachment refuses everybody who has no right to it: its link, its preview, its search result.
// Red when: the direct link of a post opens to every member (`if (isRefusal(role)) return role` in workers/bbs/src/files/conference.ts).
import { conference, letter, png, post, print, download, role, upload, until, word } from './kit.mjs';
export const line = 18, place = 'live', needs = ['a', 'b', 'c'], letters = {}, after = [1, 2, 3], makes = { a: 1 }, minutes = 0.3;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), tag = word('secret'), conf = await conference(a, word('Two only '), { hidden: true }); await role(a, conf, b, 'reader');
  const one = await png(), two = await png(), up = [await upload(a, `${tag}-mail.png`, one), await upload(a, `${tag}-post.png`, two)], subject = `${tag} mail`;
  await letter(a, [b], subject, tag, { files: [up[0].id] }); const row = await post(a, conf, `${tag} post`, tag, { files: [up[1].id] });
  const mail = (await b.ask('GET /api/mail')).rows.find((r) => r.subject === subject), [inMail] = (await b.ask('GET /api/mail/:id', { id: mail.id })).attached,
    [inPost] = (await b.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: row.n })).attached;
  const all = [[inMail, one], [inPost, two]];
  for (const [f, bytes] of all) t.same(print((await download(b, f.path)).bytes), print(bytes), `B, who has the right, downloads ${f.name}`);
  const v = await t.visitor(); await v.goto('/'); let tried = 0;
  for (const who of [v, c]) for (const [f, bytes] of all) for (const path of [f.path, `${f.path}?show=1`]) {
    const got = await download(who, path); tried += 1;
    t.must(got.status >= 400 && !got.bytes.includes(bytes.subarray(40, 80)) && !got.text.includes(f.name),
      `${who.called} is refused at ${path.includes('?') ? 'the preview' : 'the link'} of the ${f === inMail ? 'letter' : 'post'}: ${got.status}`);
    await who.goto(path).catch(() => {});
    t.must(!(await who.page.eval(() => [...document.images].some((i) => i.naturalWidth === 16))), 'and the page of a browser shows no picture');
  }
  await until('the search of B', async () => (await b.ask('GET /api/search', {}, { q: tag, where: 'all' })).hits.length >= 2);
  t.same((await c.ask('GET /api/search', {}, { q: tag, where: 'all' })).hits, [], 'C finds nothing in a search');
  const seen = await v.door('GET /api/search', {}, { q: tag, where: 'all' });
  t.must((seen.status >= 400 || seen.json?.hits?.length === 0) && all.every(([f]) => !seen.text.includes(f.name) && !seen.text.includes(f.id)),
    'the search of a visitor finds nothing of the two files');
  return `${tried} tries on two files, all refused, and no search result`;
}
