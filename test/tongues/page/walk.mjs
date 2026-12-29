// follows: proof, quiet
//   node tools/stage.mjs desk --do test/tongues/page/walk.mjs            a member
//   node tools/stage.mjs desk --visitor --do test/tongues/page/walk.mjs  somebody with no account
// The language of the windows: chosen in Settings, taken from the account, kept by the device, and never a page that starts again without end.
import { strict as assert } from 'node:assert';

const MENU = { en: 'File', fr: 'Fichier', ko: '파일' };
export default async function walk({ page }) {
  const base = new URL(page.url()).origin, faults = [], visitor = !(await page.evaluate(() => fetch('/api/hello').then((r) => r.json()))).me;
  let loads = 0; page.on('load', () => { loads++; });
  const ready = () => page.locator('#stage[data-ready]').waitFor(), rest = () => new Promise((done) => setTimeout(done, 700));
  const speaks = async (lang) => { await page.locator('#menubar, [role=menubar]').first().getByText(MENU[lang], { exact: true }).waitFor({ timeout: 8_000 }); assert.equal(await page.evaluate(() => document.documentElement.lang), lang); };
  const step = async (what, act) => { try { await act(); console.log(`ok   ${what}`); } catch (e) { faults.push(what); console.log(`NO   ${what}\n     ${String(e.message ?? e).split('\n').slice(0, 6).join('\n     ')}`); } };
  /** The account answers with this language. */
  const account = async (lang) => { await page.unroute('**/api/hello'); await page.route('**/api/hello', async (route) => { const got = await route.fetch(), said = await got.json(); await route.fulfill({ response: got, json: { ...said, me: said.me && { ...said.me, lang } } }); }); };
  const open = async (hash = '') => { await page.goto('about:blank'); loads = 0; await page.goto(`${base}/${hash}`); await ready(); await rest(); await ready(); };
  if (visitor) {
    for (const lang of ['fr', 'ko', 'en']) await step(`a visitor chooses ${lang} in Settings, and the board opens again in it, with Settings where it was`, async () => {
      await open('#open=settings'); await page.locator('#w-settings [name=lang]').selectOption(lang);
      await Promise.all([page.waitForEvent('load'), page.locator('#w-settings [data-go=save-settings]').click()]); await ready(); await speaks(lang);
      await open(); await speaks(lang); assert.equal(loads, 1);
    });
  } else {
    for (const lang of ['fr', 'ko', 'en']) await step(`a member whose account says ${lang} reads it on a new device after one new start`, async () => {
      await account(lang); await page.evaluate((other) => localStorage.setItem('bbs.lang', other), lang === 'en' ? 'fr' : 'en');
      await open('#open=mail'); await speaks(lang); assert.equal(loads, 2); await page.locator('#w-mail').waitFor();
      await open(); await speaks(lang); assert.equal(loads, 1);
    });
    await step('a browser that keeps nothing opens once, in its own language', async () => {
      await account('fr');
      const own = await page.context().browser().newContext({ locale: 'ko-KR' }), one = await own.newPage(); let times = 0; one.on('load', () => { times++; });
      await one.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('closed'); } }); });
      await one.goto(base); await one.locator('#stage[data-ready]').waitFor(); await rest(); assert.equal(times, 1);
      assert.equal(await one.evaluate(() => document.documentElement.lang), 'ko'); await own.close();
    });
    await step('a pack that does not arrive leaves the board in English, and it opens once', async () => {
      await account('fr'); await page.evaluate(() => localStorage.setItem('bbs.lang', 'fr'));
      const packs = [], heard = (answer) => { if (/part-.*\.js$/.test(answer.url())) packs.push(answer.text().then((text) => text.includes('Nouvelle annonce') && answer.url())); };
      page.on('response', heard); await open(); await speaks('fr'); page.off('response', heard);
      const french = (await Promise.all(packs)).filter(Boolean); assert.ok(french.length, 'the French pack has its own file');
      for (const url of french) await page.route(url, (route) => route.abort());
      await open(); await speaks('en'); assert.equal(loads, 1);
    });
  }
  console.log(faults.length ? `\n${faults.length} false` : '\nall true');
  if (faults.length) process.exitCode = 1;
}
