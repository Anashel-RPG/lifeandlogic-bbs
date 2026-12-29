// follows: proof
// What a person does with the windows, the menus and the keys, in the three looks, on a computer and on a phone.
//   node test/shell/page/check.mjs [words of a name]
import { strict as assert } from 'node:assert';
import { fingerChecks } from './finger.mjs'; import { focusChecks } from './focus.mjs'; import { freshChecks } from './fresh.mjs'; import { leavingChecks } from './leaving.mjs'; import { menuChecks } from './menus.mjs';
import { as, boxOf, keysOf, frontOf, focusOf, open, run, drag, until, over } from './hands.mjs';
import { member, stage, world } from './stage.mjs';

const LOOKS = ['stripes', 'office', 'early'], all = await stage(), only = process.argv.slice(2).join(' '), checks = [];
const check = (name, run) => { if (name.includes(only)) checks.push([name, run]); };
const each = (name, run) => { for (const look of LOOKS) check(`${name} (${look})`, () => run(look)); };

each('a window moves, grows and comes to the front by the mouse', async (look) => {
  const { page, faults, end } = await all.visit(as(look));
  await open(page, 'mail');
  const [x, y, wide, high] = await boxOf(page, 'mail');
  await drag(page, [x + 120, y + 12], [60, 40]);
  assert.deepEqual(await boxOf(page, 'mail'), [x + 60, y + 40, wide, high]);
  await drag(page, [x + 60 + wide - 14, y + 40 + high - 14], [30, 20]);
  assert.deepEqual(await boxOf(page, 'mail'), [x + 60, y + 40, wide + 30, high + 20]);
  await drag(page, [x + 180, y + 52], [-3000, -3000]);
  assert.deepEqual((await boxOf(page, 'mail')).slice(0, 2), [0, 25]);
  await page.mouse.click(60, 545);
  assert.equal(await frontOf(page), 'desktop');
  assert.deepEqual(faults.filter((f) => !f.includes('404')), []);
  await end();
});
each('a reload brings back the windows with their place, their size and their zoom', async (look) => {
  const { page, w, end } = await all.visit(as(look));
  await open(page, 'mail'); await open(page, 'read', { id: '3' }); await open(page, 'help');
  const [x, y] = await boxOf(page, 'read');
  await run(page, 'cycle'); await run(page, 'cycle'); await run(page, 'cycle');
  await drag(page, [x + 250, y + 12], [35, 25]);
  await open(page, 'help'); await run(page, 'zoom');
  const was = { keys: await keysOf(page), read: await boxOf(page, 'read'), help: await boxOf(page, 'help') };
  await until(() => w.puts > 0);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor();
  assert.deepEqual({ keys: await keysOf(page), read: await boxOf(page, 'read'), help: await boxOf(page, 'help') }, was);
  assert.equal(await page.locator('#w-help.zoomed').count(), 1);
  assert.ok(Object.keys(w.layouts).includes(`${look}-wide`));
  await end();
});
check('a reload before the group left loses no place, and a hundred moves make few requests', async () => {
  const { page, w, end } = await all.visit(as('stripes'));
  await open(page, 'mail'); const [first] = await boxOf(page, 'mail');
  for (let i = 0; i < 100; i++) await page.evaluate((n) => { const w = document.querySelector('#w-mail .title'), box = w.getBoundingClientRect(),
    at = (type, x) => w.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, button: 0, clientX: x, clientY: box.y + 9 }));
    try { at('pointerdown', box.x + 60); at('pointermove', box.x + 64); at('pointerup', box.x + 64); } catch { /* the capture of an invented pointer */ } }, i);
  const [x, y] = await boxOf(page, 'mail'); assert.notEqual(x, first, 'the hundred moves moved the window'); await drag(page, [x + 120, y + 12], [-40, 40]);
  const was = await boxOf(page, 'mail');
  await page.reload(); await page.locator('#stage[data-ready]').waitFor();
  assert.deepEqual(await boxOf(page, 'mail'), was);
  assert.ok(w.puts < 8, `${w.puts} requests`);
  await end();
});
check('with « remember » off, each window opens at its first place', async () => {
  const { page, w, end } = await all.visit(as('stripes', { remember: false }));
  await open(page, 'mail');
  const [x, y, wide, high] = await boxOf(page, 'mail');
  await drag(page, [x + 120, y + 12], [60, 40]);
  await until(() => w.puts > 0);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor();
  assert.deepEqual(await keysOf(page), ['desktop', 'mail']);
  assert.deepEqual(await boxOf(page, 'mail'), [x, y, wide, high]);
  await end();
});
each('tile puts no window over another one, and restore gives the first places back', async (look) => {
  const { page, end } = await all.visit(as(look));
  const first = await boxOf(page, 'desktop');
  for (const kind of ['mail', 'help', 'board']) await open(page, kind);
  await run(page, 'tile');
  const boxes = await Promise.all(['desktop', 'mail', 'help', 'board'].map((k) => boxOf(page, k)));
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(!over(a, b), `${a} over ${b}`);
  await run(page, 'stack');
  assert.equal(new Set((await Promise.all(['desktop', 'mail', 'help', 'board'].map((k) => boxOf(page, k)))).map(String)).size, 4);
  await run(page, 'restore-positions');
  assert.deepEqual(await boxOf(page, 'desktop'), first);
  await end();
});
check('each look has its own controls: roll up, minimize, zoom', async () => {
  const stripes = await all.visit(as('stripes'));
  await open(stripes.page, 'mail');
  await stripes.page.click('#w-mail [data-go=shade]');
  assert.ok((await boxOf(stripes.page, 'mail'))[3] < 40);
  assert.equal(await stripes.page.locator('[data-go=min]').count(), 0);
  await stripes.page.click('#w-mail [data-go=shade]');
  await stripes.page.dblclick('#w-mail .title', { position: { x: 120, y: 9 } });
  assert.equal(await stripes.page.locator('#w-mail.shaded').count(), 1);
  await stripes.end();
  for (const look of ['office', 'early']) {
    const { page, end } = await all.visit(as(look));
    await open(page, 'mail'); await open(page, 'help');
    const was = await boxOf(page, 'help');
    await page.click('#w-help [data-go=min]'); await page.click('#w-mail [data-go=min]');
    const small = [await boxOf(page, 'help'), await boxOf(page, 'mail')];
    assert.ok(!over(...small) && small.every((b) => b[2] === 240 && b[1] > 700), String(small));
    assert.equal(await frontOf(page), 'desktop');
    await page.click('#w-help .title b');
    assert.deepEqual(await boxOf(page, 'help'), was);
    assert.equal(await frontOf(page), 'help');
    await end();
  }
});
each('a small window opens whole again from its item, and a zoomed one fills the board and stays so', async (look) => {
  const { page, w, end } = await all.visit(as(look)), down = look === 'stripes' ? 'shade' : 'min';
  await open(page, 'mail');
  const first = await boxOf(page, 'mail');
  await run(page, down);
  assert.ok((await boxOf(page, 'mail'))[3] <= 32);
  assert.match(await page.locator('#w-mail .title').innerText(), /mail/i);
  await page.dblclick('#w-desktop [data-item="desk:mail"]');
  await until(async () => String(await boxOf(page, 'mail')) === String(first));
  await run(page, 'zoom');
  const big = await boxOf(page, 'mail'), board = await page.evaluate(() => { const b = document.getElementById('windows').getBoundingClientRect(); return [b.width, b.height]; });
  assert.ok(big[2] >= board[0] - 4 && big[3] >= board[1] * 0.85, String([big, board]));
  await until(() => w.puts > 0);
  await page.waitForTimeout(900);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor();
  assert.deepEqual(await boxOf(page, 'mail'), big);
  await run(page, 'zoom');
  assert.deepEqual(await boxOf(page, 'mail'), first);
  await end();
});
each('each line of the menus that is not dimmed changes something or says something', async (look) => {
  const { page, end } = await all.visit(as(look));
  const sight = () => page.evaluate(() => JSON.stringify([[...document.querySelectorAll('.window')].map((n) => [n.id, n.className, n.style.cssText, n.innerText]),
    document.getElementById('stage').className,
    document.getElementById('say').textContent, document.querySelectorAll('.selected,[aria-pressed=true],[aria-selected=true]').length,
    document.activeElement.outerHTML.slice(0, 200), String(getSelection()).length]));
  const lines = async () => { const got = [];
    for (const heading of await page.locator('[data-menu]').all()) { await heading.click();
    got.push(...await page.evaluate(() =>
      [...document.querySelectorAll('#menu [data-go]')].filter((n) => n.getAttribute('aria-disabled') !== 'true').map((n) => n.dataset.go))); await heading.click(); } return got; };
  const dead = [], names = (await open(page, 'mail'), new Set(await lines()));
  for (const name of names) {
    if (['sign-out', 'letter-keys'].includes(name)) continue;
    if (!(await keysOf(page)).includes('mail')) await open(page, 'mail');
    const was = await sight();
    await run(page, name); await page.waitForTimeout(120);
    if (await sight() === was) dead.push(name);
    await page.keyboard.press('Escape');
  }
  assert.ok(names.size > 12, String([...names]));
  assert.deepEqual(dead, []);
  await end();
});
each('a word of a line reaches only the window that wants it', async (look) => {
  const { page, end } = await all.visit(as(look));
  await open(page, 'mail'); await open(page, 'board');
  await page.evaluate(() => { probe.heard.length = 0; probe.tell('mail'); });
  await page.waitForTimeout(60);
  // The line that has just opened may say « board » at the same moment. That word is for the other window.
  const heard = await page.evaluate(() => probe.heard.filter((word) => word !== 'the board heard board'));
  assert.deepEqual(heard, ['mail']);
  await end();
});
check('a text that was typed comes back after a new release, and the page waits for a yes', async () => {
  const { page, end } = await all.visit(as('office'));
  await open(page, 'compose');
  await page.fill('#w-compose [name=body]', 'The buoy is back.'); await page.fill('#w-compose [name=subject]', 'Buoy');
  await page.evaluate(() => probe.tell('release'));
  await page.locator('#notice button').first().waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.inputValue('#w-compose [name=body]'), 'The buoy is back.');
  await Promise.all([page.waitForEvent('load'), page.locator('#notice button').first().click()]);
  await page.locator('#stage[data-ready]').waitFor();
  assert.deepEqual(await keysOf(page), ['desktop', 'compose']);
  assert.equal(await page.inputValue('#w-compose [name=body]'), 'The buoy is back.');
  assert.equal(await page.inputValue('#w-compose [name=subject]'), 'Buoy');
  await end();
});
check('a change of look keeps the windows, the nodes and the draft', async () => {
  const { page, end } = await all.visit(as('stripes'));
  for (const kind of ['mail', 'board', 'compose']) await open(page, kind);
  await page.fill('#w-compose [name=body]', 'Half a sentence');
  await page.evaluate(() => { document.querySelector('#w-compose [name=body]').mine = true; });
  for (const look of ['office', 'early', 'stripes']) {
    await page.evaluate((l) => probe.changeSettings({ look: l }), look);
    assert.ok(await page.evaluate((l) => document.getElementById('stage').classList.contains(l) && document.getElementById('stage').classList.length === 1, look));
    assert.deepEqual(await keysOf(page), ['desktop', 'mail', 'board', 'compose']);
    assert.equal(await page.inputValue('#w-compose [name=body]'), 'Half a sentence');
    assert.ok(await page.evaluate(() => document.querySelector('#w-compose [name=body]').mine));
    assert.equal(await page.locator('#palette').count(), look === 'early' ? 1 : 0);
  }
  await end();
});
each('on a phone, one screen at a time, no sideways scroll, targets of 44 px, and a way back', async (look) => {
  const { page, end } = await all.visit(as(look), { width: 375, height: 812, touch: true });
  assert.equal(await page.locator('.back').isVisible(), false);
  await open(page, 'mail'); await open(page, 'read', { id: '1' });
  assert.equal(await page.locator('.window:visible').count(), 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375 && document.getElementById('stage').scrollWidth <= 375));
  await page.tap('.more');
  const small = await page.evaluate(() => [...document.querySelectorAll('#menu .cmd,.back,.more,.toolbar .tool')]
    .filter((n) => n.checkVisibility({ visibilityProperty: true })).map((n) => { const b = n.getBoundingClientRect(), ring = getComputedStyle(n, '::after');
      // The two buttons of the bar are small, and a ring around them that nobody sees answers to the finger.
      return [n.textContent || n.ariaLabel, Math.round(Math.max(b.width, Number.parseFloat(ring.width) || 0)), Math.round(Math.max(b.height, Number.parseFloat(ring.height) || 0))]; })
    .filter(([, w, h]) => w < 44 || h < 44));
  assert.deepEqual(small, []);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#menu').isVisible(), false);
  await page.tap('.back');
  assert.equal(await frontOf(page), 'mail');
  await page.tap('.back');
  assert.equal(await frontOf(page), 'desktop');
  assert.equal(await page.locator('#palette').count(), 0);
  await end();
});
check('the keyboard of a phone leaves Send in view', async () => {
  const { page, end } = await all.visit(as('stripes'), { width: 375, height: 812, touch: true });
  await open(page, 'compose');
  await page.setViewportSize({ width: 375, height: 460 });
  await page.waitForTimeout(150);
  const send = await page.locator('#w-compose [data-go=send]').boundingBox();
  assert.ok(send && send.y + send.height <= 460, JSON.stringify(send));
  await end();
});
check('a screen that grows from a phone to a computer keeps its windows', async () => {
  const { page, end } = await all.visit(as('office'));
  await open(page, 'mail');
  const was = await boxOf(page, 'mail');
  await page.setViewportSize({ width: 375, height: 812 }); await page.waitForTimeout(100);
  assert.equal(await page.locator('.window:visible').count(), 1);
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(100);
  assert.deepEqual(await boxOf(page, 'mail'), was);
  assert.ok(await page.evaluate(() => !document.querySelector('.window[inert]')));
  await end();
});
each('a window moves and grows by the arrow keys, Enter keeps and Escape gives back', async (look) => {
  const { page, end } = await all.visit(as(look));
  await open(page, 'mail');
  const [x, y, wide, high] = await boxOf(page, 'mail');
  await run(page, 'move-window');
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  assert.deepEqual(await boxOf(page, 'mail'), [x + 20, y + 10, wide, high]);
  await page.keyboard.press('Escape');
  assert.deepEqual(await boxOf(page, 'mail'), [x, y, wide, high]);
  assert.equal(await frontOf(page), 'mail');
  await run(page, 'size-window');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Enter');
  assert.deepEqual(await boxOf(page, 'mail'), [x, y, wide + 10, high + 40]);
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await boxOf(page, 'mail'), [x, y, wide + 10, high + 40]);
  await end();
});
each('the focus enters a new window and returns where it came from', async (look) => {
  const { page, end } = await all.visit(as(look));
  await page.focus('[data-item="desk:help"]');
  await page.keyboard.press('Enter');
  await until(async () => (await focusOf(page)) === 'w-help');
  await page.keyboard.press('Escape');
  assert.equal(await focusOf(page), 'w-desktop desk:help');
  await page.keyboard.press('Escape');
  assert.deepEqual(await keysOf(page), ['desktop']);
  await end();
});
each('the menus work with the keys alone', async (look) => {
  const { page, end } = await all.visit(as(look));
  await page.focus('[data-item="desk:mail"]');
  await page.keyboard.press('a');
  assert.match(await focusOf(page), /menubar File/);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('[data-menu=Message]').getAttribute('aria-expanded'), 'true');
  assert.match(await focusOf(page), /menu compose/);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#menu').getAttribute('aria-label'), 'Bulletin Boards');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Escape');
  assert.deepEqual([await focusOf(page), await page.locator('#menu').isVisible()], ['w-desktop desk:mail', false], 'one Escape closes the menu and gives the focus back');
  await page.keyboard.press('a'); assert.match(await focusOf(page), /menubar Message/, 'the key of the menus goes back to the last one');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await until(async () => (await keysOf(page)).includes('compose'));
  assert.equal(await focusOf(page), 'w-compose to');
  await page.keyboard.press('Escape');
  await until(async () => (await focusOf(page)) === 'w-desktop desk:mail');
  await page.keyboard.press('a'); await page.keyboard.press('Escape');
  assert.equal(await focusOf(page), 'w-desktop desk:mail');
  await end();
});
each('every control of the shell has a name and a role, and the menus say their state', async (look) => {
  const { page, end } = await all.visit(as(look));
  await open(page, 'mail');
  await page.click('[data-menu=Edit]');
  assert.equal(await page.locator('#menu [data-go=copy]').getAttribute('aria-disabled'), 'true');
  const bare = await page.evaluate(() => [...document.querySelectorAll('#stage button,#stage [role=separator]')].filter((n) => !(n.ariaLabel || n.textContent.trim())).map((n) => n.outerHTML));
  assert.deepEqual(bare, []);
  assert.equal(await page.locator('#w-mail .divider').getAttribute('role'), 'separator');
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.window')].every((w) => w.ariaLabel)));
  await end();
});
check('the height of the icons changes by the mouse and by the keys, and comes back', async () => {
  const { page, w, end } = await all.visit(as('stripes'));
  await open(page, 'mail');
  const height = () => page.evaluate(() => document.querySelector('#w-mail .grid').offsetHeight), was = await height(), at = await page.locator('#w-mail .divider').boundingBox();
  await drag(page, [at.x + 80, at.y + 2], [0, 30]);
  assert.equal(await height(), was + 30);
  await page.focus('#w-mail .divider'); await page.keyboard.press('ArrowUp');
  assert.equal(await height(), was + 20);
  await until(() => w.puts > 0); await page.waitForTimeout(1_400);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor();
  assert.equal(await height(), was + 20);
  await end();
});
check('a letter acts only outside a field, with no Ctrl, and can be switched off', async () => {
  const { page, end } = await all.visit(as('office'));
  await page.focus('#w-desktop'); await page.keyboard.press('b');
  assert.deepEqual(await keysOf(page), ['desktop', 'board']);
  await page.keyboard.press('Control+m'); await page.keyboard.press('Alt+m');
  assert.deepEqual(await keysOf(page), ['desktop', 'board']);
  await open(page, 'compose'); await page.focus('#w-compose [name=subject]'); await page.keyboard.type('mhl');
  assert.equal(await page.inputValue('#w-compose [name=subject]'), 'mhl');
  assert.deepEqual(await keysOf(page), ['desktop', 'board', 'compose']);
  await run(page, 'letter-keys'); await page.focus('#w-board'); await page.keyboard.press('m');
  assert.ok(!(await keysOf(page)).includes('mail'));
  await page.click('[data-menu=File]');
  assert.equal(await page.locator('#menu .shortcut').count(), 0);
  await end();
});
each('press, slide and release runs the command', async (look) => {
  const { page, end } = await all.visit(as(look));
  const from = await page.locator('[data-menu=File]').boundingBox(), over = await page.locator('[data-menu=Help]').boundingBox();
  await page.mouse.move(from.x + 8, from.y + 8); await page.mouse.down();
  await page.mouse.move(over.x + 8, over.y + 8, { steps: 4 });
  const row = await page.locator('#menu [data-go=help]').boundingBox();
  await page.mouse.move(row.x + 20, row.y + 8, { steps: 3 }); await page.mouse.up();
  await until(async () => (await keysOf(page)).includes('help'));
  assert.equal(await page.locator('#menu').isVisible(), false);
  await page.click('[data-menu=File]'); await page.click('[data-menu=File]');
  assert.equal(await page.locator('#menu').isVisible(), false);
  await end();
});
check('on a tablet, a long menu stays under the bar, so that a press never falls on a command', async () => {
  const { page, end } = await all.visit(as('office'), { width: 1000, height: 600, touch: true });
  for (const heading of await page.locator('[data-menu]').all()) {
    await heading.click();
    const [bar, menu] = await page.evaluate(() => ['menubar', 'menu'].map((id) => { const b = document.getElementById(id).getBoundingClientRect(); return [b.top, b.bottom]; }));
    assert.ok(menu[0] >= bar[1] - 2 && menu[1] <= 600, String([bar, menu]));
    await heading.click();
  }
  assert.deepEqual(await keysOf(page), ['desktop']);
  await end();
});
check('the word « Offline » shows while the board cannot be reached, and goes when it is back', async () => {
  for (const [width, height] of [[1280, 800], [375, 812]]) {
    const { page, end } = await all.visit(as('early'), { width, height, touch: width < 700 });
    await page.context().setOffline(true);
    await page.locator('[data-state~=offline]').waitFor();
    assert.match(await page.locator('[data-state~=offline]').textContent(), /offline/i);
    await page.context().setOffline(false);
    await page.locator('[data-state~=offline]').waitFor({ state: 'detached', timeout: 15_000 });
    await end();
  }
});
check('a new letter is read aloud with its subject, and the focus stays', async () => {
  const { page, w, say, end } = await all.visit(as('stripes'));
  await page.focus('[data-item="desk:help"]');
  w.unread = 3;
  say('/api/line', { say: 'mail', unread: 3 });
  await until(async () => /Tide at six/.test(await page.locator('#say').textContent()));
  assert.equal(await focusOf(page), 'w-desktop desk:help');
  await end();
});
each('an unavailable command does nothing, and Copy takes the chosen text', async (look) => {
  const { page, end } = await all.visit(as(look));
  await open(page, 'read', { id: '2' });
  await page.click('[data-menu=Message]'); await page.locator('#menu [data-go=reply]').click({ force: true });
  assert.deepEqual(await keysOf(page), ['desktop', 'read']);
  await page.keyboard.press('Escape');
  await page.click('[data-menu=Edit]'); await page.click('#menu [data-go=select]');
  await page.click('[data-menu=Edit]'); await page.click('#menu [data-go=copy]');
  await until(async () => (await page.evaluate(() => navigator.clipboard.readText())).includes('The tide turns at six.'));
  await end();
});
each('the right button and the long press choose the row, and hold only commands of the bar', async (look) => {
  const { page, end } = await all.visit(as(look), { width: 1000, height: 800, touch: true });
  await open(page, 'mail');
  const row = page.locator('[data-item="letter:3"]');
  await row.scrollIntoViewIfNeeded();
  const at = await row.boundingBox();
  await row.click({ button: 'right' });
  assert.equal(await page.locator('#menu').isVisible(), true, 'the right button opens the menu');
  assert.match(await row.getAttribute('class'), /selected/);
  await page.keyboard.press('Escape');
  if (look === 'stripes') {
    await page.evaluate(([x, y]) => { const n = document.elementFromPoint(x, y); n.dispatchEvent(new PointerEvent('pointerdown',
      { bubbles: true, isPrimary: true, pointerId: 5, pointerType: 'touch', clientX: x, clientY: y })); }, [at.x + 90, at.y + 9]);
    await page.waitForTimeout(650);
  } else await row.click({ button: 'right' });
  assert.equal(await page.locator('#menu').isVisible(), true);
  assert.match(await row.getAttribute('class'), /selected/);
  const names = await page.evaluate(() => [...document.querySelectorAll('#menu .cmd')].map((n) => n.dataset.go));
  await page.keyboard.press('Escape');
  const inBar = new Set();
  for (const heading of await page.locator('[data-menu]').all()) { await heading.click();
    for (const n of await page.evaluate(() => [...document.querySelectorAll('#menu .cmd')].map((r) => r.dataset.go))) inBar.add(n); await heading.click(); }
  assert.deepEqual(names.filter((n) => !inBar.has(n)), []);
  await end();
});
check('the palette of Early moves, stays, and is absent elsewhere', async () => {
  const { page, w, end } = await all.visit(as('early'));
  const grip = await page.locator('#palette .grip').boundingBox();
  await drag(page, [grip.x + 20, grip.y + 5], [-300, 200]);
  await page.focus('#palette .grip'); await page.keyboard.press('ArrowLeft');
  const was = await page.locator('#palette').boundingBox();
  assert.ok(Math.abs(was.x - (grip.x - 300)) < 25);
  await until(() => w.puts > 0); await page.waitForTimeout(1_400);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor();
  assert.deepEqual(await page.locator('#palette').boundingBox(), was);
  await page.click('#palette [data-go=mail]');
  assert.ok((await keysOf(page)).includes('mail'));
  await end();
  const out = await all.visit(world(null)); await out.page.evaluate(() => probe.changeSettings({ look: 'early' }));
  assert.equal(await out.page.locator('#palette').count(), 0);
  await out.end();
});
check('a visitor who presses Reply signs in and comes back to the same post', async () => {
  const { page, end } = await all.visit(world(null), { path: '/c/c-1/41' });
  assert.deepEqual(await keysOf(page), ['post']);
  await page.click('#w-post [data-go=reply]');
  await page.locator('#w-login').waitFor();
  assert.equal(await page.locator('#w-login .note').textContent(), '/c/c-1/41');
  await end();
  const back = await all.visit(as('stripes'), { path: '/c/c-1/41' });
  assert.equal(await frontOf(back.page), 'post');
  await back.end();
});
check('the notice of the end says how many messages had not left the device', async () => {
  for (const [n, words] of [[1, /One message had not left this device, and it was removed\./], [3, /3 messages had not left this device, and they were removed\./]]) {
    const { page, w, say, end } = await all.visit(as('office'));
    await page.evaluate(async (many) => { for (let i = 1; i <= many; i++) await probe.keepWaiting({ id: `w-${i}`, at: i }); }, n);
    w.me = null;
    say('/api/line', { say: 'over', why: 'signed-out' });
    await until(() => page.locator('#notice').isVisible());
    assert.match(await page.locator('#notice').textContent(), words);
    await end();
  }
});
check('a link that is opening keeps its window when the session before it ends', async () => {
  const { page, w, say, end } = await all.visit(as('office'), { path: '/sign-in#a-link' });
  await open(page, 'mail'); await page.evaluate(() => { document.getElementById('w-login').dataset.first = 'yes'; });
  w.me = null;
  say('/api/line', { say: 'over', why: 'signed-out' });
  await until(async () => !(await keysOf(page)).includes('mail'));
  await page.locator('#stage[data-ready]').waitFor();
  assert.equal(await frontOf(page), 'login');
  assert.equal(await page.locator('#w-login').getAttribute('data-first'), 'yes', 'the same window');
  assert.ok(!(await keysOf(page)).includes('desktop'));
  assert.equal(await page.locator('#notice').isVisible(), false);
  await end();
});
check('a browser that signs in again keeps its windows and says nothing', async () => {
  const { page, w, say, end } = await all.visit(as('office'));
  await open(page, 'mail');
  w.me = member({ look: 'office', session: 's-2' });
  say('/api/line', { say: 'over', why: 'again' });
  await page.waitForTimeout(500);
  assert.deepEqual(await keysOf(page), ['desktop', 'mail']);
  assert.equal(await page.locator('#notice').isVisible(), false);
  await end();
});
each('a suspension shows its reason at once, and the end of it brings the Desktop back', async (look) => {
  const { page, w, say, end } = await all.visit(as(look)), why = 'Three reports <b>';
  // As the real board: every session is over, so `me` is null, and the word of the line is the only one that holds the reason.
  const suspend = async () => { await open(page, 'mail'); w.me = null; say('/api/line', { say: 'over', why: 'suspended', suspended: { why, until: null } });
    await page.locator('#w-suspended').waitFor(); };
  const reads = async () => { assert.deepEqual(await keysOf(page), ['suspended']); assert.ok((await page.locator('#w-suspended').textContent()).includes(why));
    assert.equal(await page.locator('#notice').isVisible(), false, 'the page says « signed out »'); };
  // The line that closes makes the page ask who is here. The board answers « nobody », and the reason stays.
  await suspend(); await reads(); await page.evaluate(() => probe.askHello()); await reads();
  assert.ok(!(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).includes('Three reports'), 'the reason is kept on this device');
  await run(page, 'sign-out'); await page.locator('#w-splash').waitFor(); assert.deepEqual(await keysOf(page), ['splash']);
  w.me = member({ look }); await page.evaluate(() => probe.askHello()); await page.locator('#w-desktop').waitFor();
  await suspend(); await page.reload(); await page.locator('#stage[data-ready]').waitFor(); assert.deepEqual(await keysOf(page), ['splash']);
  await end();
});
check('the copy of the account asks a suspended person for the sign-in, which brings them back to it', async () => {
  const { page, w, say, end } = await all.visit(as('office'));
  w.me = null; say('/api/line', { say: 'over', why: 'suspended', suspended: { why: 'x', until: null } }); await page.locator('#w-suspended').waitFor();
  await run(page, 'export'); assert.equal(await frontOf(page), 'login'); assert.equal(await page.locator('#w-login .note').textContent(), '/#open=export');
  await run(page, 'mail'); assert.deepEqual(await keysOf(page), ['suspended', 'login']); await end();
  for (const [path, keys] of [['/#open=export', ['suspended', 'export']], ['/#open=mail', ['suspended']]]) {
    const back = await all.visit(world(member({ standing: 'suspended', suspended: { why: 'x', until: null } })), { path }); assert.deepEqual(await keysOf(back.page), keys); await back.end();
  }
});
for (const touch of [false, true]) each(`the notice of the operator shows at once, hides the title of no window, and closes for good${touch ? ', on a tablet' : ''}`, async (look) => {
  const { page, w, say, end } = await all.visit(as(look), { width: 1000, height: 800, touch }), both = async () => [await boxOf(page, 'desktop'), await boxOf(page, 'mail')];
  await open(page, 'mail'); const [x, y] = await boxOf(page, 'mail'); await drag(page, [x + 200, y + 12], [0, -700]); const was = await both();
  w.notice = { id: 'n-1', text: 'The board rests at midnight.', at: 1 }; say('/api/lobby', { say: 'notice' });
  await until(async () => /rests at midnight/.test(await page.locator('#notice').textContent()));
  const [bar, words] = await page.evaluate(() => ['menubar', 'notice'].map((id) => { const { top, bottom } = document.getElementById(id).getBoundingClientRect(); return { top, bottom }; }));
  assert.ok(words.top > bar.bottom - 2 && was[1][1] < words.bottom); assert.deepEqual((await both()).map(([, top]) => top >= Math.floor(words.bottom)), [true, true]);
  await page.click('#notice button'); assert.equal(await page.locator('#notice').isVisible(), false); assert.deepEqual(await both(), was);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor(); assert.equal(await page.locator('#notice').isVisible(), false);
  await end();
});
check('a window that holds a text asks before it closes, and « Go back » keeps it', async () => {
  const { page, end } = await all.visit(as('early'));
  await open(page, 'compose'); await page.fill('#w-compose [name=body]', 'x');
  await run(page, 'close'); await page.click('dialog [data-choice=stay]');
  assert.ok((await keysOf(page)).includes('compose'));
  await run(page, 'close'); await page.click('dialog [data-choice=keep]');
  await until(async () => !(await keysOf(page)).includes('compose'));
  await end();
});
focusChecks({ check, each, all }); freshChecks({ check, all }); fingerChecks({ each, all }); leavingChecks({ check, each, all }); menuChecks({ each, all });
check('a question holds the board until it is answered', async () => {
  const { page, end } = await all.visit(as('office'));
  await open(page, 'mail'); await open(page, 'question');
  assert.ok(await page.evaluate(() => document.getElementById('w-mail').inert));
  await page.focus('#w-question button'); await run(page, 'mail');
  assert.equal(await frontOf(page), 'question');
  await page.keyboard.press('Escape');
  assert.equal(await frontOf(page), 'mail');
  assert.equal(await page.locator('.veil').count(), 0);
  await end();
});
check('a window is measured once its list is there, and one that scrolls keeps its first size', async () => {
  const { page, end } = await all.visit(as('office'));
  await open(page, 'late');
  await page.waitForTimeout(700);
  assert.deepEqual((await boxOf(page, 'late')).slice(2), [500, 300]);
  await end();
});
check('a window that closes while it asks again leaves no fault, and a real fault is still reported', async () => {
  const { page, faults, end } = await all.visit(as('stripes')), said = () => faults.filter((f) => f.startsWith('page:'));
  await open(page, 'asking');
  await page.evaluate(() => { probe.tell('blocked'); });
  await until(() => page.evaluate(() => probe.heard.includes('asking heard blocked')));
  await page.keyboard.press('Escape');
  await until(async () => !(await keysOf(page)).includes('asking'));
  await page.waitForTimeout(100);
  assert.deepEqual(said(), []);
  await open(page, 'asking');
  await page.evaluate(() => { probe.tell('dates'); });
  await until(() => said().length > 0);
  assert.match(said()[0], /a real fault/);
  await end();
});
check('a window that fails says so and closes', async () => {
  const { page, end } = await all.visit(as('stripes'));
  await open(page, 'broken');
  assert.match(await page.locator('#w-broken .status').textContent(), /could not open/);
  await page.keyboard.press('Escape');
  assert.ok(!(await keysOf(page)).includes('broken'));
  await end();
});
check('a member finds no window of the operator, and the operator does', async () => {
  const one = await all.visit(as('stripes'));
  await open(one.page, 'console');
  assert.deepEqual(await keysOf(one.page), ['desktop']);
  await one.end();
  const two = await all.visit(world(member({ operator: true })));
  await two.page.click('[data-menu=Service]'); await two.page.click('#menu [data-go=console]');
  assert.ok((await keysOf(two.page)).includes('console'));
  await two.end();
});
check('a visitor sees the first page, a new member the choice of a name', async () => {
  const one = await all.visit(world(null));
  assert.deepEqual(await keysOf(one.page), ['splash']);
  await run(one.page, 'close');
  assert.equal(await frontOf(one.page), 'login');
  await one.end();
  const two = await all.visit(world(member({ standing: 'new' })));
  assert.deepEqual(await keysOf(two.page), ['join']);
  await two.end();
});
check('sign out by the menu shows the first page', async () => {
  const { page, end } = await all.visit(as('stripes'));
  await open(page, 'mail'); await page.click('[data-menu=File]'); await page.click('#menu [data-go=sign-out]');
  await until(async () => (await keysOf(page)).join() === 'splash');
  assert.equal(await page.locator('#notice').isVisible(), false);
  await end();
});
check('what was read or flagged a moment before « Sign Out » reaches the account first', async () => {
  const { page, w, end } = await all.visit(as('office'));
  // The first mark is on its way when the second one is made.
  await page.evaluate(() => { probe.markRead('c-1', 4); void probe.sendMarks(); probe.markUnread('c-1', 4); });
  await page.click('[data-menu=File]'); await page.click('#menu [data-go=sign-out]');
  await until(async () => (await keysOf(page)).join() === 'splash');
  assert.deepEqual(w.asked.filter((one) => /marks|sign-out/.test(one)),
    ['/api/desk/marks {"conference":"c-1","read":[4]}', '/api/desk/marks {"conference":"c-1","unread":[4]}', '/api/sign-out']);
  await end();
});

let bad = 0;
const waiting = [...checks], one = async () => {
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    const [name, act] = next;
    try { await Promise.race([act(), new Promise((_, no) => setTimeout(() => no(new Error('longer than 40 seconds')), 40_000).unref())]); console.log(`ok   ${name}`); } catch (e) { bad++;
      console.log(`FAIL ${name}\n     ${String(e?.stack ?? e).split('\n').slice(0, 14).join('\n     ')}`); }
  }
};
await Promise.all([one(), one(), one(), one()]);
await all.end();
console.log(`${checks.length - bad} of ${checks.length} hold`);
process.exitCode = bad ? 1 : 0;
