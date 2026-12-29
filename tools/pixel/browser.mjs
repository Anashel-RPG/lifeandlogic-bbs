// follows: simple, proof
// One hidden and silent browser. Each picture has a profile of its own, empty, and a clock that does not move.
import { NOW, SIZE } from './model.mjs';

/**
 * No window, no sound, no graphics card. When a part of the page changes, the browser paints that part again in the tile that it has already, and the edge of the part moves the grey of a rounded
 * corner by one level. It paints whole tiles here, so the same page gives the same picture each time.
 */
export async function hidden() {
  const { chromium } = await import('playwright-core');
  return chromium.launch({
    channel: 'chrome', headless: true, ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--mute-audio', '--disable-gpu', '--disable-partial-raster', '--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--autoplay-policy=user-gesture-required'],
  });
}
/** A new profile. `more` changes the size, the touch or the wishes of the person. */
export async function profile(browser, more = {}) {
  const { now = NOW, ...own } = more;
  const context = await browser.newContext({
    viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1, locale: 'en-CA', timezoneId: 'America/Toronto', serviceWorkers: 'block', ignoreHTTPSErrors: true, ...own,
  });
  if (now !== null) await context.clock.setFixedTime(now);
  const page = await context.newPage(), said = [];
  page.setDefaultTimeout(90_000);
  page.on('pageerror', (e) => said.push(`error: ${e.message}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.location().url.endsWith('/favicon.ico')) said.push(`${m.type()}: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) said.push(`${r.status()}: ${r.url()}`); });
  return { page, said, close: () => context.close() };
}
/** Waits for the type, the pictures and the films of a page, then for two drawn frames. */
export async function settled(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    const once = (el, what) => new Promise((done) => { el.addEventListener(what, done, { once: true }); el.addEventListener('error', done, { once: true }); setTimeout(done, 8_000); });
    await Promise.all([...document.images].map((i) => i.complete || once(i, 'load')));
    // A player shows how much of its file it holds: on both sides, the whole file is there before the picture.
    const whole = (m) => m.error || (m.readyState === 4 && m.buffered.length > 0 && m.buffered.end(m.buffered.length - 1) >= m.duration - 0.2);
    await Promise.all([...document.querySelectorAll('video,audio')].map(async (m) => { m.preload = 'auto'; for (let i = 0; i < 100 && !whole(m); i++) await new Promise((done) => setTimeout(done,
      100)); }));
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    // The browser's own player fades its buttons in. No event says when it is done.
    if (document.querySelector('video,audio')) await new Promise((done) => setTimeout(done, 2_500));
    for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
  });
}
export const shoot = (page) => page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide', scale: 'css' });
