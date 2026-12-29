// follows: proof
// 38 · The operator finds no private letter but one that somebody reported, and that reading is logged.
// Red when: a case is read and the log says nothing (`this.line(who, act, row.number, …)` in `read`, workers/bbs/src/ops/desk.ts).
import { id, letter, mailOf, until, word } from './kit.mjs';
import { console_ } from './play.mjs';
export const line = 38, place = 'live', needs = ['a', 'b', 'c'], letters = {}, after = [1, 2, 3], minutes = 0.3;
export async function run(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), secret = [word('private one '), word('private two ')], subjects = [word('Sealed '), word('Told ')];
  for (const i of [0, 1]) await letter(c, [b], subjects[i], secret[i]);
  const [quiet, told] = [await mailOf(b, subjects[0]), await mailOf(b, subjects[1])],
    holds = (text) => [...secret, ...subjects].filter((s) => text.includes(s)); // the operator is account A
  for (const row of [quiet, told])
    t.same([(await a.door('GET /api/mail/:id', { id: row.id })).status, (await a.door('GET /api/mail/:id/history', { id: row.id })).status], [404, 404],
      'the address of the letter does not exist for the operator');
  const paths = [['GET /api/ops', {}], ['GET /api/ops/cases', {}], ['GET /api/ops/members', { q: b.name }], ['GET /api/ops/log', {}], ['GET /api/ops/pending', {}],
    ['GET /api/search', { q: subjects[0], where: 'all' }], ['GET /api/search', { q: secret[0], where: 'mail' }]];
  for (const [path, q] of paths) {
    // The answer of a search repeats the words that were asked, so its results alone are read.
    const { status, text, json } = await a.door(path, {}, q), shown = path.endsWith('/search') ? JSON.stringify(json?.hits) : text;
    t.same([status, holds(shown)], [200, []], `${path} shows nothing of the two letters`); }
  for (const key of ['console', 'members', 'log']) { await a.tidy(); await console_(a, key); await a.see('[data-item], table, .empty', { win: key }); // its answer is there
    t.same(holds(await a.text(key)), [], `the window « ${key} » shows nothing of them`);
    await a.never('[data-item^="letter:"]', { win: key, for: 300 }); }
  const before = (await a.ask('GET /api/ops/log', {}, {})).rows.length,
    report = await b.ask('POST /api/reports', {}, { id: id(), target: { kind: 'letter', id: told.id }, reason: 'harass', note: 'Please read this one.' }),
    found = await until('the case', async () => (await a.ask('GET /api/ops/cases', {}, { state: 'open' })).rows.find((x) => x.number === report.number));
  const opened = await a.door('GET /api/ops/cases/:id', { id: found.id });
  t.same(holds(opened.text), [secret[1], subjects[1]].filter((s) => opened.text.includes(s)), 'the reported letter opens alone');
  t.must(opened.text.includes(secret[1]), 'its text can be read');
  const row = await until('the line of the log',
    async () => { const { rows } = await a.ask('GET /api/ops/log', {}, {});
      return rows.length > before && rows.find((r) => r.on.includes(report.number) || r.on.includes(found.id)); });
  t.must(row.who && row.at > Date.now() - 120_000, `the reading is in the log: « ${row.act} »`);
  t.must(!JSON.stringify(row).includes(secret[1]), 'the log does not copy the letter');
  await a.ask('POST /api/ops/cases/:id', { id: found.id }, { verdict: 'nothing', why: 'End of the test.' });
  return `${paths.length} doors and three windows show nothing, and the reported letter opened with a line in the log`;
}
