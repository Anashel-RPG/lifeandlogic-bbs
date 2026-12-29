// follows: proof
// The screens of the documentation, taken from a practice board of this commit. The people, the messages and the telemetry figures are invented.
//   node tools/art/docs/screens.mjs              writes docs/pictures/screen-*.png. It needs Google Chrome
//   node tools/art/docs/screens.mjs --in fr      the same windows in French, into docs/fr/pictures. The board speaks en, fr and ko
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { startPlace } from '../../practice/index.mjs';
import { INVITED } from '../../practice/samples.mjs';

const [flag, lang = 'en'] = process.argv.slice(2), LOCALE = { en: 'en-CA', fr: 'fr-CA', ko: 'ko-KR' }[lang];
if ((flag && flag !== '--in') || !LOCALE) throw new Error('say --in and a language of the board: fr or ko');
const OUT = join(import.meta.dirname, '../../../docs', lang === 'en' ? '' : lang, 'pictures'), MINUTE = 60_000, MB = 1024 * 1024;

/** One day of an invented board: quiet at night, busy in the evening, one short trouble and one release. */
function day(now) {
  const quarter = 15 * MINUTE, last = Math.floor(now / quarter) * quarter, columns = Array.from({ length: 96 }, (_, i) => last - (95 - i) * quarter);
  const hourOf = (at) => { const d = new Date(at - 5 * 60 * MINUTE); return d.getUTCHours() + d.getUTCMinutes() / 60; };
  const n = columns.map((at, i) => Math.round(90 + 420 * Math.max(0, Math.sin(((hourOf(at) - 8) / 16) * Math.PI)) ** 2 + 60 * Math.sin(i * 1.7) ** 2)), bad = columns.map((_, i) => ({ 61: 9, 62: 4 })[i] ?? 0);
  const all = n.reduce((a, b) => a + b, 0), door = (name, share, half, slow, wrong = 0) => ({ door: name, n: Math.round(all * share), bad: wrong, half, slow });
  return { page: 'requests', frame: { range: 'day', columns, since: now - 40 * 24 * 60 * MINUTE, at: now }, n, bad, total: { door: 'all', n: all, bad: 13, half: 38, slow: 162 }, releases: [{ at: columns[70], tag: 'a1b2c3d4e5f6' }],
    doors: [door('GET /api/conferences/:id/posts', 0.31, 31, 118), door('GET /api/desk', 0.22, 44, 171), door('GET /api/mail', 0.14, 36, 140), door('POST /api/drafts/:id/send', 0.05, 72, 236, 13)] };
}
function objects(now) {
  const one = (name, many, held, calls, read, wrote) => ({ name, many, held, calls, read, wrote });
  return { page: 'objects', frame: { ...day(now).frame }, night: new Date(now - 24 * 60 * MINUTE).toISOString().slice(0, 10), classes: [one('Person', 412, 186_300, 21_480, 402_100, 9_870), one('Conference', 38, 24_900, 13_120, 311_400, 2_140),
    one('Board', 17, 260, 6_310, 14_800, 420), one('Room', 9, 5_120, 2_730, 48_200, 1_960), one('Directory', 1, 1_240, 610, 9_300, 24), one('Index', 1, 31_800, 480, 5_200, 1_730), one('Tries', null, null, 3_940, 7_800, 3_940)] };
}
function files(now) {
  const nights = Array.from({ length: 40 }, (_, i) => ({ day: new Date(now - (40 - i) * 24 * 60 * MINUTE).toISOString().slice(0, 10), files: 300 + i * 9, copies: 420 + i * 4, filesBytes: (210 + i * 5.5) * MB, copiesBytes: (90 + i * 3) * MB })), last = nights.at(-1);
  const pile = (name, n, mb) => ({ name, n, bytes: mb * MB });
  return { page: 'files', night: last.day, buckets: [{ name: 'files', n: last.files, bytes: last.filesBytes }, { name: 'copies', n: last.copies, bytes: last.copiesBytes }],
    purposes: [pile('posts', 402, 271), pile('letters', 188, 119), pile('loose', 61, 34)], types: [pile('jpeg', 388, 214), pile('mp4', 21, 118), pile('png', 170, 62), pile('pdf', 72, 30)], copies: [pile('Person', 412, 148), pile('Conference', 38, 59)], nights };
}

