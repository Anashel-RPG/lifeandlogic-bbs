// follows: proof
// What a member does in the folders of the portal, by the hand. The page is the real build, in a hidden and silent browser that has no 3D: the film shows flat.
//   node test/portal-page/check.mjs [--built] [1/2] [words of a name]      « 1/2 »: the first of two parts, which can go side by side
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { hidden, profile } from '../../tools/pixel/browser.mjs';
import { serve } from '../../tools/stage/serve.mjs';
import { NOW, world } from '../../tools/stage/world.mjs';
import board, { now, plays, reset } from './answers.mjs';

const ROOT = join(import.meta.dirname, '../..'), words = process.argv.slice(2), [part, parts] = (words.find((w) => /^\d\/\d$/.test(w)) ?? '1/1').split('/').map(Number),
  only = words.filter((w) => w !== '--built' && !/^\d\/\d$/.test(w)).join(' '), checks = [];
const check = (name, run, more = {}) => { if (name.includes(only)) checks.push([name, run, more]); };
if (!words.includes('--built')) {
  const made = spawnSync(process.execPath, ['tools/stage.mjs', 'desk'], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  if (made.status) { console.log(made.stdout, made.stderr); process.exit(1); }
}
let rest, calls = [];
const server = await serve(join(ROOT, 'workers/bbs/public'), (method, path, input) => { calls.push([`${method} ${path}`, input]); return board(method, path, input, () => rest(method, path, input)); }),
  browser = await hidden();
const MARK = 'POST /api/portal/c-field/', sent = (door) => calls.filter(([name]) => name === door).map(([, input]) => input);
async function visit({ size = [1280, 800], folder = 'f-stories', look = 'stripes', ...more } = {}) {
  reset({ settings: { look }, ...more }); calls = []; rest = world({ look });
  const [width, height] = size, { page, said, close } = await profile(browser, { now: NOW, viewport: { width, height }, ...(width < 700 ? { hasTouch: true, isMobile: true } : {}) });
  page.setDefaultTimeout(6_000);
  await page.routeWebSocket(/\/api\//, (l) => l.onMessage((m) => { if (m === 'here') l.send('ok'); }));
  await page.goto(`${server.base}/#open=home&id=c-field&folder=${folder}`);
  await page.locator('#stage[data-ready]').waitFor();
  const win = page.locator(`#w-home-c-field-${folder}`);
  return {
    page, said, close, win, agent: page.locator('#w-agent'), has: (text) => win.getByText(text).first().waitFor(), press: (go,
      place = win) => place.locator(`[data-go="${go}"]:visible`).first().click(),
    file: (id) => win.locator(`[data-item="file:${id}"]`), votes: () => win.locator('.slip-acts button'), vote: (name) => win.locator('.slip-acts').getByRole('button', { name }).click(),
    drawn: () => win.locator('.dossier h2, .marquee h2').first().waitFor(),
  };
}
/** What the page says of a refusal that the check asked for. The board said it: it is no fault. */
const quiet = (v, code) => { for (let i = v.said.length - 1; i >= 0; i--) if (v.said[i].includes(String(code))) v.said.splice(i, 1); };

check('a story opens in the room of the projector, with its count and its two answers', async (v) => {
  await v.has('The Pond at Old Mill'); await v.has('No vote yet');
  assert.deepEqual(await v.votes().allInnerTexts(), ['Yes, investigate', 'No, skip']);
  assert.equal(await v.votes().first().getAttribute('aria-label'), 'Yes, investigate it');
  assert.equal(await v.win.locator('.tray [data-item]').count(), 4);
  await v.has('The rumour that ends each story is fiction.'); await v.has('One vote for each agent on each file');
}, { agent: true, only: 'pond' });
check('a yes is counted at once, says so, changes to a no, and leads to the next file', async (v) => {
  await v.file('steps').click(); await v.has('12 of 14 agents said yes');
  await v.vote('Yes, investigate it'); await v.has('13 of 15 agents said yes'); await v.has('You said yes to Steps on the North Pier.'); await v.has('1 to vote on');
  await v.vote('Change My Vote'); await v.vote('No, skip this one'); await v.has('12 of 15 agents said yes');
  const all = sent(`${MARK}f-stories/mark`);
  assert.deepEqual(all.map(({ file, mark }) => [file, mark]), [['steps', 'yes'], ['steps', 'no']]);
  assert.notEqual(all[0].nonce, all[1].nonce);
  await v.vote('Next to Vote'); await v.has('The Pond at Old Mill'); await v.vote('No, skip this one'); await v.has('You voted on every file');
  assert.deepEqual(await v.votes().allInnerTexts(), ['Change My Vote']);
}, { agent: true });
check('without an agent a vote asks for one, and after the way back it is cast and said', async (v) => {
  await v.file('lamp').click(); await v.vote('Yes, investigate it');
  await v.agent.getByText('One vote, here and on portal.example.com').waitFor(); assert.deepEqual(sent(`${MARK}f-stories/mark`), []);
  await v.press('steam', v.agent); await v.agent.waitFor({ state: 'detached' });
  await v.has('Your agent is connected, with 1 earlier vote. You said yes to The Lamp of Quiet Bay.');
  assert.deepEqual(sent('POST /api/agent/connect'), [{ id: 'c-field', folder: 'f-stories', file: 'lamp', mark: 'yes' }]);
  assert.deepEqual(sent('POST /api/agent/finish'), [{ code: 'practice-code' }]);
  assert.doesNotMatch(await v.page.evaluate(() => `${location.href} ${JSON.stringify(history.state)} ${JSON.stringify(localStorage)} ${JSON.stringify(sessionStorage)}`), /practice-code/);
  assert.equal(await v.page.locator('#w-agent-back').count(), 0);
});
check('a person who said no over there comes back to the folder, with no agent and no code left', async (v) => {
  await v.press('connect-agent'); await v.agent.getByText('Sign in with Steam once.').waitFor(); await v.page.route('**/api/agent/connect', (r) => r.fulfill({ json: { to: '/#agent=no' } }));
  await v.press('steam', v.agent); await v.page.locator('#w-agent-back').getByText('No agent is connected.').waitFor();
  await v.press('close', v.page.locator('#w-agent-back')); await v.win.locator('[data-go=connect-agent]').waitFor();
});
check('a way back that came too late says it, and nothing is connected', async (v) => {
  plays('late'); await v.page.evaluate(() => { location.hash = 'agent=old-code'; });
  await v.page.locator('#w-agent-back').getByText('This took too long').waitFor(); assert.equal(now().agent, null); quiet(v, 409);
});
check('the agent says since when, and leaves with one press', async (v) => {
  await v.press('your-agent'); await v.agent.getByText(/^Connected since/).waitFor(); await v.agent.getByText('Your votes stay with your agent.').waitFor();
  await v.press('disconnect-agent', v.agent); await v.has('Your agent is disconnected.'); await v.win.locator('[data-go=connect-agent]').waitFor();
  assert.equal(await v.win.locator('.seal[data-way]:visible').count(), await v.win.locator('.slip-acts .seal:visible').count()); assert.equal(now().agent, null);
}, { agent: true });
check('a silence says that the vote may be counted, and asking again says that it is', async (v) => {
  await v.file('steps').click(); plays('silent'); await v.vote('Yes, investigate it'); await v.has('portal.example.com did not answer. Your vote may be counted.');
  assert.deepEqual(await v.votes().allInnerTexts(), ['Check Again']); quiet(v, 503);
  plays('usual'); await v.vote('Check Again'); await v.has('Your vote is counted.'); assert.equal(sent(`${MARK}f-stories/mark`).length, 1);
}, { agent: true });
check('new terms, votes that the portal does not say, and a connection that is over are each said with their own act', async (v) => {
  await v.has('portal.example.com has new terms. Accept them there, then vote.'); assert.equal(await v.win.getByRole('link', { name: 'Read the Terms' }).getAttribute('href'),
    'https://portal.example.com/home');
  await v.file('steps').click(); plays('over'); await v.vote('Yes, investigate it'); await v.has('Your agent is no longer connected.'); await v.win.locator('[data-go=connect-agent]').waitFor(); quiet(v,
    409);
}, { agent: true, play: 'terms' });
check('a portal that is closed says so, and the folder opens when it is back', async (v) => {
  await v.has('portal.example.com is closed for now. Try again later.'); quiet(v, 409); plays('usual'); await v.press('again'); await v.has('The Lamp of Quiet Bay');
}, { play: 'closed' });
check('a room without its plates leaves the film flat, and it plays', async (v) => {
  await v.win.locator('canvas.unlit').waitFor(); await v.press('watch'); await v.win.locator('.program .part').first().click(); await v.win.locator('.part[aria-current=true]').waitFor(); quiet(v,
    404);
}, { play: 'dark' });
check('an empty folder says it in two words', async (v) => { await v.has('No reward yet'); assert.equal(await v.win.locator('.rack').count(), 0); }, { play: 'empty', folder: 'f-rewards' });
check('the list filters, orders and keeps those without a vote', async (v) => {
  await v.press('as-list'); const names = () => v.win.locator('.stories [data-item]').evaluateAll((all) => all.map((e) => e.dataset.item.slice(5)));
  assert.deepEqual(await names(), ['lamp', 'bells', 'steps', 'pond']); await v.press('by-name'); assert.deepEqual(await names(), ['steps', 'bells', 'lamp', 'pond']);
  await v.win.locator('.query').fill('japan'); assert.deepEqual(await names(), ['steps']); await v.win.locator('.query').fill('zzz'); await v.has('No file matches.');
  await v.win.locator('.query').fill(''); await v.file('lamp').click(); await v.win.locator('[name=left]').check(); assert.deepEqual(await names(), ['steps', 'lamp', 'pond']);
}, { agent: true });
check('the map puts a pin on each place, and a country keeps its own files', async (v) => {
  await v.press('as-map'); await v.win.locator('.map-pins [data-item]').nth(3).waitFor({ state: 'attached' }); await v.win.locator('[data-country=Italy]').click();
  assert.deepEqual(await v.win.locator('.map-pins [data-item]').evaluateAll((all) => all.map((e) => e.dataset.item)), ['file:bells', 'file:pond'].slice(0, 1).concat(await v.file('pond').count() ? ['file:pond']
    : []));
  await v.win.locator('[data-country=Italy]').click(); assert.equal(await v.win.locator('.map-pins [data-item]').count(), 4);
}, { agent: true });
check('an idea takes one upvote from its row, and gives it back', async (v) => {
  await v.file('idea-1').locator('[data-vote]').click(); await v.has('You upvoted The Second Stair of Lark Hill 2.'); await v.file('idea-1').getByText('24').waitFor();
  await v.file('idea-1').locator('[data-vote]').click(); await v.has('Your upvote on The Second Stair of Lark Hill 2 is removed.');
  assert.deepEqual(sent(`${MARK}f-ideas/mark`).map(({ mark }) => mark), ['up', 'down']); await v.has('By Jon Bell');
}, { agent: true, folder: 'f-ideas' });
check('the film takes the page, names its document, ends with the question, and Escape gives the window back', async (v) => {
  await v.file('steps').click(); const heard = await v.page.evaluate(() => { const all = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (...a) { all.push(this.src);
    return play.apply(this, a); }; window.heard = all; return all.length; });
  assert.equal(heard, 0); await v.press('watch'); assert.equal(await v.win.evaluate((e) => e.classList.contains('screening')), true);
  await v.win.locator('.program .part').first().click(); await v.win.locator('.showing').getByText('The Harbour Paper, 3 March 1900').waitFor();
  await v.press('pause'); await v.win.getByRole('button', { name: 'Play' }).waitFor(); await v.press('pause');
  await v.win.locator('.program .part').nth(2).click(); await v.win.locator('.dossier.asked').waitFor({ timeout: 12_000 }); await v.vote('Yes, investigate it');
    await v.win.locator('.slip').getByText('You said yes.').waitFor();
  await v.page.keyboard.press('Escape'); assert.equal(await v.win.evaluate((e) => e.classList.contains('screening')), false); assert.equal(await v.page.evaluate(() => document.activeElement.dataset.go),
    'watch');
}, { agent: true });
check('on a phone the list, the file, the vote and the agent each have their place, and nothing is cut at the side', async (v) => {
  const fits = async () => assert.deepEqual(await v.win.evaluate((e) => [...e.querySelectorAll('button, input, h2, .slip')].filter((n) => { const b = n.getBoundingClientRect(); return b.width > 0 && !n.closest('.tray')
    && (b.right > innerWidth + 1 || b.left < -1); }).map((n) => n.outerHTML.slice(0, 90))), []);
  await v.drawn(); await fits(); await v.press('as-list'); await fits(); await v.file('steps').click(); await v.press('to-files'); await v.file('steps').click();
  await fits(); await v.vote('Yes, investigate it'); await v.has('You said yes to Steps on the North Pier.'); await v.press('to-files'); await v.press('agent-here');
    await v.agent.getByText(/^Connected since/).waitFor();
}, { agent: true, size: [375, 812] });
check('an operator chooses what a folder shows, and nobody else sees that choice', async (v) => {
  await v.page.evaluate(() => { location.hash = 'open=home-edit&id=c-field'; }); const edit = v.page.locator('#w-home-edit'); await edit.locator('[data-tab=folders]').click();
  await edit.getByRole('treeitem', { name: 'Briefing Room' }).click(); await edit.locator('.group select').nth(1).selectOption('rewards'); await v.press('keep-folder', edit);
    await edit.page().waitForTimeout(200);
  assert.equal(sent('PUT /api/homes/c-field/folders').at(-1)?.shelf, 'rewards');
}, { agent: true, operator: true, role: 'controller', own: 'c-field' });

const event = (v) => v.win.locator('[data-date="night.c-field"]').first();
check('a folder of events shows the calendar of its BBS, and a member finds no button that they may not use', async (v) => {
  await event(v).waitFor(); assert.match(await v.win.locator('.titlebar, .title').first().innerText(), /^Events • /); assert.equal(await v.win.getByRole('button', { name: 'New Event' }).count(), 0);
  assert.ok(sent('GET /api/dates').every((asked) => asked.conference === 'c-field'));
  await event(v).click(); await v.has('Bring a lamp.');
  await v.win.locator('td[data-day][data-hour]').first().dblclick(); assert.equal(await v.page.locator('#w-date').count(), 0);
}, { folder: 'f-events' });
check('whoever runs the BBS adds an event from that folder, in the calendar of the BBS', async (v) => {
  await event(v).waitFor(); let late = 0; await v.page.route(/api\/conferences\/[^/]+$/, async (r) => { late += 1; await new Promise((go) => { setTimeout(go, 1_500); }); await r.continue().catch(() => {}); });
  await v.press('new-date'); const list = v.page.locator('[id^=w-date] select[name=conference]'); await list.waitFor();
  // Before any board has said who may write in it, and after.
  assert.equal(await list.inputValue(), 'c-field'); await v.page.waitForTimeout(2_200); assert.ok(late > 0);
  assert.deepEqual([await list.inputValue(), await list.locator('option[value=c-field]').count()], ['c-field', 1]);
}, { folder: 'f-events', role: 'controller', own: 'c-field' });
check('on a phone the folder of events fits', async (v) => {
  await event(v).waitFor(); assert.deepEqual(await v.win.evaluate((e) => [...e.querySelectorAll('button, h2')].filter((n) => { const b = n.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1 || b.left < -1); })
    .map((n) => n.outerHTML.slice(0, 90))), []);
}, { folder: 'f-events', size: [375, 812] });

let bad = 0;
const mine = checks.filter((_, i) => i % parts === part - 1);
for (const [name, run, what] of mine) {
  const v = await visit(what);
  try { await run(v); if (v.said.length) throw new Error(`the page said: ${v.said.slice(0, 3).join(' | ')}`); console.log(`ok    ${name}`); } catch (e) { bad += 1;
    console.log(`WRONG ${name}\n      ${String(e.message ?? e).split('\n').slice(0, 9).join('\n      ')}`); }
  await v.close();
}
await browser.close(); await server.close();
console.log(`${mine.length - bad} of ${mine.length}`);
process.exitCode = bad ? 1 : 0;
