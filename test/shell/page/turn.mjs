// follows: proof
// A phone turns upright or the screen becomes wide, and the page loads again: the window that the person was reading is still there.
//   node tools/stage.mjs conf --open conf --id c-harbour --size 812x640 --do test/shell/page/turn.mjs
import { strict as assert } from 'node:assert';

export default async function walk({ page }) {
  const win = page.locator('#w-conf-c-harbour'), again = async () => { await page.reload(); await page.locator('#stage[data-ready]').waitFor(); };
  await win.waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator('#stage[data-size=phone]').waitFor();
  await again(); assert.equal(await win.count(), 1, 'turned upright'); console.log('  yes: turned upright, then loaded again');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('#stage[data-size=wide]').waitFor();
  await again(); assert.equal(await win.count(), 1, 'on a wide screen'); console.log('  yes: on a wide screen, then loaded again');
}