const place = await startPlace({ secrets: { INVITED } });
mkdirSync(OUT, { recursive: true });
let browser, code = 0;
try {
  const { people } = await place.sample();
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-certificate-errors', '--mute-audio', '--disable-gpu'] });
  const visit = async (who, options = {}) => {
    const context = await browser.newContext({ deviceScaleFactor: 2, ignoreHTTPSErrors: true, locale: LOCALE, timezoneId: 'America/Toronto', viewport: { width: 1180, height: 600 }, ...options });
    await context.addCookies(people[who].cookie.split('; ').map((one) => { const eq = one.indexOf('='); return { name: one.slice(0, eq), value: one.slice(eq + 1), url: place.url, secure: true, httpOnly: true, sameSite: 'Lax' }; }));
    // The account of the sample speaks English. Its answer says the language of these pictures, so that the page keeps it.
    await context.addInitScript((one) => { localStorage.setItem('bbs.lang', one); }, lang);
    await context.route('**/api/hello', async (route) => { const got = await route.fetch(), said = await got.json(); await route.fulfill({ response: got, json: { ...said, me: said.me && { ...said.me, lang } } }); });
    const page = await context.newPage();
    await page.route('**/api/ops/telemetry?*', (route) => { const now = Date.now(), page = new URL(route.request().url()).searchParams.get('page'); return route.fulfill({ json: { requests: day, objects, files }[page](now) }); });
    await page.goto(place.url); await page.locator('#stage[data-ready]').waitFor(); await page.waitForTimeout(1500);
    return page;
  };
  const open = async (page, what, wait) => { await page.evaluate((hash) => { location.hash = hash; }, `open=${what}`); await page.locator(wait).first().waitFor(); await page.waitForTimeout(1200); }, to = (name) => ({ path: join(OUT, `screen-${name}.png`) });

  const alex = await visit('Alex Grant');
  await alex.screenshot(to('desktop')); await alex.setViewportSize({ width: 1180, height: 760 });
  const harbour = (await people['Alex Grant'].ask('GET /api/desk/board')).conferences.find((c) => c.name === 'Harbour Watch').id;
  await open(alex, `conf&id=${harbour}`, `#w-conf-${harbour} [data-item^="post:"]`);
  await alex.locator(`#w-conf-${harbour} [data-item^="post:"]`).first().click(); await alex.waitForTimeout(800);
  await alex.locator(`#w-conf-${harbour}`).screenshot(to('conference'));

  const phone = await visit('Alex Grant', { viewport: { width: 393, height: 620 }, isMobile: true, hasTouch: true });
  await phone.screenshot(to('phone'));

  const night = await visit('Night Desk', { viewport: { width: 1180, height: 900 } });
  await open(night, 'console', '#w-console'); await night.locator('#w-console').screenshot(to('console'));
  await open(night, 'telemetry', '#w-telemetry'); const win = night.locator('#w-telemetry');
  await win.locator('[data-go=range-day]').click(); await win.evaluate((e) => { e.style.height = '780px'; }); await night.waitForTimeout(1200); await win.screenshot(to('telemetry-requests')); await win.evaluate((e) => { e.style.height = '580px'; });
  await win.locator('[role=tab]').nth(1).click(); await night.waitForTimeout(1200); await win.screenshot(to('telemetry-objects'));
  await win.locator('[role=tab]').nth(2).click(); await night.waitForTimeout(1200); await win.screenshot(to('telemetry-files'));
} catch (e) { console.error(e); code = 1; }
await browser?.close().catch(() => {});
await place.stop();
process.exit(code);
