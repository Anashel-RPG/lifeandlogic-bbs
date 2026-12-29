// follows: proof, vault
// 51 · What is sealed for the law opens for nobody, and stays when its author leaves.
// Red when: the end of an account (« #erase » of src/ops/desk.ts) also empties the box or the files of a sealed case, « decide » takes another verdict than « seal » for one,
// or its window on the console (app/ops/sealed.ts) loses the page of steps.
import { conference, download, id, png, post, print, upload, until, wait, word, zip } from './kit.mjs';
import { goodbye, receipt } from './last.mjs';
import { console_ } from './play.mjs';
export const line = 51, place = 'practice', needs = [], letters = {}, after = [], minutes = 2;
const HOUR = 3_600_000, POST = 'GET /api/conferences/:id/posts/:n', CASE = 'POST /api/ops/cases/:id';
/** The files of a tar, by their names. */
function untar(bytes) {
  const all = {}; for (let at = 0; bytes[at];) { const text = (from, size) => bytes.toString('latin1', at + from, at + from + size).split('\0')[0], size = parseInt(text(124, 12), 8);
    all[text(0, 100)] = bytes.subarray(at + 512, at + 512 + size); at += 512 * (1 + Math.ceil(size / 512)); }
  return all;
}
export async function run(t) {
  const place = await t.own(), [a, b, c] = [await t.seat('a', 'computer', { place }), await t.seat('b', 'computer', { place }), await t.seat('c', 'computer', { place })], { clock } = place.practice;
  const conf = await conference(a, word('Law ')), text = word('sealed words '), subject = word('Sealed '),
    files = [await upload(b, `${word('first')}.png`, await png()), await upload(b, `${word('second')}.zip`, zip(5000))], secrets = [text, subject, ...files.map((f) => f.name)];
  const row = await post(b, conf, subject, text, { files: files.map((f) => f.id) }), at = { id: conf.id, n: row.n }, { attached } = await c.ask(POST, at);
  const look = async (s) => [(await s.door(POST, at)).status, ...await Promise.all(attached.map(async ({ path }) => (await download(s, path)).status))];
  t.same([await look(a), await look(b), await look(c)], [[200, 200, 200], [200, 200, 200], [200, 200, 200]], 'before the report, the post and its two files open for A, B and C');

  const slip = await c.ask('POST /api/reports', {}, { id: id(), target: { kind: 'post', conference: conf.id, n: row.n }, reason: 'child', note: 'Close this at once.' });
  await until('the closing', async () => (await c.door(POST, at)).status >= 400, 5000 * place.pace); t.must(true, 'the item closes at once, before anybody looks');
  const found = (await a.ask('GET /api/ops/cases', {}, { state: 'open' })).rows.find((x) => x.number === slip.number);
  t.must(found?.state === 'sealed', 'the operator has a sealed case with the number of the report');
  /** Nobody opens it, by any way in: the post, its files, the files of the case, the search. */
  const shut = async (people, when) => {
    for (const s of people) {
      const inCase = attached.map(async ({ path }) => (await s.door('GET /files/cases/:id/:file', { id: found.id, file: path.split('/').at(-1) })).status);
      const all = [...await look(s), ...await Promise.all(inCase)];
      t.must(all.every((n) => [401, 403, 404].includes(n)), `${when}, ${s.called} opens neither the post, nor its files, nor those of the case: ${all.join(', ')}`);
      for (const q of [text, subject]) t.must(!(await s.door('GET /api/search', {}, { q, where: 'all' })).text.includes(conf.id), `${when}, the search of ${s.called} does not find it`);
    }
    const opened = await a.door('GET /api/ops/cases/:id', { id: found.id });
    t.must(opened.json.state === 'sealed' && opened.json.item === null && !secrets.some((w) => opened.text.includes(w)), `${when}, the case gives the operator no item`);
  };
  await shut([a, b, c], 'once it is sealed');
  for (const verdict of ['restore', 'nothing', 'remove', 'fold']) await a.refused(CASE, { id: found.id }, { verdict, why: 'I want to see.' }, { status: 409, why: 'sealed' });
  await a.refused('POST /api/conferences/:id/restore', { id: conf.id }, { n: row.n });
  await a.refused(`${CASE}/copy`, { id: found.id }, { why: 'I want to see.' }, { status: 409, why: 'police-first' });
  t.must(true, 'no act of the operator opens it again, and no copy leaves before the notice to the police');
  // Until the police have the notice, the words wait in the places where they were written, closed for everybody. The desk, the search and every other store have none of them.
  t.same((await place.practice.find(text)).map((x) => x.where).filter((where) => !/^(Conference|Person) /.test(where)), [], 'its words are in clear in no store but the places where they were written');

  // A report by mistake: the operator gives the item back, everybody opens it again, and the next report closes it as the first one did.
  const wrong = await post(b, conf, word('Tide '), word('high water ')), there = { id: conf.id, n: wrong.n }, opens = async () => Promise.all([a, b, c].map(async (s) => (await s.door(POST, there)).status));
  const sent = await c.ask('POST /api/reports', {}, { id: id(), target: { kind: 'post', conference: conf.id, n: wrong.n }, reason: 'child', note: '' });
  await until('the closing of the second one', async () => (await opens()).every((n) => n >= 400), 5000 * place.pace);
  const other = (await a.ask('GET /api/ops/cases', {}, { state: 'open' })).rows.find((x) => x.number === sent.number);
  await a.refused(CASE, { id: other.id }, { verdict: 'free', why: '' }, { status: 400 });
  await b.refused(CASE, { id: other.id }, { verdict: 'free', why: 'It is mine.' });
  t.same([(await a.ask(CASE, { id: other.id }, { verdict: 'free', why: 'The member pressed the wrong line.' })).state, await opens()], ['open', [200, 200, 200]], 'a report by mistake: the operator gives the item back, and A, B and C open it again');

  await console_(a, 'console'); await a.open(`case:${found.id}`, { win: 'console', shows: 'case' }); await a.see('', { win: 'case', text: 'Notify the police in writing' });
  const page = await a.text('case'), words = page.split(/\s+/).length; await t.picture(a, 'case');
  t.must(['when you learned of the item', 'Canadian Centre for Child Protection', 'Never try to see the item'].every((w) => page.includes(w)) && words <= 800,
    `the guide of the operator is one page in the window of the case, ${words} words, and it says whom to tell`);
  t.must(!secrets.some((w) => page.includes(w)), 'and this window shows nothing of the item'); await a.tidy();

  b.page.allow(/\b40[13]\b/); const { id: author } = await b.me(), number = await goodbye(b); // the page of B still asks for a moment, and the board says no
  const pass = async (ms) => { await clock.move(ms); for (let i = 0; i < 20; i++) { await clock.move(30_000); await wait(50); } };
  await pass(0); await receipt(place.site, number, 120_000); await pass(25 * HOUR);
  const paper = await until('the second visit', async () => { const p = await receipt(place.site, number, 60_000); return p.stays.every((s) => s.what !== 'visit-list') && p; }, 120_000, 1000);
  t.must(paper.stays.some((s) => s.what === 'sealed-for-the-law'), 'the author has left, the second visit is over, and the receipt says that an item sealed for the law stays');
  t.same((await a.door('GET /api/people/:id', { id: author })).status, 404, 'the author is no longer a member'); await shut([a, c], 'after the end of its author');
  t.same((await place.practice.find(text)).map((x) => x.where), [], 'its words are now in clear in no store at all');

  // The police ask for their copy: it is the only proof that the item itself is still there, and not its number alone.
  await a.ask(CASE, { id: found.id }, { verdict: 'seal', why: 'The police have the notice.', noticed: clock.now() - 1000 });
  await a.refused(CASE, { id: found.id }, { verdict: 'free', why: 'I changed my mind.' }, { status: 409, why: 'sealed' });
  const copy = await a.door(`${CASE}/copy`, { id: found.id }, { why: 'The police ask for it.' }); t.same(copy.status, 200, 'the police receive their copy');
  const held = untar(copy.bytes), said = JSON.parse(held[`${slip.number}/item.json`]?.toString() ?? '{}');
  t.same([said.item?.title, said.item?.text.includes(text), said.about?.name], [subject, true, b.name], 'after the end of its author, it holds the title, the words and the name of who wrote them');
  t.same(said.files.map((f) => [f.original, print(held[`${slip.number}/${f.name}`] ?? '')]).sort(), files.map((f) => [f.name, f.print]).sort(), 'and its two files, byte for byte');
  return `case ${slip.number} opens for nobody, and its words and two files outlived the account of their author`;
}
