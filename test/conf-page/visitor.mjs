// follows: proof, door
// Somebody with no account reads an open conference: node tools/stage.mjs conf --visitor --open conf --id c-harbour --do test/conf-page/visitor.mjs [--size 375x812]
import { strict as assert } from 'node:assert';
import { seen } from './answers.mjs';

const C = 'c-harbour', until = async (what, said, ms = 6_000) => { const end = Date.now() + ms;
  for (;;) { if (await what()) return; if (Date.now() > end) throw new Error(`waited in vain: ${said}`); await new Promise((ok) => setTimeout(ok, 40)); } };

export default async ({ page }) => {
  const list = page.locator(`#w-conf-${C}`), post = page.locator('#w-post'), phone = page.viewportSize().width < 700;
  await until(async () => (await list.locator('[data-item^="post:"]').count()) > 0, 'the list');
  assert.equal(await list.locator('[data-state~=unread]').count(), 0); assert.doesNotMatch(await list.innerText(), /unread/);
  if (!phone) assert.match(await list.innerText(), /Visitor/);
  const row = list.locator(`[data-item="post:${C}:39"]`); if (phone) await row.tap(); else await row.dblclick();
  await until(async () => (await post.count()) === 1 && /The tide is at its lowest/.test(await post.innerText()), 'the message');
  // The file has a name and no door.
  assert.match(await post.innerText(), /red-buoy\.jpg/); assert.equal(await post.locator('a[href*="/files/"]').count(), 0);
  assert.equal(await post.locator('.attachment [data-go=download]').count(), 1);
  if (!phone) {
    const reply = post.locator('.toolbar [data-go=reply]'); assert.equal(await reply.getAttribute('aria-disabled'), null); await reply.click();
    await until(async () => (await page.locator('#w-login').count()) === 1, 'the sign-in');
  }
  assert.deepEqual(seen.filter(([door]) => !door.includes('/desk')), []);
  console.log('a visitor reads, sees the name of the file, and Reply asks to sign in');
};
