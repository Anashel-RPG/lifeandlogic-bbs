// follows: proof
// Each plain address, opened cold: the right window is in front, for a member and for a visitor, on a computer and on a phone. The page is the real build, in a hidden and silent browser.
//   node test/links-page/check.mjs [--built] [1/2]      « 1/2 »: the first of two parts, which can go side by side
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hidden, profile } from '../../tools/pixel/browser.mjs';
import { serve } from '../../tools/stage/serve.mjs';
import { ME, NOW, tree, world } from '../../tools/stage/world.mjs';
import desk from '../desk-page/answers.mjs';

const ROOT = join(import.meta.dirname, '../..'), PUBLIC = join(ROOT, 'workers/bbs/public');
if (!process.argv.includes('--built')) {
  const made = spawnSync(process.execPath, ['tools/stage.mjs', 'desk'], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  if (made.status) { console.log(made.stdout, made.stderr); process.exit(1); }
}
/** The address, then the window of a member and the one of a visitor. */
const LINKS = [
  ['/news', 'conf-c-headlines'], ['/board/introduce-yourself', 'conf-c-arrivals'], ['/board', 'board'], ['/board/new-users', 'conf-c-arrivals'], ['/board/arrivals', 'conf-c-arrivals'], ['/board/support', 'conf-c-frontdesk'], ['/news/1', 'post-c-headlines|post'],
  ['/user-guide', 'guide'], ['/user-guide/7', 'guide'], ['/search', 'search'], ['/settings', 'settings'],
  ['/community', 'community', 'login'], ['/chat', 'chat', 'login'], ['/calendar', 'calendar', 'login'], ['/files', 'files', 'login'], ['/directory', 'directory', 'login'], ['/mail', 'mail', 'login'],
  ['/bbs/night-pier', 'home-c-pier', 'login'], ['/bbs/nobody', 'board', 'login'],
];
const board = { ...tree(), conferences: [...tree().conferences, ...[['c-arrivals', 'Introduce Yourself'], ['c-frontdesk', 'Support']].map(([id, name]) => ({ ...tree().conferences[1], id, name })),
  { ...tree().conferences[1], id: 'c-pier', name: 'Night Pier', kind: 'home', home: { entry: 'open', theme: 'night', art: 'icon', by: { id: ME, name: 'Anna Wells' } } }] };
let visitor = false;
const server = await serve(PUBLIC, (method, path, input) => {
  if (path === '/api/desk/board') return board;
  return (visitor && path.startsWith('/api/desk') ? undefined : desk(method, path, input)) ?? world({ look: 'stripes', visitor })(method, path, input);
});
const browser = await hidden(), index = readFileSync(join(PUBLIC, 'index.html'), 'utf8');
const [part = 1, parts = 1] = (process.argv.find((w) => /^\d\/\d$/.test(w)) ?? '1/1').split('/').map(Number);
let bad = 0, count = 0, turn = 0;
for (visitor of [false, true]) for (const [width, height] of [[1280, 800], [390, 812]]) for (const [path, member, other = member] of LINKS) {
  if (turn++ % parts !== part - 1) continue;
  const { page, close } = await profile(browser, { now: NOW, viewport: { width, height }, ...(width < 700 ? { hasTouch: true, isMobile: true } : {}) }), want = visitor ? other : member;
  const name = `${path} · ${visitor ? 'a visitor' : 'a member'} · ${width}`;
  count++;
  try {
    page.setDefaultTimeout(8_000);
    await page.route((url) => url.pathname === path, (r) => r.fulfill({ contentType: 'text/html', body: index }));
    await page.routeWebSocket(/\/api\//, (l) => l.onMessage((m) => { if (m === 'here') l.send('ok'); }));
    await page.goto(server.base + path);
    await page.locator('#stage[data-ready]').waitFor();
    const front = (await page.locator('.window.active').getAttribute('id')).replace(/^w-/, '');
    assert.ok(want.split('|').includes(front), `${front} is in front, and not ${want}`);
    if (path === '/user-guide/7') await page.waitForFunction(() => document.querySelector('#w-guide select')?.value === '7');
    console.log(`ok    ${name}`);
  } catch (e) { bad++; console.log(`FAILS ${name}\n      ${e.message.split('\n')[0]}`); }
  await close();
}
await browser.close(); await server.close();
console.log(`\n${count - bad} of ${count} links open their window`);
process.exit(bad ? 1 : 0);
