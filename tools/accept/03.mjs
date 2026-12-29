// follows: proof
// 3 · A mail scanner, a changed link, a used link, a link that is over, and the same answer for a known and an unknown address.
// The scanner is a program on a network of its own. The live address sees that by itself, and the practice place is told so.
// Red when: the board does not know a mail scanner, so the scanner spends the link (`robot = mailRobot(request) !== null` in workers/bbs/src/sign/enter.ts).
import { ask, face, field, wait } from './kit.mjs';
import { goodbye } from './last.mjs';
import { asVisitor } from './play.mjs';
export const line = 3, place = 'both', needs = ['a', 'b'], letters = { a: 1, b: 1 }, after = [2], minutes = { live: 0.5, practice: 2.5 };
const change = (link) => { const last = link.at(-1); return link.slice(0, -1) + (last === 'A' ? 'B' : 'A'); };
export async function run(t) { return t.where === 'live' ? live(t) : over(t); }
async function live(t) {
  const net = t.place.practice?.as({ ip: '198.51.100.25', asn: 64511, score: 1 }); await net?.ready();
  const b = await t.seat('b', 'computer', { signed: false }), scanner = await t.seat('scanner', 'computer', { signed: false, as: net }),
    phone = await t.seat('a', 'phone', { signed: false });
  for (const s of [b, phone]) await asVisitor(s);
  const answers = {}, letter = await b.askLink(); answers.unknown = b.asked;
  let used = scanner.hear('/sign-in'); await scanner.goto(letter.link);
  t.same((await used)?.status, 403, 'the scanner, a browser that did not ask, is refused');
  // The client that Node brings with it, because the edge takes it for a program. The other one of this folder looks like a person's tool to it.
  const bare = net ? await ask(`${t.site}/sign-in`, { method: 'POST', headers: { origin: t.site, 'x-practice-as': net.name }, body: { link: letter.link.split('#')[1] } })
    : await fetch(`${t.site}/sign-in`, { method: 'POST', headers: { origin: t.site, 'content-type': 'application/json', 'user-agent': 'invented-scanner/1.0' },
      body: JSON.stringify({ link: letter.link.split('#')[1] }), signal: AbortSignal.timeout(20_000) });
  t.same(bare.status, 403, 'a scanner with no page is refused too');
  t.must(!/__Host-session=/.test(String(net ? bare.headers['set-cookie'] : bare.headers.get('set-cookie'))), 'no session comes with the refusal');
  t.same((await scanner.ask('GET /api/hello')).me, null, 'the scanner has no session');
  used = b.hear('/sign-in'); await b.goto(letter.link); t.same((await used)?.status, 200, 'the own click of B still works after the scanner');
  const known = (await b.ask('GET /api/hello')).me?.standing === 'member';
  await b.join(); t.same((await b.me()).name, b.name, 'B is signed in');
  for (let n = 2; n <= 5; n++) { used = b.hear('/sign-in'); await b.goto(letter.link); t.same((await used)?.status, 200, `the used link opens again, opening ${n} of 5`);
    await wait(500); }
  used = b.hear('/sign-in'); await b.goto(letter.link); t.must(((await used)?.status ?? 0) >= 400, 'the sixth opening is refused');
  const own = await phone.askLink(); answers.known = phone.asked;
  used = phone.hear('/sign-in'); await phone.goto(change(own.link)); t.must(((await used)?.status ?? 0) >= 400, 'a changed link is refused, in the browser that asked');
  t.same((await phone.ask('GET /api/hello')).me, null, 'a changed link signs nobody in');
  used = phone.hear('/sign-in'); await phone.goto(own.link); t.same((await used)?.status, 200, 'the true link still works after the changed one'); await phone.join();
  // An account that an earlier run left makes the address of B a known one. It is deleted, and B asks again as somebody new.
  if (known) { await goodbye(b); await b.goto('/'); const { link } = await b.askLink(); answers.unknown = b.asked; await b.goto(link); await b.window('join', { ms: b.long }); await b.join(); }
  const shape = (r) =>
    ({ status: r?.status, keys: Object.keys(r?.json ?? {}).sort(), sent: r?.json?.sent,
      headers: Object.keys(r?.headers ?? {}).filter((h) => !/^(cf-|date|age|alt-svc|nel|report-to|server-timing|set-cookie)/.test(h)).sort() });
  t.same(shape(answers.known), shape(answers.unknown), 'the page has the same answer for a known and an unknown address');
  return 'scanner refused, B in, five openings then no more, a changed link signs nobody in, one answer for the two addresses';
}
async function over(t) {
  const place = await t.own(), a = await t.seat('a', 'computer', { place, signed: false }), HOUR = 3600_000;
  const first = await a.askLink(); await place.practice.clock.move(8 * 24 * HOUR);
  const opened = a.hear('/sign-in'); await a.goto(first.link); t.must(((await opened)?.status ?? 0) >= 400, 'eight days later, the link that was never used is refused');
  t.same((await a.ask('GET /api/hello')).me, null, 'a link that is over signs nobody in');
  await a.press('renew', { win: 'login' }); await a.see(field('email'), { win: 'login' }); t.must(true, 'the page offers a new link, and its button leads to the card');
  const second = await a.askLink({ from: null }); await a.goto(second.link); await a.join(); t.must(true, 'the new link works');
  await a.press('sign-out'); const third = await a.askLink(); await a.goto(third.link); await a.window('desktop');
  await place.practice.clock.move(6 * 60_000); const late = a.hear('/sign-in'); await a.goto(third.link);
  t.must(((await late)?.status ?? 0) >= 400, 'six minutes after its first use, a link opens no more');
  const [known, unknown] = [await a.door('POST /sign-in/ask', {}, { email: a.email, lang: 'en', next: '/' }),
    await a.door('POST /sign-in/ask', {}, { email: 'nobody.yet@example.test', lang: 'en', next: '/' })];
  const flat = (r) => face({ ...r, text: r.text.replace(/\d{12,}/g, '<time>') });
  t.same(flat(known).replace(/bbs_asked=[^;"]+/g, 'x'), flat(unknown).replace(/bbs_asked=[^;"]+/g, 'x'), 'the two answers are the same, byte for byte but for the time');
  return 'with the clock moved, a link that is over signs nobody in and the page offers a new one';
}
