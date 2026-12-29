// follows: proof
// The end of an account by the keyboard alone, over the invented answers:
//   node tools/stage.mjs leave --open leave --do test/leave/walk.mjs --out leave-receipt.png
import { readFileSync } from 'node:fs';

/** What the privacy page says that stays. An address that the operator barred has no account to delete, so the window leaves that line to the page. */
const STAYS = readFileSync(new URL('../../workers/bbs/src/words/privacy.ts', import.meta.url), 'utf8').match(/fact\('stays-(?!barred)[a-z]+'/g).length;
const must = (yes, what) => { if (!yes) throw new Error(what); console.log(`  yes: ${what}`); };

export default async function walk({ page }) {
  const win = page.locator('#w-leave'), sent = [];
  page.on('request', (r) => { if (r.url().endsWith('/api/leave')) sent.push(r.postDataJSON()); });
  const at = () => page.evaluate(() => document.activeElement?.getAttribute('name') ?? document.activeElement?.dataset.go ?? '');
  await win.locator('[data-go="export"]').waitFor();
  must(await page.evaluate(() => document.activeElement?.id) === 'w-leave', 'a window that comes by its address has the focus itself, so its title is read');
  // From here a person is at the keyboard. Escape closes the window with no question, and the window that opens again puts the focus on its main button.
  await page.keyboard.press('Escape');
  await win.waitFor({ state: 'detached' });
  await page.evaluate(() => { location.hash = 'open=leave'; });
  await win.locator('[data-go="export"]').waitFor();
  must(await at() === 'leave' && sent.length === 0, 'the focus is on Continue');
  must(STAYS > 4 && await win.locator('fieldset', { hasText: 'This stays' }).locator('li').count() === STAYS, `the window says the ${STAYS} things that stay, as the privacy page does`);
  await page.keyboard.press('Enter');
  await win.locator('[name="sure"]').waitFor();
  must(await at() === 'sure' && sent.length === 0, 'one more question, in the field, and nothing has left');
  await page.keyboard.type('somebody else');
  await page.keyboard.press('Enter');
  await win.locator('.wrong').waitFor();
  must(sent.length === 0 && await at() === 'sure', 'a wrong name is said under the field, and nothing has left');
  const name = /This is not the name of the account\. Type (.+)\./.exec(await win.locator('.wrong').innerText())[1];
  await win.locator('[name="sure"]').selectText();
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await page.locator('#w-receipt table').first().waitFor({ timeout: 15_000 });
  must(sent.length === 1 && sent[0].sure === name, 'the name typed whole ends the account, once');
  const slip = page.locator('#w-receipt'), number = slip.locator('[name="number"]'), asked = [];
  must((await slip.innerText()).includes('K7QM-4TWP-9XHD-R2VX'), 'the receipt shows its number');
  // A number typed by hand, and a slow board. The console says the 404 of the number that nobody has.
  await page.keyboard.press('Escape');
  await slip.waitFor({ state: 'detached' });
  page.on('request', (r) => { if (r.url().includes('/api/receipts/')) asked.push(r.url().split('/').at(-1)); });
  let answer;
  const late = new Promise((ok) => { answer = ok; });
  await page.route(/receipts\/OLD-1$/, async (r) => { await late; await r.fallback(); });
  await page.evaluate(() => { location.hash = 'open=receipt'; });
  await number.fill('old-1');
  await slip.locator('[data-go="open"]').evaluate((b) => { b.click(); b.click(); });
  await number.press('End');
  await page.keyboard.type('23');
  answer();
  await page.waitForTimeout(300);
  must(asked.join() === 'OLD-1' && await number.inputValue() === 'old-123' && await slip.locator('.wrong').count() === 0, 'a double press asks once, and what is typed meanwhile stays');
  await page.keyboard.press('Enter');
  await slip.locator('.wrong').waitFor();
  must((await slip.locator('.wrong').innerText()).startsWith('No receipt has this number.'), 'a number that nobody has is said under the field');
  await number.fill('k7qm-4twp-9xhd-r2vx');
  await page.keyboard.press('Enter');
  await slip.locator('table').first().waitFor();
  must(asked.length === 3, 'the right number opens its receipt');
}
