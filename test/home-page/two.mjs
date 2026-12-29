// follows: proof, access
//   node test/home-page/two.mjs      SHOTS=<folder> keeps the pictures
// Two members and one BBS, with the real page and the real board: Alex makes it for members who ask. Mara asks, comes in, writes in a folder, is found in the Directory, and leaves.
import { strict as assert } from 'node:assert';
import { openBrowser } from '../../tools/practice/browser.mjs';
import { startPlace } from '../../tools/practice/index.mjs';
import { INVITED, PEOPLE, signIn } from '../../tools/practice/samples.mjs';

const [alex, mara, jon] = ['Alex Grant', 'Mara Chen', 'Jon Bell'].map((name) => PEOPLE.find((p) => p.name === name)), place = await startPlace({ secrets: { INVITED } }), browsers = [];
/** Somebody who is in, with their own browser. */
async function seat(person) {
  const { cookie } = await signIn(place, person), browser = await openBrowser({ place, as: { ip: person.ip }, width: 1280, height: 860 });
  browsers.push(browser);
  await browser.context.addCookies(cookie.split('; ').map((one) => { const at = one.indexOf('='); return { name: one.slice(0, at), value: one.slice(at + 1), url: place.url, secure: true, httpOnly: true, sameSite: 'Lax' }; }));
  const page = await browser.page('/'); await page.see('#w-desktop', { seconds: 20 }).catch(async (e) => { await browser.context.pages()[0].screenshot({ path: `${process.env.SHOTS ?? '.'}/two-lost.png` }); console.log(await page.eval(async () => [location.href, await (await fetch('/api/hello')).text()]), cookie.replace(/=[^;]{12}[^;]*/g, '=…')); throw e; });
  const visible = (win, go) => page.raw.locator(`#w-${win} [data-go="${go}"]:visible`).last(), ask = (path) => page.eval(async (at) => { const r = await fetch(at); return { status: r.status, body: await r.json() }; }, path);
  return {
    page, ask, press: (win, go) => visible(win, go).click({ timeout: 10_000 }), find: (id) => page.raw.locator(id).first(),
    says: (win, text) => page.raw.locator(`#w-${win}`).getByText(text).first().waitFor({ timeout: 15_000 }),
    /** The menu of the background, as the right button brings it. */
    ground: async (go) => { await page.raw.mouse.click(1000, 780, { button: 'right' }); await page.click(`#menu [data-go="${go}"]`); },
    shot: async (name) => { if (process.env.SHOTS) await page.shot(`${process.env.SHOTS}/two-${name}.png`); },
  };
}
const tried = (what) => console.log(`ok   ${what}`);
try {
  const [a, b, c] = await Promise.all([alex, mara, jon].map(seat));

  await a.ground('make-home'); await a.page.type('#w-home-new [name=name]', 'Signal Loft'); await a.page.type('#w-home-new [name=about]', 'Old radios, new friends.');
  await a.page.raw.check('#w-home-new [name=theme][value=plum]'); await a.page.raw.check('#w-home-new [name=entry][value=ask]'); await a.press('home-new', 'create');
  const icon = a.find('#ground [data-item^="shortcut:"]'); await icon.waitFor({ timeout: 15_000 });
  const { body: { shortcuts, home: id } } = await a.ask('/api/desk'); assert.equal(shortcuts.at(-1).target, id);
  await a.says(`home-${id}`, 'Signal Loft'); await a.shot('made'); tried('Alex makes a BBS with the right button, and its icon stands on the background');

  await a.ground('edit-home'); await a.page.click('#w-home-edit [data-tab=folders]'); await a.page.raw.locator('#w-home-edit .group input').first().fill('Radios'); await a.press('home-edit', 'keep-folder');
  await a.find('#w-home-edit [data-item^="place:"]').waitFor({ timeout: 15_000 }); await a.shot('folders'); tried('Alex adds a folder');
  await a.press('home-edit', 'close');

  const seen = `[data-item="home:${id}"]`, list = async (s) => { await s.page.raw.locator('#w-desktop [data-item="desk:directory"]').dblclick(); await s.page.see('#w-directory', { seconds: 15 }); await s.page.click('#w-directory [data-tab=homes]'); };
  await list(b); await b.page.see(`#w-directory ${seen}`, { seconds: 20 }); assert.equal((await b.ask(`/api/conferences/${id}`)).status, 404);
  await b.page.raw.locator(`#w-directory ${seen}`).first().dblclick(); await b.says(`home-${id}`, 'Old radios, new friends.'); await b.press(`home-${id}`, 'join');
  await b.says(`home-${id}`, 'Your request is sent.'); await b.shot('asked'); tried('Mara sees the splash alone, and asks to join');

  await a.press(`home-${id}`, 'enter-home'); await a.press(`home-${id}`, 'answer-asks'); await a.press('home-edit', 'let-in'); await a.says('home-edit', 'Nobody waits for an answer.'); tried('Alex reads the request and lets Mara in');
  await a.press('home-edit', 'close');

  // The answer opens the window of Mara with no reload.
  await b.find(`#w-home-${id} [data-item^="place:"]`).waitFor({ timeout: 20_000 }); await b.shot('inside');
  await b.find('#ground [data-item^="shortcut:"]').waitFor({ timeout: 15_000 }); tried('the BBS opens for Mara by itself, and its icon comes on the background');

  await b.find(`#w-home-${id} [data-item^="place:"]`).dblclick(); const folder = b.page.raw.locator(`[id^="w-home-${id}-"]`).first(); await folder.waitFor({ timeout: 15_000 });
  await folder.locator('[data-go=compose]:visible').first().click(); const pen = b.page.raw.locator('.window[data-win=compose]').first(); await pen.waitFor({ timeout: 15_000 });
  await pen.locator('[name=subject]').fill('Which aerial for the attic?'); await pen.locator('textarea').first().fill('Mine is two metres long.'); await pen.locator('[data-go=send]:visible').last().click();
  await folder.getByText('Which aerial for the attic?').waitFor({ timeout: 20_000 }); await b.shot('written');
  const { body: { rows } } = await a.ask(`/api/conferences/${id}/posts`), box = (await a.ask(`/api/conferences/${id}`)).body.home.folders[0].id;
  assert.deepEqual(rows.map((r) => [r.subject, r.from.name]), [['Which aerial for the attic?', 'Mara Chen']]);
  assert.equal((await a.ask(`/api/conferences/${id}/posts?folder=${box}`)).body.rows.length, 1); assert.equal((await a.ask(`/api/conferences/${id}/posts?folder=front`)).body.rows.length, 0);
  tried('Mara writes in the folder, and the message stands there');

  const told = JSON.stringify(await Promise.all([`/api/conferences/${id}`, `/api/conferences/${id}/posts`, `/api/people?q=&home=${id}`, '/api/search?q=aerial&where=all', '/api/desk/board'].map((at) => c.ask(at))));
  assert.ok(!/attic|Radios/.test(told), told.slice(0, 600)); tried('Jon, who did not ask, reads nothing of it by any door');

  await a.press(`home-${id}`, 'close').catch(() => {}); await icon.click({ button: 'right' }); await a.page.click('#menu [data-go="edit-this-home"]');
  await a.page.click('#w-home-edit [data-tab=members]'); await a.page.raw.check('#w-home-edit [name=way-in][value=invite]');
  await c.page.goto('/'); await c.page.see('#w-desktop', { seconds: 30 }); await list(c); await new Promise((go) => { setTimeout(go, 4_000); });
  const gone = [await c.ask(`/api/homes/${id}`), await c.ask('/api/homes/c-neverwasthere')].map((r) => [r.status, r.body]); assert.deepEqual(gone[0], gone[1]);
  assert.equal(await c.page.raw.locator(`#w-directory ${seen}`).count(), 0); tried('by invitation: for Jon it is a BBS that never existed');

  await b.press(`home-${id}`, 'close').catch(() => {}); for (const w of await b.page.raw.locator(`[id^="w-home-${id}"]`).all()) await w.locator('[data-go=close]').first().click().catch(() => {});
  const cut = b.find('#ground [data-item^="shortcut:"]'); await cut.click({ button: 'right' }); await b.page.click('#menu [data-go="remove"]'); await b.shot('leaving');
  await b.page.raw.locator('.question').getByText('Leave This BBS').click(); await cut.waitFor({ state: 'detached', timeout: 15_000 });
  assert.equal((await b.ask(`/api/conferences/${id}`)).status, 404); tried('Mara takes the icon away and leaves, and the BBS is closed for that account');
  await a.shot('end');
  console.log('\nall true');
} catch (e) { console.error(e); process.exitCode = 1; } finally { for (const one of browsers) await one.close({ check: false }); await place.stop(); }
