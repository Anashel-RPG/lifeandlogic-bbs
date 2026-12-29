// follows: proof
// 37 · The notice to everybody, the switch of the sign-ups, the log, and a console closed to B.
// Red when: one address of the operator asks for a member and not for the operator (`STAFF` on a line of workers/bbs/src/ops/doors.ts),
// or an act of the operator leaves no line, or no reason, in the log (`this.line(…)` in workers/bbs/src/ops/desk.ts).
import { ROOT, id, letter, mailOf, png, until, upload, word } from './kit.mjs';
import { boardSetting, console_ } from './play.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { goodbye } from './last.mjs';
export const line = 37, place = 'live', needs = ['a', 'b', 'c', 'v'], letters = { c: 1 }, after = [1, 8, 9, 14, 15, 18, 25, 26, 28, 30, 32, 34, 35, 38, 47], minutes = 0.6;
/** When this line falls half way, the real board stays open, with no notice of a test on it. */
export async function run(t) {
  const [a] = await t.people('a'), { settings } = await a.ask('GET /api/ops', {});
  try { return await story(t); } catch (error) {
    await a.door('PUT /api/ops/settings', {}, { ...settings, why: 'The acceptance run stopped here.' }).catch(() => null);
    await a.door('POST /api/ops/notices', {}, { text: '', mail: false }).catch(() => null);
    throw error;
  }
}
async function story(t) {
  const [a, b, c] = await t.people('a', 'b', 'c'), start = Date.now(), text = `The board rests tonight at two. ${word('notice')}`,
    why = { close: word('too many robots '), open: word('calm again ') };
  await console_(a, 'console'); await a.press('notice', { win: 'console' }); await a.type('text', text); await a.key('Enter');
  for (const s of [a, b, c]) await s.see('', { text, ms: s.long }); t.must(true, 'the three connected people see the notice');
  await t.picture(b, 'notice');
  c.page.allow(/\b403\b/); // the page of C still asks for a moment after its account left, and the board says no
  await goodbye(c); await t.place.shut('c', 'computer', { empty: true }); const fresh = await t.seat('c', 'computer', { signed: false }); const link = await fresh.askLink();
  await fresh.goto(link.link); await fresh.window('join', { ms: fresh.long }); // C has no account any more
  await boardSetting(a, 'signUps', false, why.close); await until('the closing', async () => (await a.ask('GET /api/hello')).board.signUps === false);
  const v = await t.visitor(); await v.goto('/'); await v.press('login').catch(() => {}); await v.see('', { text: 'closed' });
  t.must(true, 'a visitor reads that sign-ups are closed'); await t.picture(v, 'closed');
  await fresh.type('name', fresh.name, { win: 'join' }); for (const box of ['sixteen', 'rules', 'listed', 'online']) await fresh.tick(box, true, { win: 'join' });
  await fresh.ok('join'); await fresh.see('p', { win: 'join', text: 'closed' }); await fresh.said('closed');
  await fresh.refused('POST /api/join', {}, { name: fresh.name, listed: true, online: true, sixteen: true, rules: true, lang: 'en', zone: 'America/Toronto' });
  t.same([(await fresh.ask('GET /api/hello')).me?.standing ?? 'none', await fresh.value('name', { win: 'join' })], ['new', fresh.name],
    'nobody becomes a member, and what C typed stays');
  t.same((await b.door('GET /api/mail')).status, 200, 'the members keep working');
  await boardSetting(a, 'signUps', true, why.open); await until('the opening', async () => (await a.ask('GET /api/hello')).board.signUps === true); await fresh.ok('join');
  await fresh.window('desktop', { ms: fresh.long }); t.must(true, 'once open again, C joins');
  await console_(a, 'log'); await a.see('', { win: 'log', text: why.open }); await t.picture(a, 'log');
  const { rows } = await a.ask('GET /api/ops/log', {}, {}), mine = rows.filter((r) => r.at >= start - 60_000);
  t.must(mine.length >= 3 && [why.close, why.open].every((w) => mine.some((r) => r.why.includes(w))), 'the notice and the two switches are in the log');
  t.same(rows.filter((r) => !r.who || !r.at || !r.act || !r.why), [], `each of the ${rows.length} acts has a name, a time and a reason`);
  await console_(a, 'console'); await a.press('notice', { win: 'console' }); await a.press('notice-down');
  await until('the end of the notice', async () => (await b.ask('GET /api/hello')).board.notice === null); t.must(true, 'the operator takes the notice down, and nobody reads it any more');
  const count = await closed(t, a, b, fresh);
  return `one notice to three people, sign-ups closed then open, ${rows.length} acts in the log, ${count} addresses of the operator closed to B`;
}
/** B calls each address of the operator, with things that exist and with what the board would take from A. A door that fails in another way proves nothing. */
async function closed(t, a, b, c) {
  // a case that holds a file, so that each address has something to open
  const file = await upload(c, `${word('sample')}.png`, await png()), subject = word('Rude '), report = id(), him = await c.me(), hers = await b.me();
  await letter(c, [b], subject, subject, { files: [file.id] });
  await b.ask('POST /api/reports', {}, { id: report, target: { kind: 'letter', id: (await mailOf(b, subject)).id }, reason: 'spam', note: 'For the doors of the operator.' });
  const slip = (await b.ask('GET /api/reports')).rows.find((x) => x.id === report),
    { id: one } = await until('the case', async () => (await a.ask('GET /api/ops/cases')).rows.find((x) => x.number === slip.number));
  const held = await until('the case with its file', async () => (await a.ask('GET /api/ops/cases/:id', { id: one })).item.files[0]);
  const calls = {
    'GET /api/ops': [], 'GET /api/ops/cases': [{}, { state: 'open' }], 'GET /api/ops/cases/:id': [{ id: one }], 'GET /files/cases/:id/:file': [{ id: one, file: held.path.split('/').at(-1) }],
    'GET /api/ops/members': [{}, { q: c.name }], 'GET /api/ops/log': [], 'GET /api/ops/pending': [],
    'POST /api/ops/cases/:id': [{ id: one }, { verdict: 'remove', why: 'Mine.' }], 'POST /api/ops/cases/:id/copy': [{ id: one }, { why: 'Mine.' }],
    'POST /api/ops/members/:id': [{ id: him.id }, { act: 'suspend', why: 'Mine.', days: 1 }], 'POST /api/ops/barred': [{}, { email: `${word('nobody')}@example.test`, why: 'Mine.' }],
    'POST /api/ops/notices': [{}, { text: word('A notice of B '), mail: true }], 'PUT /api/ops/settings': [{}, { signUps: false, holdNew: true, why: 'Mine.' }],
    'PUT /api/ops/dress': [{}, { theme: 'brick', words: word('The welcome of B ') }],
  };
  const staff = readFileSync(join(ROOT, 'workers/bbs/doors.txt'), 'utf8').split('\n').filter((l) => l.includes(' · staff · ')).map((l) => l.split(' · ')[0]);
  t.same([...staff].sort(), Object.keys(calls).sort(), `the register of the board has these ${staff.length} addresses for the operator`);
  const names = Object.keys(calls), reads = names.filter((n) => n.startsWith('GET')), of = async (seat, list) => { const all = [];
    for (const n of list) { const { status, json } = await seat.door(n, ...calls[n]); all.push([n, status, json?.error ?? '']); } return all; };
  // B can be the moderator of a conference, and the log keeps those acts as well: only what comes after this moment counts.
  const log = async () => (await a.ask('GET /api/ops/log', {}, {})).rows, since = Math.max(...(await log()).map((r) => r.at));
  const state = async () => ({ settings: (await a.ask('GET /api/ops')).settings, dress: (await a.ask('GET /api/desk/board')).dress,
    standing: (await a.ask('GET /api/ops/members', {}, { q: c.name })).rows.find((r) => r.id === him.id)?.standing,
    case: (await a.ask('GET /api/ops/cases/:id', { id: one })).state, 'acts of B': (await log()).filter((r) => r.at > since && [hers.id, hers.name].includes(r.who)).length });
  t.same((await of(a, reads)).filter(([, status]) => status !== 200), [], `A opens the ${reads.length} that read, with the same names`); const was = await state();
  t.same([was.standing, was.case, was['acts of B']], ['member', 'open', 0], 'C is a member, the case is open, and the log has no new act of B');
  t.same((await of(b, names)).filter(([, status, error]) => status !== 401 || error !== 'SIGN_IN'), [], `each of the ${names.length} answers B as it answers somebody who is not there: 401, SIGN_IN`);
  t.same(await state(), was, 'and nothing changed: the settings, the colours and the welcome, the standing of C, the case and the log');
  await a.ask('POST /api/ops/cases/:id', { id: one }, { verdict: 'nothing', why: 'A sample for the test of the doors.' });
  return names.length;
}
