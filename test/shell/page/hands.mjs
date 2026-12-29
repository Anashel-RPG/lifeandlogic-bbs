// follows: proof
// What the checks of the page do with their hands and see with their eyes.
import { member, world } from './stage.mjs';

export const as = (look, settings = {}) => world(member({ look }), { look, ...settings });
export const boxOf = (page, key) => page.evaluate((k) => { const w = document.getElementById(`w-${k}`); return w && [w.offsetLeft, w.offsetTop, w.offsetWidth, w.offsetHeight]; }, key);
export const keysOf = (page) => page.evaluate(() => probe.windows().map((w) => w.key));
export const frontOf = (page) => page.evaluate(() => document.querySelector('.window.active')?.id.slice(2) ?? null);
export const focusOf = (page) => page.evaluate(() => { const n = document.activeElement, w = n.closest('.window');
  return n === w ? w.id : `${w?.id ?? n.parentElement?.id ?? ''} ${n.dataset.go ?? n.dataset.item ?? n.dataset.menu ?? n.name ?? n.tagName}`; });
// A person opens it: they pressed something before.
export const open = async (page, kind, given = {}) => { await page.keyboard.press('Shift'); await page.evaluate(([k, g]) => { probe.open(k, g); }, [kind, given]); await page.waitForTimeout(90); };
export const run = async (page, name) => { await page.evaluate((n) => { void probe.run(n); }, name); await page.waitForTimeout(60); };
export const drag = async (page, [x, y], [dx, dy]) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2); await page.mouse.move(x + dx, y + dy);
  await page.mouse.up(); };
/** A page that starts again answers nothing for a moment, so a question that fails is asked again until the time is over. */
export const until = async (what, ms = 15_000) => {
  for (const end = Date.now() + ms; ;) {
    let fault = null;
    try { if (await what()) return; } catch (e) { fault = e; }
    if (Date.now() > end) throw fault ?? new Error(`waited in vain for ${what}`);
    await new Promise((ok) => { setTimeout(ok, 50); });
  }
};
export const over = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
