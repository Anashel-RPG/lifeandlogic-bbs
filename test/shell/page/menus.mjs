// follows: proof
// The lit line of a menu, the keys that change the others, and the text that a person reads and copies. check.mjs runs these with the others.
import { strict as assert } from 'node:assert';
import { as, keysOf, open, run, until } from './hands.mjs';

export function menuChecks({ each, all }) {
  each('one line of a menu is lit: the one under the mouse, then the one that an arrow reaches, and Enter runs it', async (look) => {
    const { page, end } = await all.visit(as(look)), focus = () => page.evaluate(() => document.activeElement.dataset.go);
    const lit = () => page.evaluate(() => [...document.querySelectorAll('#menu .cmd')].filter((n) => getComputedStyle(n).backgroundColor !== 'rgba(0, 0, 0, 0)').map((n) => n.dataset.go));
    const over = async (name) => { const box = await page.locator(`#menu [data-go=${name}]`).boundingBox(); await page.mouse.move(box.x + 30, box.y + box.height / 2); };
    await page.focus('#w-desktop'); await page.keyboard.press('a'); await page.keyboard.press('Enter'); assert.deepEqual(await lit(), ['open'], 'the first line, by the keys');
    await over('files'); assert.deepEqual(await lit(), ['files']);
    await page.keyboard.press('ArrowDown'); assert.deepEqual([await lit(), await focus()], [['search'], 'search']);
    await over('mail'); assert.deepEqual(await lit(), ['mail']);
    await page.keyboard.press('Enter'); await until(async () => (await keysOf(page)).includes('mail')); assert.deepEqual(await keysOf(page), ['desktop', 'mail']);
    await end();
  });
  each('a key that only changes the others leaves a menu open, with its focus', async (look) => {
    const { page, end } = await all.visit(as(look)), menu = () => page.evaluate(() => [document.getElementById('menu').hidden, document.activeElement.dataset.go]);
    await page.focus('#w-desktop'); for (const key of ['a', 'Enter', 'ArrowDown']) await page.keyboard.press(key);
    const was = await menu(); assert.deepEqual(was, [false, 'desktop']);
    for (const key of ['Control', 'Alt', 'AltGraph', 'Meta', 'Shift']) { await page.keyboard.press(key); assert.deepEqual(await menu(), was, key); }
    await page.keyboard.press('Control+c'); assert.equal((await menu())[0], true, 'Ctrl with a letter is for the browser');
    await end();
  });
  each('the talk of a room can be selected and copied, by the mouse and by the menus', async (look) => {
    const { page, end } = await all.visit(as(look)), talk = '#w-talk .chatlog', field = '#w-talk [name=say]';
    // The clipboard is one for the whole browser, and other checks use it at the same moment.
    await page.evaluate(() => { probe.copied = []; navigator.clipboard.writeText = async (text) => { probe.copied.push(text); }; });
    const copied = async () => { await run(page, 'select'); await run(page, 'copy'); return page.evaluate(() => probe.copied.at(-1)); };
    await open(page, 'talk'); await page.locator(`${talk} [data-item="line:r:1"]`).click({ clickCount: 3 });
    assert.match(await page.evaluate(() => String(getSelection())), /The ferry is late\./);
    await page.focus(talk); assert.match(await copied(), /The ferry is late\.[^]*Good morning\./);
    await page.evaluate(() => { probe.copied = []; getSelection().removeAllRanges(); }); await page.focus(field);
    assert.match(await copied(), /The ferry is late\.[^]*Good morning\./, 'an empty field holds nothing to choose, and the talk does');
    await page.fill(field, 'Hello'); assert.equal(await copied(), 'Hello', 'in the field, the field');
    await end();
  });
  each('a press that comes alone opens a menu from the first moment of the page, and a question leaves only its own commands', async (look) => {
    const { page, end } = await all.visit(as(look)), closed = () => page.evaluate(() => document.getElementById('menu').hidden);
    // The tool of somebody who cannot press sends a click and nothing before it. This one comes 300 ms after the page began.
    await page.evaluate(() => { const e = new MouseEvent('click', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'timeStamp', { value: 300 });
      document.querySelector('[data-menu=Service]').dispatchEvent(e); });
    assert.equal(await closed(), false); await page.keyboard.press('Escape');
    const offered = () => page.evaluate(() => [...document.querySelectorAll('[data-menu]')].flatMap((head) => { head.click();
      return [...document.querySelectorAll('#menu .cmd:not([aria-disabled=true])')].map((line) => line.dataset.go); }));
    await open(page, 'mail'); const some = ['desktop', 'mail', 'compose', 'help', 'close'], here = await offered(); assert.deepEqual(some.filter((name) => here.includes(name)), some);
    await page.keyboard.press('Escape'); await open(page, 'question'); await page.focus('#w-question button'); const held = await offered();
    assert.deepEqual(held.filter((name) => !['select', 'copy'].includes(name)), ['close', 'move-window'], 'another window would open behind the question');
    await end();
  });
}
