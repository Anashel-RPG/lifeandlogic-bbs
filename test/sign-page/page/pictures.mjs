// follows: simple, proof
//   LOOK=office SHOTS=<folder> node tools/stage.mjs sign --look office --size 375x812 --do test/sign-page/page/pictures.mjs
// One picture of each state of the sign-in screens, in the folder SHOTS, with what is too wide or too small in each one.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { settled, shoot } from '../../../tools/pixel/browser.mjs';
import { measured } from '../../../tools/stage/look.mjs';

const OUT = process.env.SHOTS;
export default async function pictures({ page, answers }) {
  if (!OUT) throw new Error('say where: SHOTS=<folder>');
  mkdirSync(OUT, { recursive: true });
  const { start, refused, LINK } = answers, base = new URL(page.url()).origin, look = process.env.LOOK ?? 'stripes', wide = await page.evaluate(() => innerWidth);
  /** A request that waits for ever never leaves the network idle. */
  const take = async (name, still = true) => {
    if (still) await settled(page); else await new Promise((done) => setTimeout(done, 400));
    writeFileSync(join(OUT, `${look}-${wide}-${name}.png`), await shoot(page));
    const { over, small, nameless, refused: no } = await page.evaluate(measured), said = [...over, ...small, ...nameless, ...no];
    if (said.length) console.log(`${name}\n  ${said.join('\n  ')}`);
  };
  const load = async (path, change = {}) => {
    answers.at.now = { ...start(), ...change };
    await page.goto('about:blank');
    await page.goto(base + path);
    await page.locator('#stage[data-ready]').waitFor();
  };
  const press = (win, go) => page.locator(`#w-${win} .content [data-go="${go}"]`).last().click();
  const ask = async (to = 'anna.wells@example.com') => { await page.fill('#w-login [name=email]', to); await press('login', 'send-link'); };
  const hung = () => new Promise(() => {});
  // A visitor has the look that this device had last.
  await page.evaluate((l) => localStorage.setItem('bbs.look', l), look);
  for (const lang of ['en', 'fr']) {
    await page.evaluate((l) => localStorage.setItem('bbs.lang', l), lang);
    await load('/'); await take(`splash-${lang}`);
    await press('splash', 'login'); await take(`login-${lang}`);
    await ask('anna'); await take(`login-wrong-${lang}`);
    await ask(); await page.locator('#w-sent').waitFor(); await take(`sent-${lang}`);
    await load('/', { signUps: false }); await take(`splash-closed-${lang}`); await press('splash', 'login'); await take(`login-closed-${lang}`);
    await ask(); await page.locator('#w-sent').waitFor(); await take(`sent-closed-${lang}`);
    await load('/', { ask: hung }); await press('splash', 'login'); await ask(); await take(`login-waiting-${lang}`, false);
    await load(`/sign-in#${LINK}`, { use: hung }); await take(`arrival-${lang}`, false);
    await load('/sign-in#an-old-link'); await page.locator('[data-go=renew]').waitFor(); await take(`arrival-over-${lang}`);
    await load(`/sign-in#${LINK}`, { use: () => refused(403, 'CLOSED') }); await page.locator('[data-go=renew]').waitFor(); await take(`arrival-closed-${lang}`);
    await load('/', { who: 'new' }); await take(`join-${lang}`);
    await page.fill('[name=name]', 'Operator'); await press('join', 'enter'); await take(`join-missing-${lang}`);
    await load('/', { who: 'suspended' }); await take(`suspended-${lang}`);
  }
  await load('/', { who: 'member' }); await page.evaluate(() => { location.hash = '#open=session'; }); await page.locator('[data-item="session:s-phone"]').click(); await take('session');
}
