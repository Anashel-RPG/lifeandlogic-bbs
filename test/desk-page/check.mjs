// follows: proof
// What a person does on the Desktop, in the three looks and on a phone, by the hand and by the keys. The page is the real build, in a hidden and silent browser.
//   node test/desk-page/check.mjs [--built] [words of a name]
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { hidden, profile, settled } from '../../tools/pixel/browser.mjs';
import { measured, witness } from '../../tools/stage/look.mjs';
import { serve } from '../../tools/stage/serve.mjs';
import { ME, NOW, world } from '../../tools/stage/world.mjs';
import board, { folders, kept, languages, reset } from './answers.mjs';

const ROOT = join(import.meta.dirname, '../..'), LOOKS = ['stripes', 'office', 'early'], words = process.argv.slice(2), only = words.filter((w) => w !== '--built').join(' ');
const HARBOUR = { id: 's-1', kind: 'conference', target: 'c-harbour', name: 'Harbour Watch', icon: 'board' }, checks = [], OBJECTS = 12;
const check = (name, run) => { if (name.includes(only)) checks.push([name, run]); };
const each = (name, run) => { for (const look of LOOKS) check(`${name} (${look})`, () => run(look)); };

if (!words.includes('--built')) {
  const made = spawnSync(process.execPath, ['tools/stage.mjs', 'desk'], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  if (made.status) { console.log(made.stdout, made.stderr); process.exit(1); }
}
/** The lines of the page that is open: what the board says goes through them. */
let lines = [];
let state = { look: 'stripes', visitor: false, calls: [], down: null }, rest = null;
const answer = async (method, path, input) => {
  state.calls.push([`${method} ${path}`, input]);
  if (state.down?.test(`${method} ${path}`)) return { status: 503, body: { error: 'TRY_AGAIN' } };
  const got = state.own?.(method, path, input) ?? (state.visitor && path.startsWith('/api/desk') && path !== '/api/desk/board' ? undefined : board(method, path, input))
    ?? rest(method, path, input);
  return path === '/api/hello' && got.me ? { ...got, me: { ...got.me, look: kept().settings.look } } : got;
};
const server = await serve(join(ROOT, 'workers/bbs/public'), answer), browser = await hidden();

/** A new person at a new device. `shortcuts` and `settings` are what the board kept for them. `own`: a function that answers before the others. */
async function visit({ look = 'stripes', visitor = false, size = [960, 680], shortcuts = [], icons = [], settings = {}, open = '', own = null } = {}) {
  reset({ settings: { look, ...settings }, shortcuts, icons });
  state = { look, visitor, calls: [], down: null, own }; rest = world({ look, visitor });
  const [width, height] = size, { page, said, close } = await profile(browser, { now: NOW, viewport: { width, height }, ...(width < 700 ? { hasTouch: true, isMobile: true } : {}) });
  page.setDefaultTimeout(6_000);
  lines = [];
  await page.routeWebSocket(/\/api\//, (l) => { lines.push(l); l.onMessage((m) => { if (m === 'here') l.send('ok'); }); });
  await page.addInitScript(witness);
  await page.goto(`${server.base}/${open ? `#open=${open}` : ''}`);
  await page.locator('#stage[data-ready]').waitFor();
  return { page, said, close, win: (key) => page.locator(`#w-${key}`), at: (id, key = 'desktop') => page.locator(`${key === 'ground' ? '#ground' : `#w-${key}`} [data-item="${id}"]`).first() };
}
const sent = (door) => state.calls.filter(([name]) => name === door).map(([, input]) => input);
const until = async (what, ms = 4_000) => {
  for (const end = Date.now() + ms; ;) {
    if (await what()) return;
    if (Date.now() > end) throw new Error(`waited in vain for ${what}`);
    await new Promise((ok) => setTimeout(ok, 50));
  }
};
/** The early look has no button that closes: its menus do it, and so do the keys. */
const shut = async (page, key) => {
  const box = page.locator(`#w-${key} .titlebutton[data-go="close"]:visible`);
  if (await box.count()) await box.click(); else await menu(page, 'close');
  await page.locator(`#w-${key}`).waitFor({ state: 'detached' });
};
const press = (page, key, go) => page.locator(`#w-${key} [data-go="${go}"]:visible`).last().click();
/** A line of the menus, as a person finds it. */
async function menu(page, go) {
  for (const heading of await page.locator('#menubar [data-menu]').all()) {
    await heading.click();
    const line = page.locator(`#menu [data-go="${go}"]:not([aria-disabled="true"])`);
    if (await line.count()) { await line.first().click(); return; }
    await page.keyboard.press('Escape');
  }
  throw new Error(`no menu offers « ${go} »`);
}
const picture = (place) => place.locator('.glyph').first().evaluate((e) => {
  const i = e.querySelector('img') ?? e, s = getComputedStyle(i);
  return `${i.currentSrc ?? ''} ${s.backgroundImage} ${s.backgroundPosition}`;
});
/** The sentence that says what did not come, and its button: whole in the window, where a hand or a key finds it. */
const trouble = (page) => page.locator('#w-desktop .banner[role=alert]'), whole = (page) => trouble(page).locator('[data-go="retry"]').evaluate((b) => {
  const r = b.getBoundingClientRect(), c = b.closest('.content').getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.bottom - 2);
  return r.top >= c.top && r.bottom <= Math.min(c.bottom, innerHeight) && (at === b || b.contains(at)); });
const unread = (place) => place.evaluate((e) => /(^|\s)unread(\s|$)/.test(e.dataset.state ?? '') && /unread/i.test(e.getAttribute('aria-label') ?? ''));

each('the objects are there, and those of this area open by two clicks', async (look) => {
  const { page, win, at, said, close } = await visit({ look });
  assert.equal(await win('desktop').locator('[data-item^="desk:"]').count(), OBJECTS);
  assert.equal(await at('desk:compose').count(), 0, 'a message starts from the tools and the menus');
  assert.equal(await win('desktop').getAttribute('aria-label'), 'Life and Logic BBS', 'the window has the name of the board');
  assert.equal(await at('desk:offline').count(), 0);
  await menu(page, 'offline'); await win('offline').waitFor(); await shut(page, 'offline');
  for (const key of ['board', 'help']) {
    await at(`desk:${key}`).dblclick(); await win(key).waitFor();
    if (key === 'board') assert.equal(await win(key).getAttribute('aria-label'), 'Bulletin Boards');
    else await win(key).getByRole('button', { name: 'Support' }).waitFor();
    await shut(page, key);
  }
  assert.deepEqual(said, []);
  await close();
});
check('each of the objects opens a window of its own', async () => {
  const { page, at, said, close } = await visit({ own: folders }), keys = await page.locator('#w-desktop [data-item^="desk:"]').evaluateAll((all) => all.map((e) => e.dataset.item));
  const opened = [], wrong = [];
  for (const key of keys) {
    await at(key).dblclick();
    const box = page.locator('[id^="w-"][data-win]:not(#w-desktop)');
    try {
      await box.first().waitFor();
      await until(async () => (await box.first().locator('.content').innerText()).trim().length > 10
        || await box.first().locator('.content :is(input,textarea,[role=grid])').count() > 0);
      const id = (await box.first().getAttribute('id')).slice(2); opened.push(`${key.slice(5)} → ${id}`);
      if (await box.first().locator('.fault').count()) wrong.push(`${key}: ${(await box.first().locator('.fault').first().innerText()).trim()}`);
    } catch (e) { wrong.push(`${key}: ${String(e).split('\n')[0]}`); }
    await page.reload(); await page.locator('#stage[data-ready]').waitFor();
    for (const w of await box.all()) await shut(page, (await w.getAttribute('id')).slice(2)).catch(() => {});
  }
  if (process.env.LOOK_AT) console.log(opened.join(' | '));
  assert.deepEqual(wrong, []); assert.equal(opened.length, OBJECTS); assert.equal(new Set(opened.map((o) => o.split(' → ')[1])).size, OBJECTS);
  // The lists of the other areas are not served here: their own checks do it.
  assert.deepEqual(said.filter((t) => !/404|NOT_FOUND/.test(t)), []);
  await close();
});
each('the keys alone: an arrow moves, Enter opens, and the focus comes back to the object', async (look) => {
  const { page, win, at, close } = await visit({ look });
  await at('desk:mail').focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await win('board').waitFor();
  assert.equal(await win('board').evaluate((w) => w.contains(document.activeElement)), true);
  await shut(page, 'board');
  assert.equal(await page.evaluate(() => document.activeElement.closest('[data-item]')?.dataset.item), 'desk:board');
  await close();
});
each('a shortcut made by the command stands behind the windows with the unread state of its original, survives a reload, and leaves alone', async (look) => {
  const { page, win, at, close } = await visit({ look });
  await at('desk:board').dblclick(); await at('conf:c-harbour', 'board').click(); await menu(page, 'shortcut');
  await until(async () => kept().shortcuts.length === 1); const id = `shortcut:${kept().shortcuts[0].id}`;
  await at(id, 'ground').waitFor(); assert.equal(await at(id).isVisible().catch(() => false), false, 'the window keeps its objects alone');
  assert.equal(await unread(at(id, 'ground')), true); assert.equal(await unread(at('conf:c-harbour', 'board')), true);
  await menu(page, 'shortcut'); assert.equal(sent('POST /api/desk/shortcuts').length, 1, 'the same thing is not sent twice');
  await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await at(id, 'ground').waitFor();
  if (await win('board').count()) { await shut(page, 'board'); }
  await at(id, 'ground').click(); await menu(page, 'remove'); await at(id, 'ground').waitFor({ state: 'detached' });
  assert.deepEqual(kept().shortcuts, []);
  await at('desk:board').dblclick(); await at('conf:c-harbour', 'board').waitFor();
  await close();
});
/** The middle of a thing that has stopped moving: a list goes down while its pictures arrive. */
const middle = async (place) => { let b = await place.boundingBox(); for (let was = ''; was !== JSON.stringify(b); b = await place.boundingBox()) { was = JSON.stringify(b); await new Promise((ok) => setTimeout(ok, 120)); } return [b.x + b.width / 2, b.y + b.height / 2]; };
const placeOf = (place) => place.evaluate((e) => [Number(e.style.gridColumn), Number(e.style.gridRow)]);
const drag = async (page, [x, y], [to, down], end = true) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 12, y + 12); await page.mouse.move(to, down, { steps: 4 }); if (end) await page.mouse.up(); };
/** The middle of the last column, at the right of the first windows, on a line that has no icon yet. */
const free = async (page, row = 5) => page.locator('#ground .placed').evaluate((g, row) => { const b = g.getBoundingClientRect(), s = getComputedStyle(g), cols = s.gridTemplateColumns.split(' ').map(parseFloat), rows = s.gridTemplateRows.split(' ').map(parseFloat);
  return [b.right - parseFloat(s.paddingRight) - cols[0] / 2, b.top + parseFloat(s.paddingTop) + rows[0] * (row - 0.5), cols.length, row]; }, row);
check('the hand brings a conference out of its window to the square under it, and Escape lets it go', async () => {
  const { page, win, at, close } = await visit();
  await at('desk:board').dblclick(); await win('board').waitFor();
  const from = await middle(at('conf:c-harbour', 'board')), [x, y, col, row] = await free(page);
  await drag(page, from, [x, y], false); assert.equal(await page.locator('#ground .landing').isVisible(), true, 'the square where it will land shows');
  await page.keyboard.press('Escape'); await page.mouse.up();
  await page.waitForTimeout(200); assert.equal(kept().shortcuts.length, 0); assert.equal(await win('board').count(), 1, 'Escape closed no window');
  await drag(page, from, await middle(win('desktop').locator('.divider'))); await page.waitForTimeout(200); assert.equal(kept().shortcuts.length, 0, 'a window takes no shortcut');
  await drag(page, from, [x, y]); await until(async () => kept().shortcuts.length === 1 && kept().icons.length === 1); assert.equal(kept().shortcuts[0].target, 'c-harbour');
  assert.deepEqual(await placeOf(at(`shortcut:${kept().shortcuts[0].id}`, 'ground')), [col, row]);
  await close();
});
each('an object of the board can stand on the background too: it opens the same window, and the window keeps its lines', async (look) => {
  const { page, win, at, said, close } = await visit({ look }), lines = () => win('desktop').locator('[data-item^="desk:"]').evaluateAll((all) => all.map((e) => [e.dataset.item, e.offsetTop].join(' ')));
  await at('post:c-news:4').waitFor(); await page.waitForTimeout(150); const was = await lines();
  const [x, y] = await free(page); await drag(page, await middle(at('desk:help')), [x, y]); await until(async () => kept().icons.length === 1);
  assert.deepEqual([kept().shortcuts[0].kind, kept().shortcuts[0].target], ['thing', 'help']); assert.deepEqual(await lines(), was, 'nothing moves in the window');
  assert.equal(await win('help').count(), 0, 'the end of a move opens nothing');
  await at(`shortcut:${kept().shortcuts[0].id}`, 'ground').dblclick(); await win('help').waitFor(); assert.deepEqual(said, []);
  await close();
});
each('an icon of the background goes where the hand puts it, on a square, stays after a reload, opens nothing, and goes back by the menu', async (look) => {
  const { page, win, at, said, close } = await visit({ look, shortcuts: [HARBOUR] }), one = at('shortcut:s-1', 'ground');
  const was = await placeOf(one), [x, y, col, row] = await free(page);
  await drag(page, await middle(one), [x + 20, y - 15]);
  await until(async () => kept().icons.length === 1);
  const now = await placeOf(one); assert.notDeepEqual(now, was); assert.deepEqual(now, [col, row]);
  assert.equal(await page.locator('.window[data-win=conf]').count(), 0, 'the end of a move opens nothing');
  await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await one.waitFor(); assert.deepEqual(await placeOf(one), now);
  await menu(page, 'icons-back'); await until(async () => kept().icons.length === 0); await until(async () => String(await placeOf(one)) === String(was));
  assert.deepEqual(said, []);
  await shut(page, 'desktop'); await at('desk:desktop', 'ground').dblclick(); await win('desktop').waitFor();
  await close();
});
each('« Move Icon » by the keys: the arrows, Enter keeps, Escape puts back', async (look) => {
  const { page, at, close } = await visit({ look, shortcuts: [HARBOUR] }), one = at('shortcut:s-1', 'ground');
  const was = await placeOf(one);
  await one.click(); await menu(page, 'move-icon'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape');
  await page.waitForTimeout(150); assert.deepEqual([kept().icons.length, await placeOf(one)], [0, was]);
  await menu(page, 'move-icon'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await until(async () => kept().icons.length === 1); assert.deepEqual(await placeOf(one), [was[0], was[1] + 1]);
  await close();
});
check('MailBox, Bulletin Boards and Community begin down the left side, the board and the guide down the right one, and each one opens', async () => {
  const names = (page) => page.locator('#ground [data-item]').evaluateAll((all) => { const last = Math.max(...all.map((e) => Number(e.style.gridColumn))); return [1, last].map((c) => all.filter((e) => Number(e.style.gridColumn) === c)
    .sort((a, b) => Number(a.style.gridRow) - Number(b.style.gridRow)).map((e) => e.dataset.item)); });
  const one = await visit({ size: [1280, 800] }); await one.at('desk:mail', 'ground').waitFor();
  assert.deepEqual(await names(one.page), [['desk:mail', 'desk:board', 'desk:community'], ['desk:desktop', 'desk:guide']]);
  // The home screen opens beside them, and never on them.
  for (const key of ['mail', 'board', 'community']) { await one.at(`desk:${key}`, 'ground').dblclick(); await one.win(key).waitFor(); await shut(one.page, key); }
  // Brought from the home screen, the icon that stands there moves, and nothing is made.
  const [x, y, col, row] = await free(one.page); await drag(one.page, await middle(one.at('desk:mail')), [x, y]); await until(async () => kept().icons.length === 1);
  assert.deepEqual([kept().shortcuts.length, await placeOf(one.at('desk:mail', 'ground'))], [0, [col, row]]); await one.close();
  // An icon that a hand placed stays, and their own shortcut takes the place of the first one.
  const two = await visit({ size: [1280, 800], shortcuts: [{ id: 's-9', kind: 'thing', target: 'mail', name: 'MailBox', icon: 'mail' }, HARBOUR], icons: [{ size: '13x8', places: { 'shortcut:s-9': [0, 0], 'shortcut:s-1': [0, 2] } }] });
  await two.at('shortcut:s-9', 'ground').waitFor(); assert.deepEqual((await names(two.page))[0], ['shortcut:s-9', 'desk:board', 'shortcut:s-1', 'desk:community']); await two.close();
});
check('the Discord icon stands under the guide for a member and for a guest, asks before it leaves, and is not there without an address', async () => {
  const own = (method, path) => { if (path !== '/api/hello') return undefined; const got = world({ look: 'stripes', visitor: state.visitor })(method, path); return { ...got, board: { ...got.board, discord: 'https://chat.example.com/invite' } }; };
  for (const visitor of [false, true]) {
    const { page, win, at, said, close } = await visit({ visitor, size: [1280, 800], own }), icon = at('desk:discord', 'ground');
    if (visitor) await win('splash').locator('.default').click();
    await icon.waitFor(); const [col, row] = await placeOf(at('desk:guide', 'ground')); assert.deepEqual(await placeOf(icon), [col, row + 1]);
    assert.match(await icon.getAttribute('aria-label'), /opens another website/); await page.context().route('https://chat.example.com/**', (r) => r.fulfill({ body: 'the server' }));
    await icon.dblclick(); await page.locator('dialog [data-choice="no"]').click(); assert.equal(page.context().pages().length, 1);
    await icon.dblclick(); const [next] = await Promise.all([page.context().waitForEvent('page'), page.locator('dialog [data-choice="yes"]').click()]); await next.waitForURL('https://chat.example.com/invite');
    assert.deepEqual(said, []); await close();
  }
  const none = await visit({ size: [1280, 800] }); await none.at('desk:guide', 'ground').waitFor(); assert.equal(await none.at('desk:discord', 'ground').count(), 0); await none.close();
});
check('another size of screen keeps every icon in sight, and coming back gives the places of the hand', async () => {
  const { page, at, close } = await visit({ size: [1400, 900], shortcuts: [HARBOUR] }), one = at('shortcut:s-1', 'ground'), grid = page.locator('#ground .placed');
  const [x] = await free(page), box = await grid.boundingBox();
  await drag(page, await middle(one), [x, box.y + box.height - 40]); await until(async () => kept().icons.length === 1);
  const far = await placeOf(one);
  await page.setViewportSize({ width: 820, height: 620 }); await page.waitForTimeout(400);
  const small = await grid.evaluate((g) => ({ last: [getComputedStyle(g).gridTemplateColumns.split(' ').length, getComputedStyle(g).gridTemplateRows.split(' ').length], more: [g.scrollWidth - g.clientWidth, g.scrollHeight - g.clientHeight], n: g.children.length }));
  assert.deepEqual([small.more, small.n, await placeOf(one)], [[0, 0], 6, small.last], 'the last corner stays the last corner');
  await page.setViewportSize({ width: 1400, height: 900 }); await page.waitForTimeout(400); assert.deepEqual(await placeOf(one), far);
  assert.equal(kept().icons.length, 1, 'what the page worked out is not saved');
  await close();
});
check('the right button on the background and on its icons', async () => {
  const { page, at, close } = await visit({ shortcuts: [HARBOUR] }), rows = () => page.locator('#menu [data-go]').evaluateAll((all) => all.map((e) => e.dataset.go)), [x, y] = await free(page);
  await page.mouse.click(x, y, { button: 'right' }); assert.ok((await rows()).includes('icons-back')); await page.keyboard.press('Escape');
  await at('shortcut:s-1', 'ground').click({ button: 'right' }); for (const go of ['open', 'icons', 'move-icon', 'remove']) assert.ok((await rows()).includes(go), go);
  await close();
});
each('a guest finds the boards and Community at the left, the board and the guide at the right, behind the first page already, and moves nothing', async (look) => {
  const { page, win, at, said, close } = await visit({ look, visitor: true, size: [1280, 800] }), icons = page.locator('#ground [data-item]');
  await win('splash').waitFor(); await at('desk:board', 'ground').waitFor(); assert.equal(await icons.count(), 4, 'the icons stand behind the first page');
  await at('desk:board', 'ground').dblclick(); await win('board').waitFor(); await shut(page, 'board');
  await win('splash').locator('.default').click(); await win('desktop').waitFor(); await at('desk:board', 'ground').waitFor();
  const all = await icons.evaluateAll((all) => all.map((e) => [e.dataset.item, Number(e.style.gridColumn), Number(e.style.gridRow)])), last = Math.max(...all.map(([, col]) => col));
  assert.deepEqual(all.sort((a, b) => a[1] - b[1] || a[2] - b[2]), [['desk:board', 1, 1], ['desk:community', 1, 2], ['desk:desktop', last, 1], ['desk:guide', last, 2]]);
  for (const key of ['board', 'guide']) { await at(`desk:${key}`, 'ground').dblclick(); await win(key).waitFor(); await shut(page, key); }
  const was = await placeOf(at('desk:board', 'ground')), [x, y] = await free(page); await drag(page, await middle(at('desk:board', 'ground')), [x, y]); assert.deepEqual(await placeOf(at('desk:board', 'ground')), was);
  await at('desk:board', 'ground').click({ button: 'right' }); const rows = await page.locator('#menu [data-go]:not([aria-disabled="true"]):not(:disabled)').evaluateAll((all) => all.map((e) => e.dataset.go));
  // « Customize Icons » is there for everybody, and asks a guest to sign in.
  assert.deepEqual(['open', 'move-icon', 'icons-back', 'remove'].filter((go) => rows.includes(go)), ['open']); await page.keyboard.press('Escape');
  await at('desk:community', 'ground').dblclick(); await win('login').waitFor(); assert.equal(await icons.count(), 4, 'the card is over the board'); await shut(page, 'login');
  // The icon of the board brings its window back, and the last window that closes gives the first page.
  await at('desk:desktop', 'ground').dblclick(); await win('desktop').waitFor(); await shut(page, 'desktop'); await win('splash').waitFor(); assert.equal(await icons.count(), 4);
  assert.deepEqual([sent('PUT /api/desk/icons'), said], [[], []]); await close();
});
check('a phone leaves the shortcuts and « Create My BBS » to the computer', async () => {
  const { page, win, at, close } = await visit({ size: [375, 812], shortcuts: [HARBOUR] });
  assert.equal(await page.locator('#ground').isVisible(), false); assert.equal(await at('shortcut:s-1').count(), 0);
  assert.deepEqual([await win('desktop').locator('.cell:visible').count(), await at('desk:make-home').isVisible()], [OBJECTS, false]);
  // Nothing here adds a shortcut that this screen would not show, and « Customize Icons » lists none.
  await at('desk:board').tap(); await at('conf:c-harbour', 'board').tap(); await page.locator('.more').tap(); assert.equal(await page.locator('#menu [data-go="shortcut"]').count(), 0); await page.locator('.more').tap();
  await close();
});
const FULL = { size: [960, 680] }, HAND = { size: [390, 844] };
for (const [where, how] of [['a wide screen', FULL], ['a phone', HAND]]) {
  check(`Language Rooms opens as a folder on ${where}`, async () => {
    const { win, at, close, said } = await visit({ ...how, own: folders, open: 'board' }), act = how === HAND ? 'tap' : 'dblclick';
    await at('conf:c-languages', 'board')[act]();
    const folder = win('conf-c-languages'), rows = folder.locator('.cell');
    await rows.first().waitFor();
    assert.equal(await win('board').locator('[data-item^="conf:c-lang"]:not([data-item="conf:c-languages"])').count(), 0);
    assert.equal(await win('board').locator('[data-item="conf:c-frontdesk"]').count(), 0, 'Support is on the home screen');
    assert.deepEqual(await rows.evaluateAll((all) => all.map((n) => [n.dataset.item, n.querySelector('.glyph').dataset.kind])), languages.map((c) => [`conf:${c.id}`, c.icon]));
    assert.equal(await folder.locator('.mail-list:visible').count(), 0);
    await at('conf:c-langit', 'conf-c-languages')[act]();
    await win('conf-c-langit').locator('.mail-list:visible').waitFor();
    assert.deepEqual(said, []);
    await close();
  });
  if (how === FULL) check('a window of icons fits its icons, whatever size was kept, and keeps the place where it was', async () => {
    const big = { rect: [40, 40, 900, 600], zoomed: false, split: 420 }, box = (one) => one.evaluate((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    const own = (method, path, input) => (method === 'GET' && path === '/api/desk' ? { ...board(method, path, input), layouts: { 'stripes-wide': { board: big, 'conf-c-languages': big, conf: big } } } : folders(method, path, input));
    const { win, at, close } = await visit({ size: [1280, 800], own, open: 'board' });
    await at('conf:c-languages', 'board').waitFor(); await win('board').locator('[data-item^="post:"]').first().waitFor();
    await until(async () => (await box(win('board')))[3] < 500);
    assert.deepEqual((await box(win('board'))).slice(0, 2), [40, 40]);
    await at('conf:c-languages', 'board').dblclick(); const rooms = win('conf-c-languages'); await rooms.locator('.cell').first().waitFor();
    await until(async () => (await box(rooms))[3] < 360 && (await box(rooms))[2] < 560);
    const lines = await rooms.locator('.cell').evaluateAll((all) => all.map((n) => Math.round(n.getBoundingClientRect().top))); assert.deepEqual([new Set(lines).size, lines.length], [2, 6]);
    await close();
  });
  if (how === FULL) check('New Message goes to the announcements for whoever writes them, and to the board that is chosen', async () => {
    const may = (post) => (method, path, input) => (method === 'GET' && path === '/api/conferences/c-bulletins' ? { ...world({})('GET', '/api/conferences/c-harbour'), id: 'c-bulletins', name: 'Bulletin Boards', kind: 'news',
      can: { ...world({})('GET', '/api/conferences/c-harbour').can, post } } : folders(method, path, input));
    for (const post of [true, false]) {
      const { page, win, at, close } = await visit({ own: may(post), open: 'board' }); await win('board').locator('[data-item^="post:"]').first().waitFor();
      const asked = async () => { await win('board').locator('[data-go="compose"]').first().click(); const one = page.locator('.window[data-win="compose"]').last(); await one.waitFor(); return one; };
      const first = await asked(); if (post) await first.getByText('Bulletin Boards', { exact: true }).first().waitFor(); else assert.equal(await first.getByText('Bulletin Boards', { exact: true }).count(), 0);
      await shut(page, (await first.getAttribute('id')).slice(2));
      await at('conf:c-harbour', 'board').click(); await (await asked()).getByText('Harbour Watch', { exact: true }).first().waitFor();
      await close();
    }
  });
  if (how === FULL) check('an announcement is removed from the list where it stands', async () => {
    let gone = false; const view = { ...world({})('GET', '/api/conferences/c-harbour'), id: 'c-bulletins', name: 'Bulletin Boards', kind: 'news' };
    const own = (method, path, input) => {
      if (method === 'GET' && path === '/api/conferences/c-bulletins') return { ...view, can: { ...view.can, remove: true } };
      if (path === '/api/conferences/c-bulletins/remove') { gone = true; return { ok: true }; }
      const said = folders(method, path, input) ?? (path === '/api/conferences/c-bulletins/posts' || path === '/api/conferences/c-bulletins/talks' ? world({})(method, path, input) : undefined);
      return gone && said?.rows ? { ...said, rows: said.rows.filter((r) => r.n !== 2) } : said;
    };
    const { page, win, at, close } = await visit({ own, open: 'board' }), row = at('post:c-bulletins:2', 'board'); await row.click({ button: 'right' });
    await page.locator('#menu [data-go="remove"]').click(); const asks = page.locator('.window').last(); await asks.getByRole('button', { name: 'Remove', exact: true }).waitFor();
    if (await asks.locator('textarea,input[type="text"]').count()) await asks.locator('textarea,input[type="text"]').first().fill('It is replaced.');
    await asks.getByRole('button', { name: 'Remove', exact: true }).click();
    await until(async () => gone && await row.count() === 0); assert.ok(await win('board').locator('[data-item^="post:"]').count() > 0);
    await close();
  });
  check(`Support opens the existing board on ${where}`, async () => {
    const { win, page, close, said } = await visit({ ...how, own: folders, open: 'help' });
    if (how === HAND) await win('help').getByRole('button', { name: 'Support' }).tap();
    else await menu(page, 'sysop');
    await win('conf-c-frontdesk').locator('.mail-list:visible').waitFor();
    assert.deepEqual(said, []);
    await close();
  });
  check(`the window of the conferences is made like the home screen, with icons then its own announcements, on ${where}`, async () => {
    const { page, win, at, close } = await visit({ ...how, open: 'board' }); await at('conf:c-harbour', 'board').waitFor(); await win('board').locator('[data-item^="post:"]').first().waitFor();
    const read = (key) => win(key).locator('[data-item^="post:"]').evaluateAll((all) => all.map((n) => n.dataset.item)), inside = win('board').locator('.content');
    // Each window has its own announcements: what one says, the other does not.
    const said = await Promise.all(['board', 'desktop'].map(read)); assert.deepEqual(said.map((all) => [...new Set(all.map((one) => one.split(':')[1]))]), [['c-bulletins'], ['c-news']]); assert.ok(said[0].length > 1);
    // No conference stands twice, and no button of a BBS is here.
    const names = await inside.locator('.cell').evaluateAll((all) => all.map((n) => n.dataset.item)); assert.equal(new Set(names).size, names.length);
    assert.deepEqual([await inside.locator('.tree').count(), await inside.locator('[data-go="make-home"]').count(), await inside.locator('.divider').count()], [0, 0, 1]);
    const [icons, news] = await inside.evaluate((c) => [c.querySelector('.grid').getBoundingClientRect().bottom, c.querySelector('.cols').getBoundingClientRect().top]); assert.ok(icons <= news, `${icons} over ${news}`);
    // One choice for the window, and the post opens from here.
    await win('board').locator('[data-item^="post:"]').first()[how === HAND ? 'tap' : 'dblclick'](); await page.locator('.window.active[data-win="post"]').waitFor();
    await close();
  });
}
/** Many conferences over sixty posts. */
const crowded = (method, path, asked) => { if (path !== '/api/desk/board') return longNews(method, path, asked); const tree = world({})('GET', '/api/desk/board');
  return { ...tree, conferences: [...tree.conferences, ...Array.from({ length: 30 }, (_, i) => ({ id: `c-more-${i}`, name: `Pier ${i}`, parent: null, about: '', icon: 'board', kind: 'talk', open: true, last: 0, at: NOW, order: 20 + i }))] }; };
const places = (place) => place.evaluate((c) => ({ page: c.scrollTop, icons: c.querySelector('.grid').scrollTop, news: c.querySelector('.below').scrollTop,
  gap: Math.round(c.querySelector('.cols').getBoundingClientRect().top - c.querySelector('.below').getBoundingClientRect().top) }));
check('on a computer the icons and News scroll each by itself, and the headings stay over their list', async () => {
  const { page, win, close } = await visit({ size: [1100, 760], own: crowded, open: 'board' }), inside = win('board').locator('.content'); await win('board').locator('[data-item^="post:"]').nth(19).waitFor();
  const wheel = async (sel) => { const b = await inside.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.wheel(0, 120); await page.waitForTimeout(250); return places(inside); };
  const one = await wheel('.grid'); assert.ok(one.icons > 0, 'the icons moved'); assert.deepEqual([one.page, one.news], [0, 0]);
  const two = await wheel('.below'); assert.ok(two.news > 0, 'News moved'); assert.deepEqual([two.page, two.icons, two.gap], [0, one.icons, 0]);
  await close();
});
check('on a phone the whole page scrolls as one', async () => {
  const { page, win, close } = await visit({ ...HAND, own: crowded, open: 'board' }), inside = win('board').locator('.content'); await win('board').locator('[data-item^="post:"]').nth(19).waitFor();
  await inside.evaluate((c) => { c.scrollTop = 600; }); await page.waitForTimeout(100); const now = await places(inside); assert.deepEqual([now.page, now.icons, now.news], [600, 0, 0]);
  assert.deepEqual(await inside.evaluate((c) => ['.grid', '.below'].map((sel) => { const n = c.querySelector(sel); return n.scrollHeight - n.clientHeight; })), [0, 0]);
  await close();
});
each('the headings of a phone are small, on one line, and slide nowhere', async (look) => {
  for (const width of [320, 390]) {
    const { page, win, close } = await visit({ look, size: [width, 844] }), cols = win('desktop').locator('.cols'); await win('desktop').locator('[data-item^="post:"]').first().waitFor();
    const [high, slides, cut] = await cols.evaluate((c) => { const was = c.scrollLeft; c.scrollLeft = 50; const moved = c.scrollLeft; c.scrollLeft = was;
      return [c.offsetHeight, moved, [...c.querySelectorAll('.sort')].filter((n) => n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > innerWidth + 1).map((n) => n.textContent)]; });
    assert.deepEqual([high <= 30, slides, cut], [true, 0, []], `${width}: ${high} px`);
    await close();
  }
});
each('a phone has one bar over its Desktop, and one bar and the tools over a list', async (look) => {
  const { page, win, close } = await visit({ look, size: [375, 812] }), seen = (key) => win(key).evaluate((w) => ['toolbar', 'summary', 'bottom'].filter((band) => w.querySelector(`:scope > .${band}`)?.getClientRects().length)),
    bar = page.locator('#menubar'), shows = () => bar.locator('button:visible').evaluateAll((all) => all.map((b) => b.dataset.go ?? b.className));
  assert.deepEqual([await seen('desktop'), await shows()], [[], ['profile', 'settings', 'more']]);
  // What the two tools of the bar do, and what the bar says of the next window.
  await bar.locator('[data-go="settings"]').tap(); await win('settings').waitFor(); assert.deepEqual(await shows(), ['close', 'more']);
  await bar.locator('.back').tap(); await win('settings').waitFor({ state: 'detached' });
  await win('desktop').locator('[data-item="desk:board"]').tap(); await win('board').locator('.cell').first().waitFor(); assert.deepEqual([await seen('board'), await shows()], [['toolbar'], ['close', 'more']]);
  await close();
});
check('a refusal of the board is said, and the shortcut stays', async () => {
  const { page, win, at, close } = await visit({ shortcuts: [HARBOUR] });
  state.down = /^DELETE/; await at('shortcut:s-1', 'ground').click(); await menu(page, 'remove');
  await until(async () => (await win('desktop').locator(':scope > .status').textContent()).length > 5 && !(await win('desktop').locator(':scope > .status').textContent()).includes('Life and Logic'));
  assert.equal(await at('shortcut:s-1', 'ground').count(), 1);
  await close();
});
each('Cancel changes nothing, and Save sends only what differs and applies it at once', async (look) => {
  const { page, win, at, close } = await visit({ look, shortcuts: [HARBOUR] }), was = await picture(at('desk:mail'));
  const fill = async () => { await menu(page, 'settings'); await win('settings').locator('[name=icons]').selectOption('enamel'); await win('settings').locator('[name=single]').check(); };
  await fill(); await press(page, 'settings', 'close'); await win('settings').waitFor({ state: 'detached' });
  assert.deepEqual(sent('PUT /api/desk/settings'), []); assert.equal(await picture(at('desk:mail')), was);
  await fill(); await press(page, 'settings', 'save-settings'); await win('settings').waitFor({ state: 'detached' });
  assert.deepEqual(sent('PUT /api/desk/settings'), [{ icons: 'enamel', single: true }]);
  await until(async () => (await picture(at('desk:mail'))) !== was);
  await at('desk:help').click(); await win('help').waitFor();
  await close();
});
each('a changed choice is not lost by Escape: « Go Back » keeps it, « Do Not Save » closes, and a choice put back asks nothing', async (look) => {
  const { page, win, close } = await visit({ look, open: 'settings' }), icons = win('settings').locator('[name=icons]'), question = page.locator('dialog.question'), was = await icons.inputValue();
  await icons.selectOption('enamel'); await page.keyboard.press('Escape'); await question.waitFor();
  assert.match(await question.innerText(), /Leave without saving\?/); assert.equal(await page.evaluate(() => document.activeElement.dataset.choice), 'stay');
  await page.keyboard.press('Enter'); await question.waitFor({ state: 'detached' }); assert.equal(await icons.inputValue(), 'enamel');
  await icons.selectOption(was); await page.keyboard.press('Escape'); await win('settings').waitFor({ state: 'detached' }); assert.equal(await question.count(), 0);
  await menu(page, 'settings'); await icons.selectOption('enamel'); await page.keyboard.press('Escape'); await question.locator('[data-choice=leave]').click();
  await win('settings').waitFor({ state: 'detached' }); assert.deepEqual(sent('PUT /api/desk/settings'), []);
  await close();
});
check('a new member has two clicks, and the second page keeps what the first one says', async () => {
  const { page, win, at, close } = await visit();
  await at('desk:help').click(); await page.waitForTimeout(400); assert.equal(await win('help').count(), 0);
  await menu(page, 'settings'); await win('settings').locator('[name=remember]').uncheck(); await press(page, 'settings', 'more-settings');
  if (process.env.LOOK_AT) await page.screenshot({ path: `${process.env.LOOK_AT}/more-settings.png` });
  await win('settings').locator('[name=textSize]').selectOption('130'); await win('settings').locator('[name=online]').uncheck();
  assert.equal(await win('settings').locator('[name=chat]').isDisabled(), true);
  await press(page, 'settings', 'save-settings'); await win('settings').waitFor({ state: 'detached' });
  assert.deepEqual(sent('PUT /api/desk/settings'), [{ remember: false, textSize: 130, online: false, chat: false }]);
  await close();
});
check('what the board refuses to keep is said, and the window stays with the choices', async () => {
  const { page, win, close } = await visit({ open: 'settings' });
  state.down = /^PUT .*settings/; await win('settings').locator('[name=icons]').selectOption('sodapop'); await press(page, 'settings', 'save-settings');
  await until(async () => /not saved|could not|again/i.test(await win('settings').innerText()));
  assert.equal(await win('settings').locator('[name=icons]').inputValue(), 'sodapop');
  await close();
});
each('another drawing by a word, for one object, with its unread mark, then its first drawing again', async (look) => {
  const { page, win, at, close } = await visit({ look, shortcuts: [HARBOUR] }), first = await picture(at('desk:mail')), drawings = () => win('icons').locator('[data-icon]');
  await at('desk:mail').click(); await menu(page, 'icons'); await win('icons').waitFor();
  assert.equal(await win('icons').locator('[name=target]').inputValue(), 'mail');
  await win('icons').locator('[name=q]').fill('zzqq'); assert.equal(await drawings().count(), 0); assert.match(await win('icons').innerText(), /no |none|nothing/i);
  await win('icons').locator('[name=q]').fill('tide'); const some = await drawings().count(); assert.ok(some > 0 && some < 15);
  const key = await drawings().first().getAttribute('data-icon'); await drawings().first().click();
  await press(page, 'icons', 'close'); await win('icons').waitFor({ state: 'detached' }); assert.equal(await picture(at('desk:mail')), first, 'Cancel changes nothing');
  await menu(page, 'icons'); await win('icons').locator('[name=q]').fill('tide'); await drawings().first().click(); await press(page, 'icons', 'assign-icon');
  await until(async () => (await picture(at('desk:mail'))) !== first); assert.deepEqual(sent('PUT /api/desk/settings'), [{ deskIcons: { mail: key } }]);
  assert.equal(await unread(at('desk:mail')), true);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor(); assert.notEqual(await picture(at('desk:mail')), first);
  await at('desk:mail').click(); await menu(page, 'icons'); await press(page, 'icons', 'default-icon'); await press(page, 'icons', 'assign-icon');
  await until(async () => (await picture(at('desk:mail'))) === first); assert.deepEqual(kept().settings.deskIcons, {});
  await close();
});
check('the pages turn both ways, by the keys too', async () => {
  const { page, win, close } = await visit({ open: 'icons' }), keys = () => win('icons').locator('[data-icon]').evaluateAll((all) => all.map((e) => e.dataset.icon));
  while (await win('icons').locator('[data-go="back-icons"]').isEnabled()) await press(page, 'icons', 'back-icons');
  const one = await keys(); await press(page, 'icons', 'more-icons'); const two = await keys(); assert.equal(one.length, 15); assert.equal(one.some((k) => two.includes(k)), false);
  await press(page, 'icons', 'back-icons'); assert.deepEqual(await keys(), one);
  await win('icons').locator('[data-icon]').first().focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
  assert.equal(await win('icons').locator('[aria-pressed="true"]').getAttribute('data-icon'), one[1]);
  await close();
});
check('the first places come back from Settings, and no window closes', async () => {
  const { page, win, at, close } = await visit(), box = async (key) => { const b = await win(key).boundingBox(); return [b.x, b.y, b.width, b.height].map(Math.round); };
  await at('desk:board').dblclick(); await win('board').waitFor(); await settled(page); const first = await box('board');
  const title = await win('board').locator('.title').boundingBox();
  await page.mouse.move(title.x + 90, title.y + 8); await page.mouse.down(); await page.mouse.move(title.x + 160, title.y + 70); await page.mouse.up();
  assert.notDeepEqual(await box('board'), first);
  await menu(page, 'settings'); await press(page, 'settings', 'restore-positions'); await until(async () => String(await box('board')) === String(first));
  assert.equal(await win('settings').count(), 1);
  await close();
});
each('Work Offline is said in words, stays after a reload, and Connect takes it away', async (look) => {
  const { page, win, at, close } = await visit({ look }), sign = page.locator('[data-state~="offline"]:visible');
  await menu(page, 'offline'); assert.match(await win('offline').locator('[data-waiting]').innerText(), /^0\D/); assert.equal(await sign.count(), 0);
  await press(page, 'offline', 'toggle'); await until(async () => (await sign.count()) > 0); assert.match(await sign.first().innerText(), /offline/i);
  await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await until(async () => (await sign.count()) > 0);
  if (!(await win('offline').count())) await menu(page, 'offline');
  await press(page, 'offline', 'toggle'); await until(async () => (await sign.count()) === 0);
  await close();
});
each('what waits and what came back are listed after a reload, with the reason, and Connect sends each one once', async (look) => {
  const { page, win, at, close } = await visit({ look }), sent2 = () => state.calls.filter(([name]) => /^POST .*\/send$/.test(name)).map(([name]) => name);
  await page.evaluate(async ({ ME, now }) => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open(`bbs-${ME}`); r.onsuccess = () => ok(r.result); r.onerror = no; });
    const one = (id, title, more) => ({ id, at: now, title, to: 'Harbour Watch', why: '', failed: 0, saved: false, state: 'waiting', ...more, draft: {
      id, rev: 1, to: [{ kind: 'conference', id: 'c-harbour', name: 'Harbour Watch' }],
      cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: title, body: 'Text.', files: [], parent: null, priority: 'normal', at: now,
    } });
    const store = db.transaction('waiting', 'readwrite').objectStore('waiting');
    store.put(one('d-1', 'Fog at six', {})); store.put(one('d-2', 'The east beacon', { state: 'returned', why: 'FORBIDDEN' }));
    await new Promise((ok) => { store.transaction.oncomplete = ok; }); db.close(); localStorage.setItem('bbs.offline', '1');
  }, { ME, now: NOW });
  await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await menu(page, 'offline'); await at('waiting:d-1', 'offline').waitFor();
  assert.match(await win('offline').locator('[data-waiting]').innerText(), /^1 message waiting/); assert.equal(await win('offline').locator('[data-state~="waiting"]').count() > 0, true);
  const words = await win('offline').innerText(); assert.match(words, /The east beacon/); assert.match(words, /Returned/); assert.doesNotMatch(words, /FORBIDDEN/);
  assert.ok(await win('offline').locator('.content').evaluate((e) => e.scrollHeight <= e.clientHeight + 1), 'the reason and the buttons stand in the window');
  if (process.env.LOOK_AT) await page.screenshot({ path: `${process.env.LOOK_AT}/waiting-${look}.png` });
  assert.deepEqual(sent2(), []); await press(page, 'offline', 'toggle'); await until(async () => sent2().length > 0); await page.waitForTimeout(600);
  assert.deepEqual(sent2(), ['POST /api/drafts/d-1/send']); await until(async () => /^0 messages/.test(await win('offline').locator('[data-waiting]').innerText()));
  assert.equal(await at('waiting:d-2', 'offline').count(), 1, 'what came back stays until the person looks at it');
  await close();
});
for (const [name, size] of [['a wide screen', [960, 680]], ['a phone', [375, 812]]]) check(`News that does not come is said, with a way to try again, on ${name}`, async () => {
  const { page, win, at, close } = await visit({ size, shortcuts: [HARBOUR] });
  state.down = /c-news\/posts/; await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await win('desktop').locator('[data-go="retry"]').waitFor();
  assert.match(await trouble(page).innerText(), /News did not arrive\./); assert.equal(await whole(page), true, 'the button is cut');
  const asked = () => sent('GET /api/conferences/c-news/posts').length, before = asked();
  await press(page, 'desktop', 'retry'); await until(async () => asked() > before);
  // The window also asks by itself when the board has news: the button may be gone before the hand reaches it.
  state.down = null; await win('desktop').locator('[data-go="retry"]').click({ timeout: 1_500 }).catch(() => {}); await at('post:c-news:4').waitFor();
  assert.equal(await trouble(page).count(), 0);
  await close();
});
/** The first frame that shows this many names: how many of them have no picture yet. */
const bare = (page, place, least) => page.evaluate(([place, least]) => new Promise((ok) => { const look = () => {
  const all = [...document.querySelectorAll(`${place} .cell`)].filter((c) => c.getClientRects().length).map((c) => c.querySelector('img'));
  if (all.length < least) requestAnimationFrame(look); else ok(all.filter((i) => !i.complete || !i.naturalWidth).length); }; look(); }), [place, least]);
check('on a phone, the names of the Desktop and of the conferences come with their pictures', async () => {
  for (const [visitor, open, least] of [[false, 'desktop', OBJECTS], [true, 'board', 3]]) {
    const { page, close } = await visit({ size: [375, 812], visitor }), line = await page.context().newCDPSession(page);
    // Far from a mast: each answer takes a third of a second, and this device has no picture yet.
    await page.goto(`${server.base}/#open=${open}`); await line.send('Network.enable'); await line.send('Network.clearBrowserCache');
    await line.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: -1, uploadThroughput: -1 });
    await page.reload({ waitUntil: 'commit' }); assert.equal(await bare(page, `#w-${open}`, least), 0, open);
    await close();
  }
});
check('the Desktop asks for its pictures while the board still answers, and one that never comes does not hold the names', async () => {
  const { page, at, close } = await visit({ size: [375, 812] }), asked = []; let go; const late = new Promise((ok) => { go = ok; });
  page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await page.route(/\/api\/desk$/, async (r) => { await late; await r.fallback(); }); await page.route('**/icons/**', () => {});
  await page.reload({ waitUntil: 'commit' }); await until(() => ['mail', 'board', 'news', 'help'].every((name) => asked.some((path) => path.endsWith(`/${name}.png`))));
  assert.equal(await at('desk:mail').count(), 0); go(); await at('desk:mail').waitFor();
  await close();
});
/** The lines of the names that leave their cell, and what the window has to scroll sideways. */
const outside = (place) => place.evaluate((w) => { const box = w.querySelector('.content') ?? w.querySelector('.placed'), wrong = box.scrollWidth > box.clientWidth ? [`${box.scrollWidth} px in ${box.clientWidth}`] : [];
  // On the background a name keeps two lines, so its box is what counts. Elsewhere every line does.
  for (const cell of w.querySelectorAll('.cell')) { const c = cell.getBoundingClientRect(), name = document.createRange(); name.selectNodeContents(cell.lastElementChild);
    for (const r of w.id === 'ground' ? [cell.lastElementChild.getBoundingClientRect()] : name.getClientRects()) if (r.left < c.left || r.right > c.right || r.top < c.top - 1 || r.bottom > c.bottom + 1) wrong.push(cell.textContent); }
  return wrong; });
check('the BBS that shows the portal stands on the background of a member who is not in it, opens at its door, and gives its place to their own shortcut', async () => {
  const tree = world({})('GET', '/api/desk/board'), bbs = (id, name, portal) => ({ id, name, parent: null, about: '', icon: 'home', kind: 'home', open: false, last: 0, at: NOW, order: 20,
    home: { entry: 'open', theme: 'night', art: 'icon', by: { id: 'u-9', name: 'Mara Chen' }, ...portal } });
  const own = (method, path) => (path === '/api/desk/board' ? { ...tree, conferences: [...tree.conferences, bbs('c-portal', 'Case Files', { portal: true }), bbs('c-other', 'Another BBS', {})] }
    : path === '/api/hello' ? { ...world({ look: 'stripes' })(method, path), board: { ...world({})(method, path).board, portal: { name: 'portal.example.com', home: 'https://portal.example.com/' } } } : undefined);
  const { page, at, close } = await visit({ own });
  await at('home:c-portal', 'ground').waitFor(); assert.equal(await at('home:c-other', 'ground').count(), 0);
  await at('home:c-portal', 'ground').dblclick(); await page.locator('[id^="w-home"]').first().waitFor(); await close();
  const kept = await visit({ own, shortcuts: [{ id: 's-7', kind: 'conference', target: 'c-portal', name: 'Case Files', icon: 'home' }] });
  await kept.at('shortcut:s-7', 'ground').waitFor(); assert.equal(await kept.at('home:c-portal', 'ground').count(), 0); await kept.close();
});
for (const [where, size] of [['a wide screen', [1280, 800]], ['a phone', [375, 812]]]) check(`a long word under an icon stays inside its cell, on ${where}`, async () => {
  const names = ['<b onclick=x>xbbfqpdbp</b>', 'W'.repeat(60), 'Games and Stories'], tree = world({})('GET', '/api/desk/board'),
    all = [...tree.conferences, ...names.map((name, i) => ({ id: `c-long-${i}`, name, parent: null, about: '', icon: 'board', kind: 'talk', open: true, last: 0, at: NOW, order: 10 + i }))],
    own = (method, path) => (path === '/api/desk/board' ? { ...tree, conferences: all } : undefined);
  const { page, win, at, close } = await visit({ size, own, shortcuts: names.map((name, i) => ({ id: `s-${i}`, kind: 'conference', target: `c-long-${i}`, name, icon: 'board' })) });
  const wide = size[0] > 700, place = wide ? page.locator('#ground') : win('desktop'); assert.equal(await place.locator('.cell:visible').count(), wide ? 8 : OBJECTS); assert.deepEqual(await outside(place), []);
  // Ordinary names keep the rows and the columns of the model.
  if (size[0] > 700) assert.deepEqual(await at('desk:mail').evaluate((c) => [c.offsetHeight, getComputedStyle(c.parentElement).gridTemplateColumns.split(' ').length]), [84, 6]);
  await at('desk:board').dblclick(); await at('conf:c-long-2', 'board').waitFor(); assert.deepEqual(await outside(win('board')), []);
  await close();
});
check('Bulletin Boards has its height while its list is still on its way, and no icon is pressed together', async () => {
  const names = ['W'.repeat(60), 'Games and Stories'], tree = world({})('GET', '/api/desk/board');
  const all = [...tree.conferences, ...names.map((name, i) => ({ id: `c-long-${i}`, name, parent: null, about: '', icon: 'board', kind: 'talk', open: true, last: 0, at: NOW, order: 10 + i }))];
  const { page, win, at, close } = await visit({ size: [1280, 800], own: (method, path) => (path === '/api/desk/board' ? { ...tree, conferences: all } : undefined) });
  let go = () => {}; const held = new Promise((ok) => { go = ok; });
  await page.route(/api\/conferences\//, async (r) => { await held; await r.continue().catch(() => {}); });
  const sizes = () => win('board').evaluate((w) => [w.offsetHeight, w.querySelector('.grid').offsetHeight]);
  await at('desk:board').dblclick(); await at('conf:c-long-1', 'board').waitFor(); await page.waitForTimeout(500); const early = await sizes();
  go(); await settled(page); await page.waitForTimeout(300); assert.deepEqual(early, await sizes());
  await close();
});
check('no window stands wholly behind the Desktop', async () => {
  const { page, win, at, close } = await visit({ size: [1280, 800] }), box = (key) => win(key).evaluate((w) => [w.offsetLeft, w.offsetTop, w.offsetWidth, w.offsetHeight]), first = {};
  for (const key of ['settings', 'help', 'search', 'offline']) {
    if (key === 'settings' || key === 'offline') await menu(page, key); else await at(`desk:${key}`).dblclick();
    await win(key).waitFor(); await page.waitForTimeout(300); first[key] = await box(key); await win('desktop').locator('.title').click({ position: { x: 60, y: 8 } });
    const seen = await win(key).evaluate((w) => { const r = w.getBoundingClientRect();
      for (let x = r.left + 2; x < r.right; x += 8) for (let y = r.top + 2; y < r.bottom; y += 8) if (w.contains(document.elementFromPoint(x, y))) return true;
      return false; });
    assert.equal(seen, true, key); assert.notDeepEqual(await box(key), first[key]);
  }
  // « Restore Window Positions », pressed on the Desktop, puts each one back at its first place, in front of the Desktop.
  await menu(page, 'restore-positions'); await page.waitForTimeout(300);
  for (const key of Object.keys(first)) assert.deepEqual(await box(key), first[key], key);
  assert.equal(await win('desktop').evaluate((w) => w.style.zIndex), '1'); assert.equal(await page.locator('.window.active').getAttribute('data-win'), 'offline');
  await close();
});
check('an address that shows nothing says it in words that a person sees, on a wide screen and on a phone', async () => {
  // The page of a closed country has the same body and the same sheets.
  for (const [width, height] of [[1280, 800], [375, 812]]) {
    const { page, close } = await profile(browser, { now: NOW, viewport: { width, height } });
    await page.goto(`${server.base}/404.html`);
    for (const words of [page.locator('h1'), page.getByRole('link')]) assert.equal(await words.isVisible(), true, `at ${width}`);
    await close();
  }
});
check('News that did not come returns by itself when the board has something new', async () => {
  const { page, win, at, close } = await visit();
  state.down = /c-news\/posts/; await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await win('desktop').locator('[data-go="retry"]').waitFor();
  state.down = null; for (const l of lines) l.send(JSON.stringify({ say: 'board', v: 99, here: 1 }));
  await at('post:c-news:4').waitFor(); assert.equal(await win('desktop').locator('[data-go="retry"]').count(), 0);
  await close();
});
check('a visitor whose list of conferences does not come is told, and can try again', async () => {
  const { page, win, at, close } = await visit({ visitor: true, open: 'desktop' });
  state.down = /desk\/board/; await page.goto(`${server.base}/#open=desktop`); await page.reload(); await page.locator('#stage[data-ready]').waitFor();
  await win('desktop').locator('[data-go="retry"]').waitFor(); assert.equal((await win('desktop').innerText()).includes('no news yet'), false);
  assert.equal(await whole(page), true, 'the button is cut');
  state.down = null; await press(page, 'desktop', 'retry'); await at('post:c-news:4').waitFor();
  await close();
});
check('a visitor who opens the conferences again sees the one that was made since, and a member asks nothing twice', async () => {
  const late = { id: 'c-late', name: 'Late Arrivals', parent: null, about: '', icon: 'board', kind: 'talk', last: 0, open: true }, own = (method, path, input) => {
    if (path !== '/api/desk/board' || !made) return undefined; const got = board(method, path, input) ?? rest(method, path, input); return { ...got, v: got.v + 1, conferences: [...got.conferences, late] }; };
  let made = false;
  for (const visitor of [true, false]) {
    made = false; const { page, win, at, close } = await visit({ visitor, open: 'desktop', own }), asked = () => sent('GET /api/desk/board').length;
    await at('desk:board').dblclick(); await at('conf:c-harbour', 'board').waitFor(); assert.equal(await at('conf:c-late', 'board').count(), 0); await shut(page, 'board');
    made = true; const before = asked(); await at('desk:board').dblclick(); await win('board').waitFor();
    if (visitor) await at('conf:c-late', 'board').waitFor(); else { await at('conf:c-harbour', 'board').waitFor(); assert.equal(asked(), before, 'a member asks again'); }
    await close(); } });
check('F033 a press on a column sorts News on the board, and again the other way', async () => {
  const { page, win, close } = await visit(), first = () => win('desktop').locator('[data-item^="post:"]').first().getAttribute('data-item');
  await win('desktop').locator('[data-item^="post:"]').first().waitFor(); assert.equal(await first(), 'post:c-news:4');
  const head = win('desktop').getByRole('button', { name: 'Subject' });
  await head.click(); await until(async () => (await first()) === 'post:c-news:3'); await head.click(); await until(async () => (await first()) === 'post:c-news:1');
  assert.ok(sent('GET /api/conferences/c-news/posts').some((q) => q.sort === 'subject'));
  // An order that does not come leaves the rows as they are, and the heading says the order that they have.
  const says = () => win('desktop').locator('.cols [aria-sort]').evaluateAll((all) => all.map((e) => [e.dataset.sort, e.getAttribute('aria-sort')]));
  assert.deepEqual(await says(), [['subject', 'descending']]); state.down = /c-news\/posts/; await win('desktop').getByRole('button', { name: 'Size' }).click();
  await until(async () => /try again/i.test(await win('desktop').innerText())); assert.deepEqual([await says(), await first()], [[['subject', 'descending']], 'post:c-news:1']);
  state.down = null; await win('desktop').getByRole('button', { name: 'Size' }).click(); await until(async () => JSON.stringify(await says()) === '[["size","ascending"]]');
  await close();
});
/** News with sixty posts, by pages of twenty, in the order that is asked. */
const LONG = Array.from({ length: 160 }, (_, i) => ({ n: i + 1, from: { id: 'p_mara', name: 'Mara Chen' }, subject: `Tide table ${String(i + 1).padStart(2, '0')}`, at: NOW - (60 - i) * 60_000,
  size: 1024, files: 0, state: 'live', thread: i + 1, parent: null, depth: 0 }));
const longNews = (method, path, asked) => {
  if (method !== 'GET' || !/^\/api\/conferences\/c-(news|bulletins)\/posts$/.test(path)) return undefined;
  const rows = asked?.sort && String(asked.down) !== 'true' ? LONG : [...LONG].reverse(), from = asked?.before ? rows.findIndex((r) => r.n < Number(asked.before)) : Number(asked?.next ?? 0);
  const more = from + 20 < rows.length; return { v: LONG.length, last: LONG.length, rows: rows.slice(from, from + 20), more, ...(asked?.sort && more ? { next: String(from + 20) } : {}) };
};
check('News goes on as the list goes down, also after a press on a heading, and a part that did not come is asked for again', async () => {
  // A list whose end is in sight asks for the next part by itself, once or twice: the counts are « at least ».
  const { page, win, close } = await visit({ own: longNews }), posts = win('desktop').locator('[data-item^="post:"]'), have = (n) => until(async () => (await posts.count()) >= n, 8_000);
  const down = () => win('desktop').locator('.below').evaluate(async (e) => { const frame = () => new Promise((go) => { requestAnimationFrame(() => requestAnimationFrame(go)); });
    e.scrollTop = e.scrollHeight; await frame(); e.scrollTop = 0; await frame(); });
  await have(20); await down(); await have(40);
  // The first page of another order has as many rows as the first page of this one.
  await win('desktop').getByRole('button', { name: 'Subject' }).click(); await until(async () => (await posts.first().getAttribute('data-item')) === 'post:c-news:1'); await down(); await have(40);
  await page.waitForTimeout(400); const had = await posts.count();
  state.down = /c-news\/posts/; await down(); await until(async () => /again/i.test(await win('desktop').locator(':scope > .status').innerText()), 8_000); assert.equal(await posts.count(), had);
  state.down = null; await page.waitForTimeout(3_100); await down(); await have(had + 1);
  await close();
});
each('the focus stays on the name above the icons when somebody posts', async (look) => {
  const { page, win, close } = await visit({ look }), name = win('desktop').locator('.summary button'), asked = () => sent('GET /api/desk/board').length;
  await name.focus(); const before = asked(); for (const l of lines) l.send(JSON.stringify({ say: 'board', v: 99, here: 1 }));
  await until(() => asked() > before); await page.waitForTimeout(300); assert.equal(await name.evaluate((n) => n === document.activeElement), true);
  await close();
});
each('a visitor sees the same Desktop, and what needs an account offers to sign in', async (look) => {
  const { page, win, at, said, close } = await visit({ look, visitor: true, open: 'desktop' });
  assert.equal(await win('desktop').locator('[data-item^="desk:"]').count(), OBJECTS);
  const free = await win('desktop').locator('[data-item^="desk:"]').evaluateAll((all) => all.filter((e) => !/needs an account/.test(e.getAttribute('aria-label'))).map((e) => e.dataset.item.slice(5)));
  assert.deepEqual(free, ['board', 'news', 'search', 'support', 'help']);
  assert.equal(await win('desktop').locator('.banner [data-go="login"]:visible').count(), 1);
  await at('desk:help').dblclick(); await win('help').waitFor(); await shut(page, 'help');
  await menu(page, 'settings'); await win('settings').locator('[data-go="login"]').waitFor();
  await at('post:c-news:4').waitFor(); assert.equal(sent('GET /api/conferences/c-news/posts').length, 1, 'News is asked once');
  assert.deepEqual(sent('GET /api/desk'), []); assert.deepEqual(said, []);
  await close();
});
for (const [name, size] of [['a wide screen', [960, 680]], ['a phone', [375, 812]]]) {
  each(`six screens on ${name}: nothing sideways, no small target, each control has a name`, async (look) => {
    for (const key of ['desktop', 'board', 'settings', 'icons', 'offline', 'help']) {
      const { page, said, close } = await visit({ look, size, shortcuts: [HARBOUR], open: key === 'desktop' ? '' : key });
      await page.locator(`#w-${key}`).waitFor(); await settled(page);
      const { over: wide, small, nameless, refused } = await page.evaluate(measured);
      // The strip of commands slides sideways on a phone, inside its own band.
      const tools = await page.evaluate(() => { const t = document.querySelector('.window.active .toolbar'); return !!t && getComputedStyle(t).overflowX === 'auto'; });
      const over = tools ? wide.filter((o) => !/^(div\.toolbar|button\.tool|i\.glyph|img)/.test(o)) : wide;
      assert.deepEqual({ key, over, small, nameless, refused, said }, { key, over: [], small: [], nameless: [], refused: [], said: [] });
      await close();
    }
  });
}

let bad = 0;
for (const [name, run] of checks) {
  const late = new Promise((_, no) => { setTimeout(() => no(new Error('no answer in 90 seconds')), 90_000).unref(); });
  try { await Promise.race([run(), late]); console.log(`ok    ${name}`); } catch (e) { bad++; console.log(`FAILS ${name}\n      ${String(e.message ?? e).split('\n').slice(0, 14).join('\n      ')}`); }
  for (const left of browser.contexts()) await left.close();
}
await browser.close(); await server.close();
console.log(`\n${checks.length - bad} of ${checks.length} checks pass`);
process.exitCode = bad ? 1 : 0;
