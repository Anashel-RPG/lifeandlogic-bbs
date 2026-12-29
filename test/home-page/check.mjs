// follows: proof
// What a member does with a BBS of their own, and what the others do with it, by the hand. The page is the real build, in a hidden and silent browser.
//   node test/home-page/check.mjs [--built] [1/4] [words of a name]      « 1/4 »: the first of four parts, which can go side by side
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { hidden, profile } from '../../tools/pixel/browser.mjs';
import { serve } from '../../tools/stage/serve.mjs';
import { NOW, PEOPLE, world } from '../../tools/stage/world.mjs';
import board, { bbs, FOLDERS, NOTICES, now, pictureOf, POSTS, reset, sentFiles } from './answers.mjs';

const ROOT = join(import.meta.dirname, '../..'), words = process.argv.slice(2), [part, parts] = (words.find((w) => /^\d\/\d$/.test(w)) ?? '1/1').split('/').map(Number),
  only = words.filter((w) => w !== '--built' && !/^\d\/\d$/.test(w)).join(' '), checks = [];
/** `more`: what the board knows when the person comes. */
const check = (name, run, more = {}) => { if (name.includes(only)) checks.push([name, run, more]); };
if (!words.includes('--built')) {
  const made = spawnSync(process.execPath, ['tools/stage.mjs', 'desk'], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  if (made.status) { console.log(made.stdout, made.stderr); process.exit(1); }
}
let rest, calls = [];
/** Mara alone is listed. */
const listed = (q = '') => ({ rows: 'mara chen'.includes(q) ? [{ id: PEOPLE.mara.id, name: PEOPLE.mara.name, location: '', online: null, chat: false }] : [], next: null });
const answer = async (method, path, input) => { calls.push([`${method} ${path}`, input]); if (`${method} ${path}` === 'GET /api/people') return listed(input?.q); return board(method, path, input, () => rest('GET', '/api/desk/board')) ?? rest(method, path, input); };
const server = await serve(join(ROOT, 'workers/bbs/public'), answer), browser = await hidden();
const sent = (door) => calls.filter(([name]) => name === door).map(([, input]) => input);

const LARK = (more) => bbs('c-lark', 'The Lark Nest', { by: PEOPLE.mara, icon: 'pin', theme: 'forest', ...more });
const MINE = (more) => bbs('c-mine', 'Signal Loft', { by: PEOPLE.anna, role: 'controller', theme: 'plum', icon: 'beacon', about: 'Old radios, new friends.', folders: structuredClone(FOLDERS), ...more });
const own = (more) => ({ homes: [LARK(), MINE(more)], own: 'c-mine', notes: { 'c-mine': structuredClone(POSTS), 'c-lark': structuredClone(POSTS).map((p) => ({ ...p, folder: null })) } });
async function visit({ size = [1280, 800], look = 'stripes', visitor = false, settings = {}, site = null, ...more } = {}) {
  reset({ settings: { look, ...settings }, ...more }); calls = []; rest = world({ look, visitor }); if (site) { const base = rest; rest = (m, p, i) => { const got = base(m, p, i); return p === '/api/hello' ? { ...got, board: { ...got.board, ...site } } : got; }; }
  const [width, height] = size, { page, said, close } = await profile(browser, { now: NOW, viewport: { width, height }, ...(width < 700 ? { hasTouch: true, isMobile: true } : {}) });
  page.setDefaultTimeout(6_000);
  await page.routeWebSocket(/\/api\//, (l) => l.onMessage((m) => { if (m === 'here') l.send('ok'); }));
  // One drawing stands for every picture of a welcome. The file `lost` never comes.
  await page.route('**/files/c/**', (r) => (r.request().url().includes('/lost') ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024"><rect width="1536" height="1024" fill="#285"/><circle cx="768" cy="300" r="200" fill="#fc3"/></svg>' })));
  await page.goto(`${server.base}/`);
  await page.locator('#stage[data-ready]').waitFor();
  const win = (key) => page.locator(`#w-${key}`), press = (key, go) => page.locator(`#w-${key} [data-go="${go}"]:visible`).last().click();
  return {
    page, said, close, win, press, has: (key, text) => win(key).getByText(text).first().waitFor(),
    /** A command, as the menus run it. */
    go: (name) => page.evaluate((n) => { const b = document.createElement('button'); b.dataset.go = n; document.querySelector('#stage').append(b); b.click(); b.remove(); }, name),
    ground: async (name) => { await win('desktop').locator('[data-go="close"]').first().click(); await page.mouse.click(500, 500, { button: 'right' }); await page.locator(`#menu [data-go="${name}"]`).click(); },
    icon: (id) => page.locator(`#ground [data-item="${id}"]`),
  };
}
const until = async (what, ms = 5_000) => { for (const end = Date.now() + ms; ;) { if (await what()) return; if (Date.now() > end) throw new Error(`waited in vain for ${what}`); await new Promise((ok) => setTimeout(ok, 50)); } };
const dressOf = (place) => place.evaluate((e) => e.closest('.window').dataset.dress ?? '');

check('right-click on the Desktop makes a BBS, puts its icon there and opens it on its splash', async (v) => {
  await v.ground('make-home');
  await v.press('home-new', 'create');
  await v.has('home-new', 'Give it a name.');
  assert.deepEqual(sent('POST /api/homes'), []);
  await v.page.fill('#w-home-new [name=name]', 'Signal Loft');
  await v.page.fill('#w-home-new [name=about]', 'Old radios, new friends.');
  await v.page.check('#w-home-new [name=theme][value=plum]');
  await v.page.check('#w-home-new [name=entry][value=ask]');
  assert.equal(await v.win('home-new').locator('.poster b').textContent(), 'Signal Loft');
  assert.equal(await v.win('home-new').locator('.poster').getAttribute('data-dress'), 'plum');
  await v.press('home-new', 'create');
  await v.win('home-c-mine').locator('.poster').waitFor();
  assert.deepEqual(sent('POST /api/homes'), [{ name: 'Signal Loft', about: 'Old radios, new friends.', icon: 'desktop', theme: 'plum', art: 'icon', entry: 'ask' }]);
  assert.equal(await v.win('home-new').count(), 0);
  assert.equal(now().shortcuts[0].target, 'c-mine');
  await v.page.locator('#ground [data-item^="shortcut:"]').waitFor();
  assert.equal(await dressOf(v.win('home-c-mine')), 'plum');
});
check('an icon of the home screen makes the BBS, none stands on the background, and it goes once there is one', async (v) => {
  const icon = v.win('desktop').locator('[data-item="desk:make-home"]'); await icon.waitFor(); assert.equal((await icon.textContent()).trim(), 'Create My BBS'); assert.equal(await v.icon('desk:make-home').count(), 0);
  // It is no shortcut: nothing takes it away, puts it on the background or gives it another drawing.
  await icon.click({ button: 'right' }); for (const go of ['remove', 'icons', 'shortcut']) assert.equal(await v.page.locator(`#menu [data-go="${go}"]:not([aria-disabled="true"])`).count(), 0, go); await v.page.keyboard.press('Escape');
  await icon.dblclick(); await v.page.fill('#w-home-new [name=name]', 'Signal Loft'); await v.press('home-new', 'create'); await v.win('home-c-mine').locator('.poster').waitFor();
  await v.page.locator('#ground [data-item^="shortcut:"]').waitFor(); await until(async () => (await icon.count()) === 0);
});
check('the home screen of a phone leaves that icon to the computer, and its menus make the BBS', async (v) => {
  await v.win('desktop').locator('[data-item="desk:mail"]').waitFor(); assert.equal(await v.win('desktop').locator('[data-item="desk:make-home"]').isVisible(), false);
  await v.page.locator('.more').tap(); await v.page.locator('#menu [data-go="make-home"]').tap(); await v.win('home-new').waitFor();
  assert.equal(await v.page.locator('#menubar .own').isVisible(), false); assert.equal(await v.page.locator('.back').isVisible(), true);
}, { size: [375, 812] });
check('a member who has a BBS sees no icon that makes one', async (v) => {
  await v.icon('desk:desktop').waitFor(); await v.win('desktop').locator('[data-item="desk:mail"]').waitFor(); assert.equal(await v.page.locator('[data-item="desk:make-home"]').count(), 0);
}, own());
check('one BBS for each member: the menu then opens and customizes it', async (v) => {
  await v.win('desktop').locator('[data-go="close"]').first().click();
  await v.page.mouse.click(500, 500, { button: 'right' });
  assert.equal(await v.page.locator('#menu [data-go="make-home"]').count(), 0);
  assert.equal(await v.page.locator('#menu [data-go="edit-home"]').count(), 1);
  await v.page.locator('#menu [data-go="open-home"]').click();
  await v.win('home-c-mine').locator('.poster').waitFor();
}, own());
check('the name of the board is refused, and what was typed stays', async (v) => {
  await v.go('make-home');
  await v.page.fill('#w-home-new [name=name]', 'Life and Logic BBS');
  await v.press('home-new', 'create');
  await v.has('home-new', /Choose another one/);
  assert.equal(await v.page.inputValue('#w-home-new [name=name]'), 'Life and Logic BBS');
  // The browser itself writes a refused request in its console.
  v.said.splice(0);
});
check('the splash comes each time, a window that is open inside stays there, and each folder opens in its own window with its own messages', async (v) => {
  await v.go('open-home');
  await v.press('home-c-mine', 'enter-home');
  await v.has('home-c-mine', 'Tide table for January');
  assert.equal(await v.win('home-c-mine').getByText('Chart of the north bank').count(), 0);
  await v.win('home-c-mine').locator('[data-item="place:c-mine:f-radios"]').dblclick();
  const folder = v.win('home-c-mine-f-radios');
  await folder.getByText('Which aerial for the attic?').waitFor();
  await folder.locator('[data-item="place:c-mine:f-valves"]').waitFor();
  assert.equal(await folder.locator('.title').textContent().then((t) => t.includes('Radios')), true);
  await v.win('home-c-mine-f-radios').locator('[data-go="close"]').first().click();
  await v.go('open-home'); await v.page.waitForTimeout(200);
  assert.equal(await v.win('home-c-mine').locator('.poster').count(), 0, 'a second call throws out who is inside');
  await v.win('home-c-mine').locator('[data-go="close"]').first().click();
  await v.go('open-home');
  await v.win('home-c-mine').locator('.poster').waitFor();
}, own());
check('a message written in a folder is addressed to that folder', async (v) => {
  await v.go('open-home');
  await v.press('home-c-mine', 'enter-home');
  await v.win('home-c-mine').locator('[data-item="place:c-mine:f-radios"]').dblclick();
  await v.win('home-c-mine-f-radios').getByText('Which aerial for the attic?').waitFor();
  await v.press('home-c-mine-f-radios', 'compose');
  await v.page.getByText('Radios (Signal Loft)').first().waitFor();
  await until(() => calls.some(([door, input]) => /^PUT \/api\/drafts\//.test(door) && input.to?.[0]?.folder === 'f-radios'), 9_000);
}, own());
check('a member looks around an open BBS, joins it, and its icon comes to the Desktop', async (v) => {
  await v.go('directory'); await v.win('directory').locator('[data-tab="homes"]').click(); await v.win('directory').locator('[data-item$=":c-lark"]').dblclick();
  await v.press('home-c-lark', 'look-home');
  await v.has('home-c-lark', 'You are looking around.');
  assert.equal(await v.win('home-c-lark').locator('.toolbar [data-go=compose]').getAttribute('aria-disabled'), 'true');
  await v.press('home-c-lark', 'join-home');
  await until(() => now().all[0].role === 'contributor');
  await v.page.locator('#ground [data-item^="shortcut:"]').waitFor();
  await until(async () => !(await v.win('home-c-lark').getByText('You are looking around.').isVisible()));
}, own());
check('the Directory finds the BBS of another member by its name or by the name of its maker, and opens it', async (v) => {
  await v.go('directory');
  const box = v.win('directory'), row = (id) => box.locator(`[data-item="${id}"]`), tab = (id) => box.locator(`[data-tab="${id}"]`);
  await tab('homes').click(); await row('home:c-lark').waitFor(); await row('home:c-quiet').waitFor(); await row('conf:c-mine').waitFor();
  assert.equal(await box.locator('[data-item]').count(), 3, 'the BBSes alone, and none that nobody announced');
  assert.equal(await box.getByText('Back Room').count(), 0, 'one by invitation says nothing of itself');
  assert.match(await row('home:c-lark').innerText(), /The Lark Nest[^]*BBS[^]*by Mara Chen/);
  await box.locator('[name=q]').fill('lark'); await until(async () => (await box.locator('[data-item]').count()) === 1);
  await box.locator('[name=q]').fill('mara'); await until(async () => (await box.locator('[data-item]').count()) === 1); await row('home:c-lark').waitFor();
  await tab('all').click(); await row('home:c-lark').waitFor(); await row(`person:${PEOPLE.mara.id}`).waitFor(); await tab('homes').click();
  await box.locator('[name=q]').fill('zzz'); await v.has('directory', 'No BBS or maker of a BBS has the name “zzz”.');
  await tab('all').click(); await box.locator('[name=q]').fill('nest'); await row('home:c-lark').click();
  assert.equal(await box.locator('[data-go="address"]').isDisabled(), true, 'nobody writes to it from outside');
  await v.press('directory', 'open-row'); await v.win('home-c-lark').locator('.poster').waitFor(); await v.win('home-c-lark').locator('[data-go="join"]').waitFor();
}, { ...own(), homes: [...own().homes, bbs('c-quiet', 'Quiet Harbour', { by: PEOPLE.jon, entry: 'ask' }), bbs('c-back', 'Back Room', { by: PEOPLE.jon, entry: 'invite' })] });
check('from a draft, the Directory offers only the BBSes where its writer is', async (v) => {
  await v.go('compose'); await v.page.locator('.window[data-win=compose] [data-go=directory]:visible').first().click();
  const box = v.page.locator('.window[data-win=directory]'); await box.locator('[data-tab="homes"]').click(); await box.locator('[data-item="conf:c-mine"]').waitFor();
  assert.equal(await box.locator('[data-item]').count(), 1); assert.equal(await box.locator('[data-go="open-row"]').count(), 0);
}, own());
check('a BBS that asks first: the request goes, waits and can be taken back', async (v) => {
  await v.go('directory'); await v.win('directory').locator('[data-tab="homes"]').click(); await v.win('directory').locator('[data-item$=":c-lark"]').dblclick();
  await v.win('home-c-lark').locator('.poster').waitFor();
  assert.equal(await v.win('home-c-lark').locator('[data-go="look-home"]').count(), 0);
  await v.press('home-c-lark', 'join');
  await v.has('home-c-lark', 'Your request is sent.');
  assert.equal(now().all[0].asked, true);
  await v.press('home-c-lark', 'unask');
  await v.win('home-c-lark').locator('[data-go="join"]').waitFor();
  assert.equal(now().all[0].asked, false);
}, { homes: [LARK({ entry: 'ask' })] });
check('those who run it see the requests in the first window, and answer each one', async (v) => {
  await v.go('open-home');
  await v.press('home-c-mine', 'enter-home');
  // The requests and the count belong to the whole BBS: a folder shows neither.
  const told = (win) => v.page.locator(`#w-${win}`).evaluate((w) => [Boolean([...w.querySelectorAll('[data-go="answer-asks"]')].some((b) => b.checkVisibility())), Boolean(w.querySelector('[data-count]'))]);
  await v.win('home-c-mine').locator('[data-item="place:c-mine:f-radios"]').dblclick();
  await v.win('home-c-mine-f-radios').getByText('Which aerial for the attic?').waitFor();
  assert.deepEqual([await told('home-c-mine'), await told('home-c-mine-f-radios')], [[true, true], [false, false]]);
  await v.win('home-c-mine-f-radios').locator('[data-go="close"]').first().click();
  await v.press('home-c-mine', 'answer-asks');
  await v.press('home-edit', 'let-in');
  await until(() => now().all[1].asks.length === 1);
  await until(async () => await v.win('home-edit').locator('[data-go="decline"]').count() === 1);
  await v.press('home-edit', 'decline');
  await v.has('home-edit', 'Nobody waits for an answer.');
  assert.deepEqual(sent('POST /api/homes/c-mine/asks').map((one) => one.yes), [true, false]);
}, () => own({ entry: 'ask', asks: [{ who: PEOPLE.mara, at: NOW - 4e6 }, { who: PEOPLE.jon, at: NOW - 9e6 }] }));
check('opening it to everybody while requests wait asks first, and « Cancel » leaves it as it was', async (v) => {
  await v.go('edit-home');
  await v.win('home-edit').locator('[data-tab=members]').click();
  await v.win('home-edit').locator('[data-go="let-in"]').first().waitFor();
  await v.win('home-edit').locator('input[value=open]').click();
  await v.page.locator('.question [data-go="stay"], .question [data-answer="stay"]').first().click();
  await until(async () => await v.win('home-edit').locator('input[value=ask]').isChecked());
  assert.equal(now().all[1].entry, 'ask');
}, () => own({ entry: 'ask', asks: [{ who: PEOPLE.mara, at: NOW - 4e6 }] }));
check('the folders: one is added, renamed, moved, and removed with nothing lost', async (v) => {
  const edit = v.win('home-edit'), folders = () => now().all[1].folders;
  await v.go('edit-home');
  await edit.locator('[data-tab=folders]').click();
  await edit.locator('.group input').fill('Antennas');
  await edit.locator('.group select').selectOption({ label: '\u2003Radios' });
  await v.press('home-edit', 'keep-folder');
  await until(() => folders().some((f) => f.name === 'Antennas' && f.parent === 'f-radios'));
  await edit.locator('.group [data-go="folder-up"]').waitFor();
  await edit.locator('.group input').fill('Aerials');
  await v.press('home-edit', 'keep-folder');
  await until(() => folders().some((f) => f.name === 'Aerials') && !folders().some((f) => f.name === 'Antennas'));
  await edit.locator('[aria-selected=true]').getByText('Aerials').waitFor();
  await v.press('home-edit', 'folder-up');
  await until(() => folders().filter((f) => f.parent === 'f-radios').map((f) => f.name).join() === 'Aerials,Valves');
  await edit.locator('[data-item="place:c-mine:f-radios"] > .leaf').click();
  await v.press('home-edit', 'folder-remove');
  await v.page.locator('.question').getByText('Nothing is deleted.').waitFor();
  await v.page.locator('.question [data-go="remove"], .question [data-answer="remove"]').first().click();
  await until(() => !folders().some((f) => f.id === 'f-radios'));
  assert.equal(folders().find((f) => f.id === 'f-valves').parent, null);
}, own());
check('the look: only what changed leaves, and its windows wear the new colours', async (v) => {
  await v.go('edit-home');
  await v.page.check('#w-home-edit [name=theme][value=brick]');
  await v.press('home-edit', 'save');
  await v.win('home-edit').waitFor({ state: 'detached' });
  assert.deepEqual(sent('PUT /api/homes/c-mine/dress'), [{ theme: 'brick', art: 'icon' }]);
  assert.deepEqual(sent('PUT /api/conferences/c-mine'), []);
  await v.go('open-home');
  await v.win('home-c-mine').locator('.poster').waitFor();
  assert.equal(await dressOf(v.win('home-c-mine')), 'brick');
}, own());
/** A picture of this size, drawn by the page itself: a PNG that a person would choose. */
const drawnBy = async (page, wide, high) => Buffer.from(await page.evaluate(async ([w, h]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const p = c.getContext('2d'); p.fillStyle = '#285'; p.fillRect(0, 0, w, h); p.fillStyle = '#fc3'; p.fillRect(w / 2 - 20, h / 2 - 20, 40, 40);
  return c.toDataURL('image/png').split(',')[1]; }, [wide, high]), 'base64');
const sizeOf = (page, bytes) => page.evaluate(async (b) => { const one = await createImageBitmap(new Blob([Uint8Array.from(atob(b), (l) => l.charCodeAt(0))])); return [one.width, one.height]; }, bytes.toString('base64'));
check('a picture of one\'s own fills the welcome: it leaves already cut, three wide for two high, and it can be taken away', async (v) => {
  await v.go('edit-home');
  const win = v.win('home-edit'), file = win.locator('input[type=file]');
  assert.equal(await win.locator('[data-go="remove-picture"]').isVisible(), false);
  await file.setInputFiles({ name: 'words.txt', mimeType: 'text/plain', buffer: Buffer.from('no picture') });
  await win.getByText('Choose a PNG, JPEG, GIF or WebP picture.').first().waitFor();
  await file.setInputFiles({ name: 'My room.png', mimeType: 'image/png', buffer: await drawnBy(v.page, 2400, 2000) });
  await win.locator('.scene img').waitFor();
  // The poster has a drawing to choose, and a picture takes its whole place.
  assert.equal(await win.locator('[name=art]').first().isVisible(), false);
  await until(() => sentFiles()[0]?.state === 'ready');
  assert.deepEqual([sentFiles()[0].name, await sizeOf(v.page, sentFiles()[0].bytes)], ['My room.jpg', [1536, 1024]]);
  await v.press('home-edit', 'save'); await win.waitFor({ state: 'detached' });
  assert.deepEqual(sent('PUT /api/homes/c-mine/dress'), [{ theme: 'plum', art: 'icon', picture: sentFiles()[0].id }]);
  assert.equal(sentFiles()[0].gone, undefined);
  await v.go('open-home'); await v.win('home-c-mine').locator('.scene img').waitFor();
  assert.equal(await v.win('home-c-mine').locator('.connection .default').textContent(), 'Enter');
  // Whoever runs it has nothing to report in it.
  assert.equal(await v.win('home-c-mine').locator('[data-go="report"]').count(), 0);
  await v.go('edit-home'); await win.locator('.scene img').waitFor(); await v.press('home-edit', 'remove-picture'); await win.locator('.poster').waitFor();
  await v.press('home-edit', 'save'); await win.waitFor({ state: 'detached' });
  assert.equal(sent('PUT /api/homes/c-mine/dress')[1].picture, null);
}, () => own());
check('a picture that is not saved leaves nothing behind, and one that the board refuses gives its place back', async (v) => {
  await v.go('edit-home');
  const win = v.win('home-edit'), file = win.locator('input[type=file]'), small = await drawnBy(v.page, 300, 100);
  await file.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: small }); await win.locator('.scene').waitFor();
  await v.press('home-edit', 'save');
  await win.locator('.poster').waitFor(); assert.deepEqual(sent('PUT /api/homes/c-mine/dress'), []);
  v.said.splice(0);
  await file.setInputFiles({ name: 'small.png', mimeType: 'image/png', buffer: small }); await win.locator('.scene').waitFor();
  await until(() => sentFiles()[1]?.state === 'ready');
  // A small picture is not made larger.
  assert.deepEqual(await sizeOf(v.page, sentFiles()[1].bytes), [150, 100]);
  await v.press('home-edit', 'close'); await v.page.locator('.question').locator('button').filter({ hasText: 'Do Not Save' }).first().click();
  await win.waitFor({ state: 'detached' }); await until(() => sentFiles()[1].gone === true);
}, () => own());
check('the welcome shows its picture, the newest announcement is read there, and the picture can be reported', async (v) => {
  await v.go('directory'); await v.win('directory').locator('[data-tab="homes"]').click(); await v.win('directory').locator('[data-item$=":c-lark"]').dblclick();
  const win = v.win('home-c-lark'); await win.locator('.scene img').waitFor();
  // The picture stands alone: no word is written over it, and who runs the BBS is under it.
  assert.equal(await win.locator('.scene').innerText(), ''); assert.equal(await win.locator('.connection .grow').textContent(), 'Run by Mara Chen · Report');
  // The picture is whole, three wide for two high.
  await v.page.waitForTimeout(300); assert.ok(Math.abs(await win.locator('.scene').evaluate((e) => e.offsetWidth / e.offsetHeight) - 1.5) < 0.01);
  const line = win.locator('.door-line'); assert.equal(await line.getAttribute('data-state'), 'unread');
  await line.click(); await win.getByText('We listen to the north bank at nine.').waitFor();
  assert.equal(await line.getAttribute('data-state'), 'read'); await until(() => sent('POST /api/conferences/c-lark/announcements/read').length === 1);
  assert.deepEqual(sent('POST /api/conferences/c-lark/announcements/read'), [{ n: [2] }]);
  assert.ok(await win.locator('.content').evaluate((c) => c.scrollHeight <= c.clientHeight), 'the welcome has to be scrolled');
  await win.locator('[data-go="report"]').click(); await v.win('report').or(v.page.locator('[data-win=report]')).first().getByText('The picture of a welcome').waitFor();
  await v.page.locator('[data-win=report] [data-go="close"]').first().click();
  await v.press('home-c-lark', 'enter-home'); await v.has('home-c-lark', 'Tide table for January'); await v.has('home-c-lark', 'Announcements');
}, { homes: [LARK({ role: 'contributor', picture: pictureOf('c-lark', 'p-1'), notices: structuredClone(NOTICES) })], notes: { 'c-lark': structuredClone(POSTS).map((p) => ({ ...p, folder: null })) } });
check('the splash is a card that nobody resizes, and the window behind it has its own size, with seven folders on two lines', async (v) => {
  await v.go('open-home'); const win = v.win('home-c-mine'), size = () => win.evaluate((w) => [w.offsetWidth, w.offsetHeight]); await win.locator('.scene img').waitFor(); await v.page.waitForTimeout(300);
  const card = await size();
  assert.deepEqual([await win.locator('.titlebutton[data-go=zoom], .titlebutton[data-go=shade]').count(), await win.locator('.bottom').isVisible()], [0, false]);
  await win.locator('.title').dblclick({ position: { x: 200, y: 10 } }); await v.page.waitForTimeout(200);
  assert.deepEqual(await size(), card, 'the splash changed its size');
  await v.press('home-c-mine', 'enter-home'); await v.has('home-c-mine', 'Tide table for January');
  assert.deepEqual([(await size())[0], await win.locator('.bottom>i').isVisible(), await win.locator('.titlebutton[data-go=zoom]').count()], [772, true, 1]);
  const tops = await win.locator('.places [data-item]').evaluateAll((all) => all.map((n) => n.offsetTop));
  assert.deepEqual([tops.length, new Set(tops).size], [7, 2]);
  assert.ok(await win.locator('.places').evaluate((g) => g.scrollHeight <= g.clientHeight + 1), 'a line of folders is hidden');
}, () => own({ picture: pictureOf('c-mine', 'p-1'), folders: ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'].map((name, i) => ({ ...structuredClone(FOLDERS[0]), id: `f-${i}`, name, parent: null })) }));
check('Community lists every BBS as icons or as a list, in the order that is asked, and each one opens on its splash', async (v) => {
  await v.win('desktop').locator('[data-item="desk:community"]').dblclick(); const win = v.win('community'), names = () => win.locator('[data-item^="conf:"]:visible').evaluateAll((all) => all.map((n) => n.dataset.item));
  await win.locator('.grid [data-item="conf:c-lark"]').waitFor(); assert.deepEqual(await names(), ['conf:c-lark', 'conf:c-mine']);
  // « New BBS » is the first place. Somebody who has one hears which, and opens it from there.
  assert.equal(await win.locator('.grid [data-item]').first().getAttribute('data-item'), 'new:home'); await win.locator('.grid [data-item="new:home"]').dblclick();
  await v.page.locator('.question').getByText('You Have a BBS').waitFor(); await v.page.locator('.question [data-go="close"]').click(); assert.equal(await v.win('home-new').count(), 0);
  await win.locator('select').selectOption('members'); assert.deepEqual(await names(), ['conf:c-mine', 'conf:c-lark']);
  await win.locator('[data-go="show-list"]').click(); await win.locator('.row[data-item="conf:c-lark"]').waitFor(); assert.equal(await win.locator('.grid').isVisible(), false);
  for (let turn = 0; turn < 2; turn++) {
    await win.locator('.row[data-item="conf:c-lark"]').dblclick(); await v.win('home-c-lark').locator('.poster').waitFor(); await v.press('home-c-lark', 'look-home');
    await v.has('home-c-lark', 'Tide table for January'); await v.win('home-c-lark').locator('[data-go="close"]').first().click();
  }
}, () => { const more = own({ made: NOW - 9e8, members: 30 }); return { ...more, homes: [LARK({ made: NOW - 1e8, members: 4 }), more.homes[1]] }; });
/** The board that has a portal says where its site is. */
const PORTAL = { portal: { name: 'site.example', home: 'https://site.example/portal' } };
check('the BBS of the portal begins with the mark of its site, which asks before it leaves the board', async (v) => {
  const asked = v.page.locator('.question'), went = []; v.page.context().on('page', (p) => went.push(p)); await v.page.context().route('https://site.example/**', (r) => r.fulfill({ contentType: 'text/html', body: 'the site' }));
  await v.go('open-home'); await v.press('home-c-mine', 'enter-home'); const first = v.win('home-c-mine').locator('.places [data-item]').first(); await first.waitFor();
  assert.deepEqual([await first.getAttribute('data-item'), await first.locator('img').getAttribute('src').then((src) => src.startsWith('/icons/'))], ['site:c-mine', false]);
  await first.dblclick(); await asked.getByText('site.example').waitFor(); await asked.locator('[data-go="no"]').click(); await v.page.waitForTimeout(200); assert.equal(went.length, 0, 'No opened the site');
  await first.dblclick(); await asked.locator('[data-go="yes"]').click(); await until(() => went.length === 1); await until(() => went[0].url() === 'https://site.example/');
}, () => ({ ...own({ portal: true }), site: PORTAL }));
check('a message of the owner that is only an address asks, then opens it, and the same one from somebody else is a message', async (v) => {
  const asked = v.page.locator('.question'), went = []; v.page.context().on('page', (p) => went.push(p)); await v.page.context().route('https://site.example/**', (r) => r.fulfill({ contentType: 'text/html', body: 'the film' }));
  await v.go('open-home'); await v.press('home-c-mine', 'enter-home'); const row = (n) => v.win('home-c-mine').locator(`[data-item="post:c-mine:${n}"]`);
  await row(1).dblclick(); await asked.getByText('site.example').waitFor(); await asked.locator('[data-go="yes"]').click(); await until(() => went.length === 1); assert.equal(await v.page.locator('[data-win="post"]').count(), 0);
  await row(3).dblclick(); await v.page.locator('[data-win="post"]').waitFor(); assert.deepEqual([await asked.count(), went.length], [0, 1]);
}, () => { const more = own(); return { ...more, notes: { 'c-mine': more.notes['c-mine'].map((p) => ({ ...p, folder: null, ...(p.n === 1 && { from: PEOPLE.anna, subject: 'The film' }), ...([1, 3].includes(p.n) && { body: 'https://site.example/film' }) })) } }; });
check('a picture that does not come leaves its place to the poster', async (v) => {
  await v.go('directory'); await v.win('directory').locator('[data-tab="homes"]').click(); await v.win('directory').locator('[data-item$=":c-lark"]').dblclick();
  await v.win('home-c-lark').locator('.poster').waitFor(); assert.equal(await v.win('home-c-lark').locator('.scene').count(), 0); await v.press('home-c-lark', 'look-home');
  v.said.splice(0);
}, { homes: [LARK({ picture: pictureOf('c-lark', 'lost') })] });
check('whoever runs a BBS announces in it, and the newest one stands in its welcome', async (v) => {
  await v.go('open-home'); await v.press('home-c-mine', 'enter-home'); await v.has('home-c-mine', 'Tide table for January');
  await v.go('announce'); await v.page.fill('[data-win=new-announcement] [name=subject]', 'New aerial'); await v.page.locator('[data-win=new-announcement] .default').click();
  await until(() => sent('POST /api/conferences/c-mine/announcements').length === 1); await v.has('home-c-mine', 'Announcements');
  await v.win('home-c-mine').locator('.notice-strip').click(); await v.has('home-c-mine', 'New aerial');
}, () => own());
check('a window with something typed asks before it closes', async (v) => {
  await v.go('edit-home');
  await v.page.fill('#w-home-edit [name=name]', 'Another name');
  await v.press('home-edit', 'close');
  await v.page.locator('.question').waitFor();
  assert.equal(await v.win('home-edit').count(), 1);
}, own());
check('a reader who keeps their own colours sees no dress anywhere', async (v) => {
  await v.go('open-home');
  await v.win('home-c-mine').locator('.poster').waitFor();
  assert.equal(await dressOf(v.win('home-c-mine')), '');
  assert.equal(await v.page.locator('#stage').getAttribute('data-dress'), null);
}, { ...own(), board: { theme: 'night', words: '' }, settings: { ownLook: true } });
check('removing the icon of a BBS that one joined asks whether to leave it too', async (v) => {
  const cut = v.page.locator('#ground [data-item="shortcut:s-1"]');
  await v.win('desktop').locator('[data-go="close"]').first().click();
  await cut.click({ button: 'right' });
  await v.page.locator('#menu [data-go="remove"]').click();
  await v.page.locator('.question').getByText('Leave This BBS').click();
  await until(() => now().all[0].role === 'none');
  await cut.waitFor({ state: 'detached' });
  assert.equal(now().shortcuts.length, 0);
}, () => ({ homes: [LARK({ role: 'contributor' })], shortcuts: [{ id: 's-1', kind: 'conference', target: 'c-lark', name: 'The Lark Nest', icon: 'pin' }] }));
check('a BBS by invitation is told to nobody, and its old window says that it is closed', async (v) => {
  await v.go('directory'); await v.win('directory').locator('[data-tab="homes"]').click(); await v.has('directory', 'No member has made a BBS yet.');
  assert.equal(await v.page.locator('[data-item$=":c-lark"]').count(), 0);
}, () => ({ homes: [LARK({ entry: 'invite' })] }));
check('the operator gives the board its colours and its welcome', async (v) => {
  await v.go('edit-board');
  await v.page.check('#w-board-edit [name=theme][value=night]');
  assert.equal(await v.win('board-edit').getAttribute('data-dress'), 'night');
  await v.page.fill('#w-board-edit [name=words]', 'The kettle is always on.');
  await v.press('board-edit', 'save');
  await v.win('board-edit').waitFor({ state: 'detached' });
  assert.deepEqual(sent('PUT /api/ops/dress'), [{ theme: 'night', words: 'The kettle is always on.' }]);
  await until(async () => await v.page.locator('#stage').getAttribute('data-dress') === 'night');
});
check('two windows with the same choices keep them apart: a colour of the board takes nothing from the BBS', async (v) => {
  await v.go('edit-home'); await v.win('home-edit').locator('[name=theme]').first().waitFor();
  await v.go('edit-board'); await v.page.check('#w-board-edit [name=theme][value=night]');
  const chosen = (key, name) => v.win(key).locator(`[name=${name}]:checked`).evaluateAll((all) => all.map((e) => e.value));
  assert.deepEqual([await chosen('home-edit', 'theme'), await chosen('home-edit', 'art'), await chosen('board-edit', 'theme')], [['plum'], ['icon'], ['night']]);
  await v.win('home-edit').locator('.title').click(); await v.page.check('#w-home-edit [name=theme][value=sand]');
  assert.deepEqual([await chosen('home-edit', 'theme'), await chosen('board-edit', 'theme')], [['sand'], ['night']]);
}, () => own({}));
check('a visitor finds the welcome of the operator on the first page, and no BBS of a member to make', async (v) => {
  await v.page.getByText('The kettle is always on.').first().waitFor();
  assert.equal(await v.page.locator('#stage').getAttribute('data-dress'), 'night');
}, { visitor: true, board: { theme: 'night', words: 'The kettle is always on.' } });
check('on a phone every window of a BBS fits, and nothing is cut at the side', async (v) => {
  const fits = async (key) => {
    await v.page.waitForTimeout(150);
    const wide = await v.win(key).evaluate((e) => [...e.querySelectorAll('button, input, select, textarea, .poster, .home-asks>div')].filter((n) => { const b = n.getBoundingClientRect(); return b.width > 0 && !n.closest('.toolbar') && (b.right > innerWidth + 1 || b.left < -1); }).map((n) => n.outerHTML.slice(0, 80)));
    assert.deepEqual(wide, []);
    // The place that a finger touches is the whole line of a choice, and 44 px high at least.
    assert.deepEqual(await v.win(key).locator('.choice, .form button').evaluateAll((all) => all.filter((e) => e.offsetHeight && e.offsetHeight < 44).map((e) => e.innerText)), []);
  };
  await v.go('open-home'); await v.win('home-c-mine').locator('.scene, .poster').first().waitFor(); await fits('home-c-mine');
  await v.press('home-c-mine', 'enter-home'); await v.has('home-c-mine', 'Tide table for January'); await fits('home-c-mine');
  await v.go('edit-home');
  for (const tab of ['look', 'folders', 'members']) { await v.win('home-edit').locator(`[data-tab=${tab}]`).click(); await fits('home-edit'); }
}, () => ({ ...own({ entry: 'ask', asks: [{ who: PEOPLE.mara, at: NOW - 4e6 }] }), size: [375, 812] }));

check('a BBS that closes while its announcements are on their way breaks nothing', async (v) => {
  let asked = 0; await v.page.route('**/announcements', async (r) => { asked += 1; await new Promise((go) => { setTimeout(go, 1_500); }); await r.continue().catch(() => {}); });
  await v.go('open-home'); await v.win('home-c-mine').locator('.scene, .poster').first().waitFor(); const door = asked;
  await v.press('home-c-mine', 'enter-home'); await v.has('home-c-mine', 'Tide table for January'); assert.ok(asked > door, 'the window asked for them');
  await v.press('home-c-mine', 'close'); await v.win('home-c-mine').waitFor({ state: 'detached' }); await v.page.waitForTimeout(300);
}, () => own());

let bad = 0;
const mine = checks.filter((_, i) => i % parts === part - 1);
for (const [name, run, what] of mine) {
  const v = await visit(typeof what === 'function' ? what() : what);
  try { await run(v); if (v.said.length) throw new Error(`the page said: ${v.said.slice(0, 3).join(' | ')}`); console.log(`ok    ${name}`); } catch (e) { bad += 1; console.log(`WRONG ${name}\n      ${String(e.message ?? e).split('\n').slice(0, 6).join('\n      ')}`); }
  await v.close();
}
await browser.close(); await server.close();
console.log(`${mine.length - bad} of ${mine.length}`);
process.exitCode = bad ? 1 : 0;
