// follows: proof, door
// 50 · Fifty requests from one place slow down, the operator is called, and somebody elsewhere signs in meanwhile.
// Red when: `ask-link` of LIMITS.doors loses its `stranger` count (workers/bbs/wrangler.jsonc), or `watchPlace` of src/sign/counts.ts calls nobody.
import { Thin, timed, until, word } from './kit.mjs';
export const line = 50, place = 'practice', needs = [], letters = {}, after = [], minutes = 1;
export async function run(t) {
  const place = await t.own(), home = { ip: '203.0.113.20', country: 'CA' }, crowd = { ip: '198.51.100.66', country: 'CA' },
    operator = await new Thin(place, place.settings.people.a.email, 'Zoé Wick', { ip: '203.0.113.1', country: 'CA' }).enter(),
    before = (await operator.must('GET', '/api/ops')).alerts.length;
  const asks = []; let sent = 0;
  for (let i = 0; i < 50; i++) { const who = new Thin(place, `crowd-${i}@example.test`, 'Crowd', crowd); const since = place.letters.now(), r = await who.askLink();
    asks.push({ status: r.status, says: r.text.slice(0, 60), again: r.json?.again, at: since, answered: place.letters.now() });
    if (i === 24) { const ms = await timed(() => new Thin(place, 'far@example.test', word('Far '), home).enter());
      t.must(ms < 20_000, `in the middle of it, a person elsewhere signs in, in ${Math.round(ms)} ms`); } }
  for (let i = 0; i < 50; i++) sent += (await place.practice.letters(`crowd-${i}@example.test`, { since: 0 })).length;
  const slowed = asks.filter((r) => r.status === 429 || (r.again ?? 0) - r.answered > 60_500).length; t.must(slowed >= 15, `${slowed} of 50 requests were told to wait longer`);
  t.must(sent <= 35, `${sent} letters left for these 50 requests`); t.must(asks.slice(0, 3).every((r) => r.status < 400), 'the first ones were served');
  t.same(asks.filter((r) => r.status >= 500 || [401, 403].includes(r.status)).map((r) => `${r.status} ${r.says}`), [], 'nobody is locked out: they wait');
  const seen = await until('the call to the operator', async () => { const { alerts } = await operator.must('GET', '/api/ops'); return alerts.length > before && alerts; },
    20_000 * place.pace, 1000);
  const call = seen.map((one) => one.what ?? '').find((what) => /sign-in links/.test(what)); t.must(call, `the operator is called: « ${call?.slice(0, 80)} »`);
  const ms = await timed(() => until('the letter to the operator',
    async () => (await place.practice.letters(place.settings.people.a.email, { since: asks[0].at })).some((one) => one.text.includes(call.slice(0, 50))), 20_000 * place.pace, 300));
  t.must(true, `and a letter with these words goes to the operator, ${Math.round(ms)} ms later`);
  await place.practice.clock.move(3600_000 * 2); const later = new Thin(place, 'crowd-49@example.test', 'Crowd', crowd);
  t.must((await later.askLink()).status < 400, 'two hours later, the same place asks again and is served');
  return `${slowed} of 50 slowed, ${sent} letters, the operator called, and one member in from elsewhere`;
}
