// follows: proof
// The announcements of a conference, in the real page: node tools/stage.mjs conf --open conf --id c-harbour --size 1280x800|375x812 --do test/conf-page/notices.mjs
import { strict as assert } from 'node:assert';
import { announce, moved, posts, withdraw } from './answers.mjs';

const C = 'c-harbour', WIN = `#w-conf-${C}`;
const until = async (what, said, ms = 6_000) => { const end = Date.now() + ms;
  for (;;) { if (await what()) return; if (Date.now() > end) throw new Error(`waited in vain: ${said}`); await new Promise((ok) => setTimeout(ok, 40)); } };

export default async ({ page, line }) => {
  const done = [], ok = (what) => { done.push(what); }, foot = page.locator(`${WIN} > .bottom`), strip = foot.locator('.notice-strip'), list = foot.locator('.notices'), lines = foot.locator('.notice-line');
  const side = page.locator(`${WIN} .reading`), wide = page.viewportSize().width >= 700, press = (at) => (wide ? at.click() : at.tap()), open = () => strip.getAttribute('aria-expanded');
  const asks = [], hear = (r) => { const u = new URL(r.url()); if (u.pathname.startsWith(`/api/conferences/${C}/`)) asks.push(`${r.method()} ${u.pathname.split(`${C}/`)[1]}`); };
  const news = () => line(`/api/conferences/${C}/line`, { say: 'announced', v: moved(C) }), subjects = () => lines.locator('> span:nth-child(3)').allInnerTexts();
  page.on('request', hear);

  // ── None, then some ──
  await until(async () => (await page.locator(`${WIN} [data-item^="post:"]`).count()) > 3, 'the list'); const before = (await foot.boundingBox())?.height ?? 0;
  assert.equal(await strip.count(), 0); ok('with no announcement the window is as before');
  const none = async () => { for (const n of await lines.evaluateAll((all) => all.map((e) => Number(e.parentElement.dataset.item)))) withdraw(C, n); news(); await until(async () => (await strip.count()) === 0, 'none again'); };
  // « Show All » is there when a line is out of sight, and never when each of them shows.
  for (const many of [1, 2, 3]) { announce(C, `Alone ${many}`, '', 0); news(); await until(async () => (await lines.count()) === many, `${many} of them`); if (await open() === 'false') await press(strip);
    await until(async () => (await lines.last().evaluate((e) => e.offsetHeight)) > 0, 'the band is open'); assert.equal(await foot.locator('.show-all').isVisible(), many > 2, `« Show All » with ${many}: ${await list.evaluate((e) => JSON.stringify([e.scrollHeight, e.clientHeight, [...e.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().bottom > e.getBoundingClientRect().bottom).map((x) => `${x.className} ${x.getBoundingClientRect().height}`)]))}`); }
  ok('« Show All » stands there only when a line is out of sight');
  await none();
  asks.length = 0; announce(C, 'The board rests on Friday', 'From nine to ten in the evening.\n\nNothing is lost.', 90, false); const two = announce(C, 'A new room for the harbour', 'Come in.', 5); news();
  await until(async () => (await lines.count()) === 2, 'two announcements'); assert.equal(await open(), 'true'); assert.equal(await foot.locator('.notice-strip small').innerText(), '1 unread');
  assert.deepEqual([...new Set(asks)], ['GET announcements']); ok('a new one opens the band, and the list of the messages is not asked again');
  assert.deepEqual(await subjects(), ['A new room for the harbour', 'The board rests on Friday']); assert.equal(await lines.first().getAttribute('data-state'), 'unread');
  const box = await foot.boundingBox(), frame = await page.locator(WIN).boundingBox(); assert.ok(box.height > before && box.y + box.height <= frame.y + frame.height + 1 && box.width <= frame.width); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // ── To read one ──
  asks.length = 0; await press(lines.first()); await until(() => asks.includes('POST announcements/read'), 'it counts as read'); assert.equal(await lines.first().getAttribute('data-state'), 'read');
  assert.equal(await foot.locator('.notice-strip small').isVisible(), false); assert.deepEqual(await subjects(), ['A new room for the harbour', 'The board rests on Friday']);
  if (wide) { await side.getByText('Come in.').waitFor(); assert.equal(await list.locator('.notice-body').count(), 0); ok('a press reads it in the preview, and its line stays in its place'); }
  else { await list.getByText('Come in.').waitFor(); ok('a tap opens it under its line'); }
  if (wide) {
    // A message takes the preview back, and an announcement takes the choice of the message.
    const row = page.locator(`${WIN} [data-item="post:${C}:35"]`); await row.click(); await until(async () => !(await side.innerText()).includes('Come in.'), 'the message'); assert.equal(await foot.locator('.selected').count(), 0);
    await lines.nth(1).click(); await side.getByText('Nothing is lost.').waitFor(); assert.equal(await row.getAttribute('aria-selected') === 'true', false); ok('one thing alone is chosen, a message or an announcement');
    // With no preview, the text opens under its line.
    await page.locator(`${WIN} .order input`).last().uncheck(); await list.getByText('Nothing is lost.').waitFor(); await lines.nth(1).click(); await until(async () => (await list.locator('.notice-body').count()) === 0, 'closed again');
    await page.locator(`${WIN} .order input`).last().check(); ok('with no preview it opens under its line, and a second press closes it');
    // The edge.
    const tall = () => list.evaluate((e) => e.offsetHeight), was = await tall(), at = await strip.boundingBox(); await page.mouse.move(at.x + 60, at.y + 10); await page.mouse.down(); await page.mouse.move(at.x + 60, at.y - 40, { steps: 4 }); await page.mouse.up();
    assert.ok(Math.abs(await tall() - was - 50) <= 2, `${was} then ${await tall()}`); assert.equal(await open(), 'true'); const size = await page.locator(WIN).boundingBox(); assert.deepEqual([size.width, size.height], [frame.width, frame.height]);
    await strip.focus(); const now = await tall(); await page.keyboard.press('ArrowDown'); assert.ok(await tall() < now); ok('its edge draws it higher, with the mouse or the arrows, and the window keeps its size');
    // The corner still resizes the window.
    const corner = await foot.locator('> i').boundingBox(); await page.mouse.move(corner.x + 8, corner.y + 8); await page.mouse.down(); await page.mouse.move(corner.x + 8, corner.y - 22, { steps: 4 }); await page.mouse.up();
    assert.ok((await page.locator(WIN).boundingBox()).height < frame.height); ok('the corner of the window still resizes it');
  }

  // ── Closed ──
  await press(strip); await until(async () => (await open()) === 'false', 'closed'); assert.equal(await list.isVisible(), false);
  line(`/api/conferences/${C}/line`, { say: 'posts', last: Math.max(...posts[C].map((p) => p.n)), v: moved(C) }); await new Promise((go) => setTimeout(go, 500)); assert.equal(await open(), 'false');
  announce(C, 'One more', '', 0); news(); await until(async () => (await open()) === 'true', 'open again'); assert.equal((await subjects())[0], 'One more'); ok('a hand closes it, and it opens again for a new one alone');
  for (let i = 1; i < 6; i++) announce(C, `Number ${i}`, '', 0); news(); await until(async () => (await lines.count()) === 8, 'eight'); const all = foot.locator('.show-all'); assert.equal(await all.innerText(), 'Show All 8'); await press(all);
  await until(async () => list.evaluate((e) => e.offsetHeight > 60), 'more of them'); assert.ok((await foot.boundingBox()).height < frame.height * .5); ok('« Show All » draws it as high as it may go');

  // ── The operator ──
  // On a phone it is open since the tap above.
  const away = page.locator(`${WIN} [data-go=remove-notice]`); if (!await away.count()) await press(lines.filter({ hasText: 'A new room' })); await press(away); await page.locator('[role=alertdialog],[role=dialog],.ask').getByRole('button', { name: 'Remove', exact: true }).click();
  await until(async () => !(await subjects()).includes('A new room for the harbour'), 'it left'); assert.ok(two); ok('the operator removes one, after a question');
  if (wide) {
    await page.locator('[role=menubar] >> text=Bulletin Boards').click(); await page.getByRole('menuitem', { name: 'New Announcement…' }).click();
    const make = page.locator('[id^="w-new-announcement"]'); await make.locator('[data-go=create]').click();
    await make.getByText('An announcement needs a subject.').waitFor(); await make.locator('[name=subject]').fill('The tide table is here'); await make.locator('[name=body]').fill('In the files.'); await make.locator('[data-go=create]').click();
    await until(async () => (await subjects())[0] === 'The tide table is here', 'the new one'); assert.equal(await make.count(), 0);
    assert.equal(await lines.first().getAttribute('data-state'), 'read'); ok('the operator writes one from the Bulletin Boards menu');
  }
  await none();
  assert.equal((await foot.boundingBox())?.height ?? 0, before); ok('with the last one gone, the window is as before');
  page.off('request', hear); console.log(`${done.length} behaviours of the announcements\n  ${done.join('\n  ')}`);
};
