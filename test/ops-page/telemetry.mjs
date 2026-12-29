// follows: proof
// The window « Telemetry », by the keyboard alone, over invented figures:
//   node tools/stage.mjs ops --look office --size 960x680 --do test/ops-page/telemetry.mjs     with WALK=<folder> to keep the pictures
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { asks, played } from './answers.mjs';

export default async ({ page }) => {
  const folder = process.env.WALK, phone = page.viewportSize().width < 700, win = page.locator('#w-telemetry'),
    look = await page.evaluate(() => document.getElementById('stage').className.split(' ').find((c) => ['stripes', 'office', 'early'].includes(c)) ?? 'look');
  const shot = async (name) => { await page.waitForTimeout(150); if (folder) await page.screenshot({ path: join(folder, `${name}-${look}${phone ? '-phone' : ''}.png`), animations: 'disabled' }); };
  const go = (kind) => page.evaluate((to) => { const a = document.createElement('a'); a.href = `/#open=${to}`; document.getElementById('stage').append(a); a.click(); a.remove(); }, kind);
  const reach = async (css, most = 60) => { for (let i = 0; i < most; i++) { if (await page.evaluate((c) => document.activeElement?.matches(c) ?? false, css)) return; await page.keyboard.press('Tab'); } assert.fail(`Tab never comes to ${css}`); };
  const read = async (...words) => { for (const w of words) await win.getByText(w).first().waitFor({ timeout: 3_000 }).catch(() => assert.fail(`« ${w} » is not in the window`)); };
  const line = () => win.locator('.caption').innerText();
  const fits = async () => assert.deepEqual(await win.evaluate((w) => { const c = w.querySelector('.content'), end = c.getBoundingClientRect().right;
    return [c.scrollWidth - c.clientWidth > 1 ? 'content' : '', ...[...c.querySelectorAll('td,th,text,dd')].filter((n) => n.getClientRects().length && (n.getBoundingClientRect().right > end + 1 || n.scrollWidth > n.clientWidth + 1 && n.matches('td,th'))).map((n) => n.textContent)].filter(Boolean); }), [], 'wider than its window');
  const low = async (name) => { await win.locator('.content').evaluate((c) => { c.scrollTop = c.scrollHeight; }); await shot(name); await win.locator('.content').evaluate((c) => { c.scrollTop = 0; }); };

  // Without a listener the console does not name it. The next answer brings the button.
  played.counted = false;
  await go('console'); await page.locator('#w-console [data-tab=open]').waitFor();
  assert.equal(await page.locator('#w-console [data-go=telemetry]').isVisible(), false, 'the console names the telemetry with no listener');
  played.counted = true;
  await page.keyboard.press('Escape'); await page.locator('#w-console').waitFor({ state: 'detached' });
  await go('console'); await page.locator('#w-console [data-go=telemetry]').waitFor(); await shot('telemetry-console');
  await reach('#w-console [data-go=telemetry]'); await page.keyboard.press('Enter');

  await read('Where the slowest tenth begins', 'A page of the board', 'An address that does not exist', 'v1.19.0-rc.2');
  await fits(); await shot('requests-hour'); await low('requests-hour-low');
  assert.match(await win.locator('svg[role=img]').getAttribute('aria-label'), /each minute, from .* to now\. Busiest minute: .* errors in all\. Releases: v1\.18\.0 on/);
  await reach('#w-telemetry .hand'); await page.keyboard.press('Home');
  const first = await line(); assert.match(first, /^\d+:\d\d [AP]M: \d+ requests?, \d errors?\.$/);
  assert.equal(await win.locator('.hand').getAttribute('aria-valuetext'), first);
  await page.keyboard.press('ArrowRight'); assert.notEqual(await line(), first, 'the arrow keys read nothing'); await shot('requests-column');
  await reach('#w-telemetry [data-go=range-day]'); await page.keyboard.press('Enter'); await read('Busiest quarter of an hour'); await fits(); await shot('requests-day');
  await reach('#w-telemetry [data-go=range-days]'); await page.keyboard.press('Enter'); await read('Busiest day', 'Striped: not counted.', 'Today'); await fits(); await shot('requests-days');
  await reach('#w-telemetry .hand'); await page.keyboard.press('Home'); assert.match(await line(), /: not counted\.$/, 'a day that nobody counted is read as a zero');

  await win.locator('[data-tab=requests]').focus(); await page.keyboard.press('ArrowRight');
  await read('PrintIndex and Tries have no copy of the night, so nobody can count them.', 'From the copies of the night. An account that ended can count for up to 17 days.', 'Night of Dec 16, 2026.');
  await fits(); await shot('objects'); await low('objects-low');
  assert.match(await win.locator('tr', { hasText: 'PrintIndex' }).innerText(), /-[^\d]*-/);
  await page.keyboard.press('ArrowRight'); await read('Not sent, or on a profile', 'Could not be read');
  assert.equal(await win.locator('.ranges').isVisible(), false, 'the files have a choice of range'); await fits(); await shot('files'); await low('files-low');
  assert.deepEqual(Object.keys(asks.at(-1)), ['page']);

  // The refresh by hand: a fault leaves what stands there, and says what happened.
  played.state = 'fault'; await reach('#w-telemetry [data-go=refresh]'); await page.keyboard.press('Enter');
  await win.locator('.status:not(:empty)').waitFor(); await page.waitForTimeout(3_000); await read('Not sent, or on a profile'); await shot('trouble-refresh');
  await win.locator('[data-tab=requests]').click(); await win.locator('.fault button').waitFor(); await shot('trouble');
  played.state = 'new'; await win.locator('.fault button').click(); await read('Striped: not counted.'); await fits(); await shot('new-requests');
  await win.locator('[data-tab=objects]').click(); await read('the count comes with the next night'); await shot('new-objects');
  await win.locator('[data-tab=files]').click(); await read('The count comes with the next night.'); await shot('new-files');
  played.state = 'none'; await win.locator('[data-tab=requests]').click(); await read('No request is counted yet.'); await shot('none-requests');
  played.state = 'full';
};
