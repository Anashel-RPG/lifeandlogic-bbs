// follows: need, proof
//   SHOTS=<folder> node tools/stage.mjs sign --look early --size 960x680 --do test/sign-page/page/sizes.mjs
// Small screens, in the three languages: each button of a sign-in window is inside the window and can be pressed, at the top of its text and at the end. SHOTS keeps the pictures.
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { settled, shoot } from '../../../tools/pixel/browser.mjs';

const OUT = process.env.SHOTS, LONG = 'Wilhelmina Montgomery-Ashworth';
/** What cannot be seen or pressed, at the top of the window and at its end. */
const hidden = (win) => {
  const frame = document.querySelector(`#w-${win}`), body = frame.querySelector('.content'), out = [];
  for (const [where, top] of [['top', 0], ['end', body.scrollHeight]]) {
    body.scrollTop = top;
    const { left, right, top: up, bottom } = body.getBoundingClientRect();
    for (const b of body.querySelectorAll('.bar:last-child button')) {
      const r = b.getBoundingClientRect(), on = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      const inside = r.left >= left && r.right <= right + 0.5 && r.top >= up && r.bottom <= bottom + 0.5 && r.bottom <= innerHeight && r.right <= innerWidth;
      if (!inside || !b.contains(on)) out.push(`${b.dataset.go} at the ${where}: ${[r.left, r.top, r.right, r.bottom].map(Math.round)} in ${[left, up, right, bottom].map(Math.round)}`);
    }
    if (body.scrollWidth > body.clientWidth) out.push(`${body.scrollWidth - body.clientWidth} px too wide`);
  }
  const scrolls = body.scrollHeight - body.clientHeight;
  body.scrollTop = 0;
  return { out, scrolls };
};

export default async function sizes({ page, answers }) {
  const { start, refused, LINK, OTHER } = answers, base = new URL(page.url()).origin, look = process.env.LOOK ?? 'stripes', faults = [];
  if (OUT) mkdirSync(OUT, { recursive: true });
  await page.evaluate((l) => localStorage.setItem('bbs.look', l), look);
  let speaks = 'en';
  const load = async (path, change = {}) => {
    answers.at.now = { ...start(), lang: speaks, ...change };
    await page.goto('about:blank'); await page.goto(base + path); await page.locator('#stage[data-ready]').waitFor();
  };
  const press = (win, go) => page.locator(`#w-${win} .content [data-go="${go}"]`).last().click();
  for (const [width, height] of [[960, 680], [1024, 640], [375, 560]]) for (const lang of ['en', 'fr', 'ko']) {
    speaks = lang;
    await page.setViewportSize({ width, height });
    const see = async (win, name) => {
      await page.locator(`#w-${win}`).waitFor(); await page.waitForFunction(() => !document.querySelector('.turn-in,.turn-out')); await settled(page);
      const { out, scrolls } = await page.evaluate(hidden, win), at = `${look}-${width}x${height}-${name}-${lang}`;
      console.log(`${out.length ? 'NO  ' : 'ok  '} ${at}${scrolls > 0 ? `, scrolls ${scrolls}` : ''}${out.map((l) => `\n     ${l}`).join('')}`);
      if (out.length) faults.push(at);
      if (OUT) writeFileSync(join(OUT, `${at}.png`), await shoot(page));
    };
    await load('/'); await page.evaluate((l) => localStorage.setItem('bbs.lang', l), lang);
    await load('/'); await see('splash', 'splash');
    // On a phone the sentence has its own line, never a narrow column beside the buttons.
    if (width < 700) for (const wide of [375, 390, 430]) { await page.setViewportSize({ width: wide, height }); assert.ok(await page.locator('#w-splash .connection .grow').evaluate((e) => e.offsetWidth > innerWidth * 0.7), `the sentence at ${wide}`); }
    await page.setViewportSize({ width, height });
    await press('splash', 'login'); await see('login', 'login');
    await page.fill('#w-login [name=email]', 'anna'); await press('login', 'send-link'); await see('login', 'wrong');
    await page.fill('#w-login [name=email]', 'anna.wells@example.com'); await press('login', 'send-link'); await see('sent', 'sent');
    await load('/', { signUps: false }); await press('splash', 'login');
    await page.fill('#w-login [name=email]', 'anna.wells@example.com'); await press('login', 'send-link'); await see('sent', 'sent-closed');
    await load('/sign-in#an-old-link'); await page.locator('[data-go=renew]').waitFor(); await see('login', 'over');
    await load(`/sign-in#${LINK}`, { use: () => refused(403, 'CLOSED') }); await page.locator('[data-go=renew]').waitFor(); await see('login', 'closed');
    for (const name of ['Anna Wells', LONG]) {
      await load(`/sign-in#${OTHER}`, { who: 'member', called: name }); await page.locator('[data-go=stay]').waitFor(); await see('login', name === LONG ? 'other-long' : 'other');
    }
    await load('/', { who: 'new' }); await see('join', 'join');
    await page.fill('[name=name]', 'Operator'); await press('join', 'enter'); await page.locator('#w-join .wrong').first().waitFor();
    const field = await page.locator('#w-join [name=sixteen]').boundingBox(), foot = await page.locator('#w-join .bar').last().boundingBox();
    if (field.y + field.height > foot.y + 1) { faults.push(`${width}x${height} join ${lang}`); console.log('NO   the field that is wrong is behind the buttons'); }
    await see('join', 'join-wrong');
    await load('/', { who: 'new', enter: () => refused(503, 'TRY_AGAIN') });
    await page.fill('[name=name]', 'Anna Wells'); for (const box of ['sixteen', 'rules']) await page.check(`#w-join [name=${box}]`); await press('join', 'enter');
    const note = page.locator('#w-join .note'); await note.waitFor(); await page.waitForFunction(() => !document.querySelector('#w-join .note [data-state=waiting]'));
    const said = await note.boundingBox(), buttons = await page.locator('#w-join .bar').last().boundingBox();
    if (said.y + said.height > buttons.y + 1) { faults.push(`${width}x${height} join ${lang}`); console.log('NO   what the board says is behind the buttons'); }
    await see('join', 'join-busy');
    await load('/', { who: 'suspended' }); await see('suspended', 'suspended');
    await load('/', { who: 'member' }); await page.evaluate(() => { location.hash = '#open=session'; }); await page.locator('[data-item="session:s-phone"]').waitFor(); await see('session', 'session');
  }
  assert.deepEqual(faults, []);
}
