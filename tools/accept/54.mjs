// follows: proof
// 54 · The speed that a person feels, measured from here on the live address. A list whose rows are late says that it is loading.
// Red when: each answer of the board waits half a second more, a conference that waits for its rows shows an empty window (`LIST.loading` in app/conf/list.ts),
// or the settings say `"run_worker_first": ["/*", "!/assets/*"]`: the edge then answers for a missing file, and each browser keeps that answer for a year.
import { conference, item, post, until, under, wait, word } from './kit.mjs';
import { openConference, postItem } from './play.mjs';
export const line = 54, place = 'live', needs = ['a', 'b'], letters = {}, makes = { a: 1 }, after = [2, 3], minutes = 2, alone = true;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(a, word('Speed '), { visitors: 'reader' }), row = await post(b, conf, word('Quick ')), pages = [],
    answers = [], v = await t.visitor(), slow = [];
  const page = async (seat, path, css) => { const start = performance.now(); await seat.page.goto(new URL(path, t.site).href);
    await seat.page.raw.waitForSelector(css, { state: 'visible', timeout: 20_000 }); const ms = performance.now() - start; pages.push(ms);
    if (ms > 1000) slow.push(`${path} ${Math.round(ms)}`); };
  // The first load of each browser, with nothing kept from before. It is said apart: the hundred find the files where a browser keeps them.
  const first = [];
  for (const [seat, css] of [[a, '#w-desktop'], [v, '.window']]) {
    await seat.page.send('Network.clearBrowserCache'); await page(seat, '/', css);
    first.push({ ms: Math.round(pages.pop()), kb: Math.round(await seat.page.eval(() => performance.getEntriesByType('resource').reduce((sum, r) => sum + r.transferSize, 0)) / 1024) }); }
  const opened = first.map(({ ms, kb }) => `${ms} ms for ${kb} KB`).join(' and '); slow.length = 0;
  t.must(first.every(({ kb }) => kb > 50), `the first load of each browser, with nothing kept, took ${opened}`);
  for (let i = 0; i < 100; i++) {
    if (i % 2) await page(a, '/', '#w-desktop'); else await page(v, ['/', `/c/${conf.id}`, `/c/${conf.id}/${row.n}`, '/conferences', '/about'][(i / 2) % 5], 'main, .window'); }
  const doors = [['GET /api/hello'], ['GET /api/desk'], ['GET /api/desk/board'], ['GET /api/mail', {}, {}], ['GET /api/conferences/:id/posts', { id: conf.id }, {}], ['GET /api/conferences/:id/talks', { id: conf.id }, {}],
    ['GET /api/conferences/:id/posts/:n', { id: conf.id, n: row.n }], ['GET /api/conferences/:id/posts/:n/above', { id: conf.id, n: row.n }], ['GET /api/people', {}, { q: 'wick' }], ['GET /api/search', {}, { q: 'quick', where: 'all' }],
    ['GET /api/drafts'], ['PUT /api/desk/settings', {}, { sound: false }]];
  await a.ask('GET /api/hello');
  for (let i = 0; i < 200; i++) { const [name, path, sent] = doors[i % doors.length], r = await a.door(name, path, sent);
    if (r.status >= 400) t.must(false, `${name} answers while it is measured (${r.status})`); answers.push(r.ms); await wait(40); }
  const [p, r] = [under(pages, 0.95), under(answers, 0.95)];
  t.must(pages.length === 100 && p < 1000, `95 of 100 pages came in less than ${Math.round(p)} ms${slow.length ? ` (slow: ${slow.slice(0, 3).join(', ')})` : ''}`);
  t.must(r < 500, `95 of 100 answers came in less than ${Math.round(r)} ms, on ${answers.length}`);
  await late(t, a, conf, row); await kept(t);
  return `pages: ${Math.round(under(pages, 0.5))} ms in the middle, ${Math.round(p)} ms at 95 of 100. Answers: ${Math.round(under(answers, 0.5))} and ${Math.round(r)} ms. ` +
    `First loads, apart from the hundred: ${opened}`;
}
/** A browser keeps a file that has its print in its name, and nobody keeps the answer for a missing one: a release that is half way never leaves a person with a broken page. */
async function kept(t) {
  const file = /\/assets\/app-[\w-]+\.js/.exec((await t.place.call('/')).text)?.[0], there = await t.place.call(file), none = await t.place.call('/assets/none-00000000.js');
  t.must(there.status === 200 && /immutable/.test(there.headers['cache-control']), `a browser asks for ${file} once: « ${there.headers['cache-control']} »`);
  t.must(none.status === 404 && /no-store/.test(none.headers['cache-control']), `nobody keeps the answer for a missing file: « ${none.headers['cache-control']} »`);
}
/** The answer that brings the rows is held on this device. The window says that it waits, and then it shows them. */
async function late(t, a, conf, row) {
  const { raw } = a.page, at = (url) => url.pathname === `/api/conferences/${conf.id}/talks`, win = `conf-${conf.id}`, rows = () => a.all('[data-item^="post:"]', { win }); let go, asked = 0;
  const free = new Promise((ok) => { go = ok; }); await raw.route(at, async (r) => { asked += 1; await free; await r.continue().catch(() => {}); });
  try {
    await openConference(a, conf); await until('the question of the page', () => asked > 0); await a.see('[role=status]', { win, text: 'Opening the messages…' });
    t.same((await rows()).length, 0, 'while the rows are on their way, the conference says « Opening the messages… »'); await t.picture(a, 'late');
  } finally { go(); await raw.unroute(at); }
  await a.see(item(postItem(conf, row)), { win, ms: a.long }); await a.gone('.busy', { win }); t.must(true, 'then the rows take the place of the sentence');
}
