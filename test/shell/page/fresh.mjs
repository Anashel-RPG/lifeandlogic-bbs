// follows: proof, release
// A page that stayed open when the board changed, in a real browser. check.mjs runs these with the others.
import { strict as assert } from 'node:assert';
import { as, keysOf, open, until } from './hands.mjs';

const NEXT = '7-0000bbbb';
/** The browser says that the page is out of sight, or back. */
const see = (page, state) => page.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); }, state);
const buildOf = (page) => page.evaluate(() => document.querySelector('meta[name=release]').content);

export function freshChecks({ check, all }) {
  const visit = async (size) => { const one = await all.visit(as('stripes'), size); await one.page.clock.install();
    // The timers of the page follow the clock of the test from its first moment.
    await one.page.reload(); await one.ready(); return one; };
  const away = async (page, minutes) => { await see(page, 'hidden'); await page.clock.fastForward(minutes * 60_000); await see(page, 'visible'); };
  for (const [where, size] of [['on a phone', { width: 402, height: 874, touch: true }], ['on a computer', {}]]) check(`a page that stayed open takes the new board when the person comes back, ${where}`, async () => {
    const { page, w, faults, end, ready } = await visit(size);
    await open(page, 'mail'); const were = await keysOf(page);
    w.build = NEXT;
    await Promise.all([page.waitForEvent('load'), away(page, 30)]); await ready();
    assert.deepEqual([await buildOf(page), await keysOf(page), await page.locator('#notice').isVisible()], [NEXT, were, false]);
    // The page that came is the new one, so nothing loads any more.
    let loads = 0; page.on('load', () => { loads++; }); await away(page, 30); await page.waitForTimeout(400);
    assert.equal(loads, 0); assert.deepEqual(faults.filter((f) => !f.includes('404')), []);
    await end();
  });
  check('a page with words that somebody typed waits, and takes the new board once nothing would be lost', async () => {
    const { page, w, end, ready } = await visit({});
    await open(page, 'compose'); await page.fill('#w-compose [name=body]', 'The buoy is back.');
    w.build = NEXT; await away(page, 30); await page.waitForTimeout(400);
    assert.deepEqual([await buildOf(page), await page.inputValue('#w-compose [name=body]')], ['7-0000aaaa', 'The buoy is back.']);
    await page.fill('#w-compose [name=body]', '');
    await Promise.all([page.waitForEvent('load'), page.clock.runFor(180_000)]); await ready();
    await until(async () => (await buildOf(page)) === NEXT);
    await end();
  });
}
