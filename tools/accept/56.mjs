// follows: proof, record
// 56 · Restoring a nightly copy must preserve one conference, one mailbox and access to two files, one on a post and one on a letter, even nine days later.
// The copy has the row of a file: its name, its size and its place. Its bytes are in no copy, as docs/operator.md says: they stay in the bucket `FILES`, and the row finds them there again.
// Red when: a conference that comes back does not hold its files again (`conf:hold` in src/conf/posts.ts): the file opens that day, and is gone a week later.
// Red too when `letGo` (src/files/holds.ts) takes the bytes away while somebody still holds them.
import { conference, letter, mailOf, png, post, print, download, until, upload, wait, word } from './kit.mjs';
export const line = 56, place = 'practice', needs = [], letters = {}, after = [], minutes = 3;
const HOUR = 3_600_000;
export async function run(t) {
  const place = await t.own(), p = place.practice, a = await t.seat('a', 'computer', { place }), b = await t.seat('b', 'computer', { place }), him = (await b.me()).id;
  const conf = await conference(a, word('Night ')), subject = word('Night letter '), [chart, plan] = [await png(), await png()],
    [mine, hers] = [await upload(b, `${word('chart')}.png`, chart), await upload(a, `${word('plan')}.png`, plan)];
  for (const n of [1, 2]) await post(b, conf, word(`Post ${n} `)); const held = await post(b, conf, word('Post 3 '), 'With a chart.', { files: [mine.id] });
  await letter(a, [b], subject, 'Copied tonight.', { files: [hers.id] }); const mail = await mailOf(b, subject);
  const inPost = (await a.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: held.n })).attached[0].path, inMail = (await b.ask('GET /api/mail/:id', { id: mail.id })).attached[0].path;
  const rows = async () => (await a.ask('GET /api/conferences/:id/posts', { id: conf.id }, {})).rows;
  /** What a person reads of the three: every post with its text, the list and the letter, and the bytes of the two files. */
  const state = async () => {
    const posts = await Promise.all((await rows()).map((r) => a.ask('GET /api/conferences/:id/posts/:n', { id: conf.id, n: r.n })));
    return { posts: posts.map((x) => [x.n, x.from, x.subject, x.body, x.at, x.state, x.attached]),
      mail: [(await b.ask('GET /api/mail', {}, {})).rows, await b.ask('GET /api/mail/:id', { id: mail.id })],
      files: [await download(a, inPost), await download(b, inMail)].map((d) => [d.status, d.status === 200 && print(d.bytes)]) };
  };
  const before = await state(); t.same(before.files, [[200, print(chart)], [200, print(plan)]], 'the file of the post and the one of the letter are whole before the night');
  await p.clock.move(26 * HOUR);
  const known = await p.hand.objects(), copies = [];
  for (const [cls, end] of [['Conference', conf.id], ['Person', him]]) {
    const own = known.map((o) => ({ cls: o.class ?? o.className, name: o.name })).find((o) => o.cls === cls && o.name?.endsWith(end));
    t.must(own, `the object ${cls} of this test is found`);
    const { copied } = await until(`the copy of ${cls}`, async () => { const s = await p.hand.call(cls, own.name, 'copyState'); return s.copied?.path && s; }, 60_000, 500);
    t.must(copied.rows > 0, `${cls} made its copy by itself during the night, with ${copied.rows} rows`); copies.push({ ...own, path: copied.path });
  }
  // The next day somebody deletes the conference by mistake. Its posts leave for good, its file opens for nobody, and the letter leaves MailBox.
  await post(b, conf, word('After the copy ')); await b.ask('POST /api/mail/delete', {}, { ids: [mail.id] });
  t.must((await a.ask('DELETE /api/conferences/:id', { id: conf.id }, { sure: true })).done, 'the next day A deletes the conference');
  await until('the end of its posts', async () => !(await p.dump({ bytes: false })).files.some((f) => f.key.startsWith('holds/') && f.key.includes(`/${conf.id}.`)), 60_000, 1000);
  const gone = [(await a.door('GET /api/conferences/:id/posts', { id: conf.id }, {})).status, (await download(a, inPost)).status, !!await mailOf(b, subject)];
  t.same(gone, [404, 404, false], 'and the conference, its file and the letter are gone');
  const { files } = await p.dump(), has = (bucket, ...what) => files.some((f) => f.bucket === bucket && what.some((w) => Buffer.from(f.bytes).includes(w)));
  t.same([[mine.id, chart], [hers.id, plan]].map(([row, bytes]) => [has('COPIES', row), has('COPIES', bytes, bytes.toString('base64'), bytes.toString('hex')), has('FILES', bytes)]),
    [[true, false, true], [true, false, true]], 'the copies of the night have the row of each file and none of its bytes, which stay in the bucket of the files');
  for (const { cls, name, path } of copies) {
    // The object starts again in the middle of this call, which ends the call with an error: its state gives the answer.
    const no = await p.hand.call(cls, name, 'loadCopy', path, `REPLACE ${cls} ${name} BY ${path}`).catch((error) => ({ cut: error.message })), begun = await p.hand.call(cls, name, 'copyState');
    t.must(['loading', 'loaded'].includes(begun.state) && begun.path === path, `the copy of ${cls} begins to load (${JSON.stringify(no)?.slice(0, 120)})`);
    const now = await until(`the loading of ${cls}`, async () => { const s = await p.hand.call(cls, name, 'copyState'); if (s.state === 'loading') await p.hand.alarm(cls, name).catch(() => {});
      return s.state === 'loaded' && s; }, 60_000, 500);
    const sent = now.owed.map(({ kind, target }) => ({ kind, target })), closed = await p.hand.call(cls, name, 'reopen', { sent, erased: [], highest: null });
    t.same(closed ?? null, null, `${cls} opens again on the copy of the night`);
  }
  await p.restart({});
  // No copy holds a session, so B signs in again, as after any way back.
  t.same((await b.door('GET /api/mail', {}, {})).status, 401, 'the copy held no session of B'); await b.signIn({ join: false }); await b.window('desktop', { ms: b.long });
  const after = await state(); t.same(after.posts, before.posts, `the conference is the same as in the night: ${after.posts.length} posts, with their numbers, their texts and their file`);
  t.same(after.mail, before.mail, 'the mail box is the same'); t.same(after.files, before.files, 'and the two files open again with their rows, the same byte for byte');
  // A file that nobody holds is taken away at the weekly round of who sent it. These two are held.
  for (let day = 0; day < 9; day++) { await p.clock.move(24 * HOUR); await wait(300); }
  if ((await b.door('GET /api/mail', {}, {})).status === 401) await b.signIn({ join: false }); if ((await a.door('GET /api/mail', {}, {})).status === 401) await a.signIn({ join: false });
  t.same((await state()).files, before.files, 'nine days later both files still open');
  return 'one conference and one mail box came back from the copy of the night, with the rows of two files. ' +
    'The bytes of the two files stayed in their bucket, which the copy does not hold, and their prints are the same';
}
