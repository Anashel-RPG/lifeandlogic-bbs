// follows: proof
// 44 · The copy of an account: one file, for a person and for a program, with nobody else's private things.
// Red when: a part leaves the copy (`parts` in workers/bbs/src/leave/person.ts), a page of it says a wrong sum, so that no program opens the file (`crcOf` in workers/bbs/src/leave/copy.ts),
// or its link opens for another member (`who.account` in `download`, workers/bbs/src/leave/doors.ts).
import { conference, download, letter, png, post, print, until, upload, word, id } from './kit.mjs';
import { unzip } from './unzip.mjs';
export const line = 44, place = 'live', needs = ['a', 'b', 'c'], letters = {}, makes = { b: 1, c: 1 }, after = [1, 2, 3], minutes = 0.4;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), own = { sent: word('sent '), got: word('got '), post: word('posted '), date: word('dated '), about: word('about ') },
    not = { mail: word('between two '), closed: word('closed post '), draft: word('their draft ') }, bytes = await png(), me = await a.me();
  const file = await upload(a, `${word('mine')}.png`, bytes); await letter(a, [b], own.sent, own.sent, { files: [file.id] }); await letter(b, [a], own.got, own.got);
  await letter(b, [c], not.mail, not.mail); const conf = await conference(c, word('Copied ')), closed = await conference(b, word('Apart '), { hidden: true });
  await post(a, conf, own.post, own.post); await post(b, closed, not.closed, not.closed);
  const d = { id: id(), rev: 0, to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: not.draft, body: not.draft, files: [], parent: null, priority: 'normal',
    at: Date.now() };
  await b.ask('PUT /api/drafts/:id', { id: d.id }, d); const day = Date.now() + 86_400_000, date = id(), { made } = a.place; made.dates.push(date); made.of[date] = 'a';
  await a.ask('PUT /api/dates/:id', { id: date },
    { id: date, title: own.date, place: '', note: '', starts: day, ends: day + 3600_000, day: null, zone: 'America/Toronto', colour: 1, invite: [] });
  await a.ask('PUT /api/people/me', {}, { name: me.name, location: '', about: own.about });
  await a.press('export'); await a.window('export'); await a.ok('export');
  const ready = await until('the copy',
    async () => { const e = await a.ask('GET /api/export'); if (e.state === 'failed') throw new Error('the copy failed'); return e.state === 'ready' && e.path && e; }, 120_000,
    1500);
  await a.see('[data-go="download"]', { win: 'export' }); await t.picture(a, 'ready');
  const got = await download(a, ready.path); t.must(got.status === 200 && got.bytes.length > 500, `A downloads one file of ${got.bytes.length} bytes`);
  const files = unzip(got.bytes), names = Object.keys(files),
    text = names.filter((n) => /\.(json|html|txt|csv|ics|md)$/i.test(n)).map((n) => files[n].toString('utf8')).join('\n');
  const data = names.filter((n) => n.endsWith('.json')).map((n) => JSON.parse(files[n].toString('utf8'))); t.must(data.length > 0, 'a program reads it: JSON');
  const page = names.find((n) => /\.html?$/i.test(n));
  t.must(page && !/<script/i.test(files[page].toString()) && files[page].toString().includes(own.got), 'a person reads it: a page with no script, that shows the letters');
  t.keep('copy.html', files[page]); // for the person who reads the run
  t.same(Object.entries(own).filter(([, w]) => !JSON.stringify(data).includes(w)).map(([k]) => k), [], 'it holds the profile, the letters, the post and the event');
  t.must(names.some((n) => print(files[n]) === print(bytes)), 'and the attachment, byte for byte');
  t.same(Object.entries(not).filter(([, w]) => text.includes(w)).map(([k]) => k), [], 'nothing private of the others: no letter between them, no closed conference, no draft');
  const emails = [b.email, c.email].filter((e) => text.toLowerCase().includes(e.toLowerCase())); t.same(emails, [], 'no address of somebody else');
  for (const s of [b, c]) t.must((await download(s, ready.path)).status >= 400, `${s.called} is refused at the same link`);
  await a.ask('PUT /api/people/me', {}, { name: me.name, location: '', about: '' });
  return `${names.length} files in one, with ${data.length} for a program and one page for a person`;
}
