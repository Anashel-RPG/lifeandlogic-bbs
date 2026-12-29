// follows: proof, place
// 46 · Who gets the page, country by country. Live: the answers of the vendor's request tracer, before and after the change of the zone, are in the record 46-tracer, and this script reads them.
// Practice: the Worker's own list, with Tor, for which the tracer has no country.
// Red when: a country leaves CLOSED of src/public/countries.ts, src/index.ts asks `refused` after its doors, or the zone's rule no longer lets the world reach the board.
import { Thin } from './kit.mjs';
import { screen } from './screens.mjs';
export const line = 46, place = 'both', needs = [], letters = {}, after = [], minutes = { live: 0.1, practice: 1 };
const ZONE = ['IN', 'CN'], OURS = ['RU', 'BY', 'IR', 'KP', 'CU', 'SY', 'T1'];
export async function run(t) { return t.where === 'live' ? tracer(t) : worker(t); }
const REFUSES = new Set(['block', 'challenge', 'js_challenge', 'managed_challenge']), steps = (list) => (list ?? []).flatMap((s) => [s, ...steps(s.trace)]);
/** One answer of the tracer: its status, the Worker that the request reached, and the rules of the zone that refused it.
 *  A rule that counts, for a rate or for a score, stands among those that matched although the request went on. So a rule has refused only when no Worker was reached. */
function read({ request, answer }) {
  const { hostname, pathname } = new URL(request.url), all = steps(answer?.result?.trace), worker = all.find((s) => s.matched && s.type === 'user_worker')?.step_name ?? null;
  return { host: hostname, country: request.context?.geoloc?.iso_code, whole: answer?.success === true && !answer.errors?.length && request.method === 'GET' && pathname === '/' && all.length > 0,
    status: answer?.result?.status_code, worker, rules: worker ? [] : all.filter((s) => s.matched && REFUSES.has(s.action)).map((s) => s.step_name ?? s.description ?? s.action).sort() };
}
async function tracer(t) {
  t.same((await t.place.call('/')).status, 200, 'the page answers here now');
  const { proof } = t.record('tracer'), [before, after] = [proof.before, proof.after].map((one) => (one?.asked ?? []).map(read)), host = new URL(t.site).hostname;
  t.must(Date.parse(proof.before?.at) < Date.parse(proof.after?.at), `the tracer was asked before the change of the zone, at ${proof.before?.at}, and after it, at ${proof.after?.at}`);
  t.same([...before, ...after].filter((r) => !r.whole).map((r) => `${r.host} ${r.country}`), [], `each of the ${before.length + after.length} answers is whole, with the steps of the zone`);
  const ours = after.filter((r) => r.host === host), of = (country) => { const it = ours.find((r) => r.country === country); return it && [it.status, it.worker ? 'the board' : it.rules.length ? 'a rule' : 'nobody']; };
  const open = ours.filter((r) => ![...ZONE, ...OURS].includes(r.country));
  t.must(open.length >= 3 && open.every((r) => r.status === 200 && r.worker), `an open country gets the page: ${open.map((r) => `${r.country} ${r.status}`).join(', ')}`);
  for (const c of ZONE) t.same(of(c), [403, 'a rule'], `${c} gets the refusal of a rule of the zone, before our Worker`);
  for (const c of OURS.filter((one) => one !== 'T1')) t.same(of(c), [403, 'the board'], `${c} gets a refusal that no rule of the zone wrote: the short one of the board`);
  const key = (r) => `${r.host} ${r.country}`, others = after.filter((r) => r.host !== host), hosts = new Set(others.map((r) => r.host));
  t.must(hosts.size >= 3 && others.some((r) => r.rules.length) && others.some((r) => r.worker),
    `${hosts.size} other hosts of the zone were asked, from countries that a rule refuses and from others`);
  t.same(others.map((r) => [key(r), r.status, r.worker, r.rules]), others.map((r) => { const was = before.find((one) => key(one) === key(r)); return [key(r), was?.status, was?.worker, was?.rules]; }),
    'each one answers as before the change, by the same rules');
  return `${after.length} answers of the tracer, and ${others.length} of them the same as before the change`;
}
async function worker(t) {
  const place = await t.own(), from = (country) => new Thin(place, 'x@example.test', 'X', { ip: '198.51.100.7', country }), OPEN = ['CA', 'FR', 'JP'];
  for (const country of OURS) { const got = await from(country).call('GET', '/');
    t.must(got.status === 403 && got.bytes.length < 2000 && !got.headers['set-cookie'].length, `the Worker refuses ${country} in ${got.bytes.length} bytes, and gives it no cookie`); }
  for (const country of OPEN) t.same((await from(country).call('GET', '/')).status, 200, `the Worker opens to ${country}`);
  for (const [method, path] of [['GET', '/api/hello'], ['GET', '/sign-in'], ['GET', '/conferences'], ['POST', '/sign-in/ask']])
    t.same((await from('RU').call(method, path, method === 'POST' ? { email: 'x@example.test', lang: 'en', next: '/' } : undefined)).status, 403, `${method} ${path} is closed there too`);
  t.same((await place.practice.letters('x@example.test')).length, 0, 'and no letter left for it');
  // What a person there has on the screen, and not only what a program reads.
  const v = await t.visitor('phone', { place, as: { ip: '198.51.100.7', country: 'RU' } }); v.page.allow(/\b403\b/); await v.goto('/'); await v.see('main h1');
  const said = (await v.all('main h1')).map((h) => h.text), { sideways, out, cut } = await screen(v, 0); await t.picture(v, 'closed');
  t.must(said.length === 2 && said.every((one) => one.length > 5), `a person there reads it on a phone, in French and in English: ${said.map((one) => `« ${one} »`).join(' and ')}`);
  t.same([sideways, out, cut], [0, [], []], 'and nothing of it passes the edge of the screen');
  return `${OURS.length + OPEN.length} countries tried on the Worker`;
}
