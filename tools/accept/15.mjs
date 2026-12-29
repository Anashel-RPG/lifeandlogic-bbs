// follows: proof
// 15 · A blind copy is seen by the one who sent it and by the one who received it.
// Red when: the blind copies travel with the letter (`#toPerson` in workers/bbs/src/mail/person.ts adds them to `cc`).
import { mailOf, until, word } from './kit.mjs';
import { compose, historyOf, openMail, sendIt } from './play.mjs';
export const line = 15, place = 'live', needs = ['a', 'b', 'c'], letters = {}, after = [1, 2, 3], minutes = 0.2;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), subject = word('Blind '), body = `For three people. ${word('text')}`, hidden = await b.me();
  await compose(a, { to: [a.name, c.name], bcc: [b.name], subject, body }); await sendIt(a);
  const rows = {}; for (const s of [a, b, c]) rows[s.who] = await until(`the letter of ${s.called}`, () => mailOf(s, subject));
  t.must(true, 'A, B and C each received it');
  const raw = async (s) => (await s.door('GET /api/mail/:id', { id: rows[s.who].id })).text + (await s.door('GET /api/mail/:id/history', { id: rows[s.who].id })).text;
  const trace = (text) => text.includes(hidden.id) || text.includes(hidden.name) || /"bcc":\[[^\]]/.test(text);
  t.same(trace(await raw(c)), false, 'nothing that the board sends to C names B or says that a blind copy exists');
  await openMail(c, rows.c, body); t.must(!(await c.text('read')).includes(hidden.name), 'C does not see B in the message');
  t.must(!(await historyOf(c, c.name)).includes(hidden.name), 'C sees their own reading in History, and does not see B');
  const got = await a.ask('GET /api/mail/:id', { id: rows.a.id }); t.same(got.bcc.length, 0, 'the copy that A received as a recipient does not name B either');
  const sent = await until('the sent copy', () => mailOf(a, subject, 'out')); await openMail(a, sent, body);
  t.must((await historyOf(a, hidden.name)).includes(hidden.name), 'A sees B in the History of the sent message');
  await openMail(b, rows.b, body); t.must((await historyOf(b, hidden.name)).includes(hidden.name), 'B sees B in History');
  await a.ask('POST /api/mail/:id/read', { id: rows.a.id }, { read: true }); await b.press('close', { win: 'history' });
  t.same(trace(await raw(c)), false, 'after B opened it, C still sees no trace of B');
  return `B received « ${subject} » blind, and nothing sent to C shows it`;
}
