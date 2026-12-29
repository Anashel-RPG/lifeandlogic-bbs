// follows: proof
// Where the focus is while windows and questions open. check.mjs runs these with the others.
import { strict as assert } from 'node:assert';
import { as, keysOf, focusOf, open, until } from './hands.mjs';

export function focusChecks({ check, each, all }) {
  each('no letter acts and no menu stays while a question is open or on its way', async (look) => {
    const { page, end } = await all.visit(as(look)), menus = () => page.evaluate(() => !document.getElementById('menu').hidden || Boolean(document.activeElement.dataset.menu));
    await open(page, 'mail'); await page.focus('#w-mail');
    await page.click('[data-menu=File]');
    assert.ok(await menus());
    await open(page, 'naming');
    assert.ok(!(await menus()), 'the menu closed');
    await page.keyboard.type('abmw');
    assert.ok(!(await menus()), 'on its way');
    assert.deepEqual(await keysOf(page), ['desktop', 'mail', 'naming']);
    await page.evaluate(() => probe.answer());
    await page.locator('#w-naming .content button').focus();
    await page.keyboard.type('abmw');
    assert.ok(!(await menus()), 'open');
    assert.deepEqual(await keysOf(page), ['desktop', 'mail', 'naming']);
    await page.keyboard.press('Escape');
    await page.focus('#w-mail'); await page.keyboard.press('b');
    assert.deepEqual(await keysOf(page), ['desktop', 'mail', 'board']);
    await end();
  });
  each('a menu that is open stays open, with the focus of the person, when the board has news of the desk', async (look) => {
    const { page, w, say, end } = await all.visit(as(look)), menu = () => page.evaluate(() => [!document.getElementById('menu').hidden, document.activeElement.closest('#menu')?.id,
      document.activeElement.dataset.go]);
    await open(page, 'mail'); await page.focus('#w-mail');
    for (const key of ['a', 'Enter', 'ArrowDown']) await page.keyboard.press(key);
    const was = await menu();
    assert.deepEqual(was.slice(0, 2), [true, 'menu']);
    w.asked.length = 0; say('/api/line', { say: 'desk' });
    await until(() => w.asked.includes('/api/hello')); await page.waitForTimeout(200);
    assert.deepEqual(await menu(), was);
    await end();
  });
  each('in a list and among the icons, the keys of the browser stay with the browser', async (look) => {
    const { page, end } = await all.visit(as(look)), kept = (keys) => page.evaluate((all) => all.filter(([key, how]) => !document.activeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, [`${how}Key`]: true }))).map((one) => one.join(' ')), keys);
    await open(page, 'mail');
    for (const place of ['#w-desktop [data-item]', '#w-mail [data-item^="letter:"]']) {
      await page.focus(place);
      assert.deepEqual(await kept([['PageDown', 'ctrl'], ['PageUp', 'ctrl'], ['PageDown', 'meta'], ['ArrowLeft', 'meta'], ['ArrowRight', 'meta'], ['a', 'ctrl'], ['f', 'ctrl']]), [], place);
    }
    assert.deepEqual(await kept([['ArrowDown', 'ctrl'], ['End', 'ctrl']]), ['ArrowDown ctrl', 'End ctrl'], 'in a list, Ctrl with an arrow moves the focus and leaves the choice');
    await end();
  });
  each('the page that opens gives the focus to the window, and the first Tab goes to its first control', async (look) => {
    const { page, end } = await all.visit(as(look)), first = () => page.evaluate(() => { const w = document.querySelector('.window.active'), n = document.activeElement;
      return [w.id, n === w, w.getAttribute('aria-label'), n === [...w.querySelectorAll('button,input,a[href],[tabindex]')].find((one) => one.tabIndex >= 0 && one.getClientRects().length)]; });
    assert.deepEqual(await first(), ['w-desktop', true, 'Life and Logic Desktop', false]);
    await page.keyboard.press('Tab');
    assert.deepEqual(await first(), ['w-desktop', false, 'Life and Logic Desktop', true]);
    await open(page, 'compose');
    assert.notEqual(await focusOf(page), 'w-compose', 'a window that the person opens has the focus inside');
    await end();
    // The window that an address opens has a field that asks for the focus. It waits for the first press too.
    const other = await all.visit(as(look), { path: '/#open=compose' });
    await other.page.waitForTimeout(200);
    assert.equal(await focusOf(other.page), 'w-compose');
    await other.page.keyboard.press('Tab');
    assert.notEqual(await focusOf(other.page), 'w-compose');
    await other.end();
  });
  check('a window that opens has the focus in the task that draws it, even before the font is there', async () => {
    const { page, end } = await all.visit(as('office'));
    await page.evaluate(() => Object.defineProperty(document.fonts, 'ready', { value: new Promise(() => {}) }));
    await open(page, 'naming');
    const name = await page.evaluate(async () => { probe.answer(); await new Promise((ok) => setTimeout(ok, 0)); return document.activeElement.name; });
    assert.equal(name, 'name');
    await page.keyboard.type('Tide');
    assert.equal(await page.inputValue('#w-naming [name=name]'), 'Tide');
    await end();
  });
  each('the window that the Tab key enters comes to the front', async (look) => {
    const { page, end } = await all.visit(as(look)), seen = new Set();
    await open(page, 'mail'); await open(page, 'compose');
    for (const key of ['Shift+Tab', 'Tab']) {
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press(key);
        const [here, front] = await page.evaluate(() => [document.activeElement.closest('.window')?.id, document.querySelector('.window.active')?.id]);
        if (here) { assert.equal(front, here, `${key} ${i + 1}`); seen.add(here); }
      }
    }
    assert.ok(seen.has('w-compose') && seen.has('w-mail'), `the Tab key went from one window to another: ${[...seen]}`);
    await end();
  });
}
