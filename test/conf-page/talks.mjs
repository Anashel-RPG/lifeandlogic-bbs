// follows: proof
// The discussions of a conference and the message beside them, in the real page: node tools/stage.mjs conf --open conf --id c-harbour --size 1280x800 --do test/conf-page/talks.mjs
import { strict as assert } from 'node:assert';
import { PEOPLE } from '../../tools/stage/world.mjs';
import { add, moved, next, posts, role, seen } from './answers.mjs';

const C = 'c-harbour', WIN = `#w-conf-${C}`, { jon, mara } = PEOPLE;
const until = async (what, said, ms = 6_000) => { const end = Date.now() + ms;
  for (;;) { if (await what()) return; if (Date.now() > end) throw new Error(`waited in vain: ${said}`); await new Promise((ok) => setTimeout(ok, 40)); } };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// A draft that the board refuses.
export const expected = [/^403: .*\/api\/drafts\/[0-9a-f-]+$/];
export default async ({ page, line }) => {
  const done = [], ok = (what) => { done.push(what); }, row = (n) => page.locator(`${WIN} [data-item="post:${C}:${n}"]`), side = page.locator(`${WIN} .reading`), older = page.locator(`${WIN} [data-item="more:35"]`);
  const items = () => page.locator(`${WIN} [data-item^="post:"]`).evaluateAll((all) => all.map((e) => Number(e.dataset.item.split(':')[2])));
  const news = () => line(`/api/conferences/${C}/line`, { say: 'posts', last: Math.max(...posts[C].map((p) => p.n)), v: moved(C) });
  const shows = (words, said = `the preview says ${words}`) => until(async () => (await side.innerText()).includes(words), said);
  const said = () => side.locator('.remark').evaluateAll((all) => all.map((e) => Number(e.dataset.n)));
  const place = page.locator(`${WIN} .answer-here`), text = place.locator('textarea'), sent = () => seen.filter(([d]) => /^POST \/api\/drafts\/.+\/send$/.test(d));
  const asks = [], hear = (r) => { const at = new URL(r.url()); if (/\/(talks|posts)/.test(at.pathname)) asks.push(`${at.pathname.replace(/^\/api\/conferences\//, '')}${at.search}`); };
  page.on('request', hear);
  // Thirty answers, each one to the one before.
  for (let n = 42, up = 41; n <= 71; n++) { add(C, n, n % 2 ? mara : jon, `Re: Missing red buoy`, 71 - n, { parent: up, body: `Answer number ${n}.` }); up = n; }
  news(); await until(async () => (await items())[1] === 71, 'the thirty answers');

  // ── The list ──
  assert.deepEqual((await items()).slice(0, 5), [35, 71, 70, 69, 39]); assert.match(await older.innerText(), /view entire history \(34\)/i); ok('three answers, and the way to the others');
  await older.locator('.older-line').click(); await until(async () => (await items()).includes(49), 'twenty more'); assert.match(await older.innerText(), /show 11 older/i);
  assert.equal((await items()).indexOf(39), 24); await older.focus(); await page.keyboard.press('Enter'); await until(async () => (await older.count()) === 0, 'the last ones');
  assert.deepEqual((await items()).slice(0, 36), [35, ...Array.from({ length: 31 }, (_, i) => 71 - i), 38, 37, 36, 39]); ok('the history comes by twenty, down to the first answer');
  // A new answer keeps the history open.
  add(C, 72, mara, 'Re: Missing red buoy', 0, { parent: 35 }); news(); await until(async () => (await items())[1] === 72, 'one more answer'); assert.equal((await items()).indexOf(39), 36); ok('a new answer keeps the history open');
  const fold = () => row(35).locator('.twist').click();
  await fold(); await until(async () => (await items())[1] === 39, 'folded'); assert.match(await row(35).innerText(), /\(35 answers\)/); assert.equal(await row(35).getAttribute('aria-expanded'), 'false');
  assert.match(await row(35).getAttribute('aria-label'), /^Unread/, 'a folded discussion says that something in it is unread');
  await row(35).focus(); await page.keyboard.press('ArrowRight'); await until(async () => (await items())[1] === 72, 'unfolded with the arrow'); assert.deepEqual((await items()).slice(0, 5), [35, 72, 71, 70, 39]);
  assert.match(await older.innerText(), /view entire history \(35\)/i); ok('folded and unfolded');
  await page.locator(`${WIN} [data-go=oldest]`).click(); await until(async () => (await items())[0] === 1, 'the oldest discussion first'); assert.equal(await page.locator(`${WIN} [data-go=oldest]`).getAttribute('aria-pressed'), 'true');
  const late = await items(); assert.ok(!late.includes(35) || late.indexOf(35) > late.indexOf(34)); await page.locator(`${WIN} [data-go=newest]`).click(); await until(async () => (await items())[0] === 35, 'the newest first'); ok('both orders');

  // ── The message beside the list ──
  await shows('Choose a message to read it here.'); await row(71).click(); await shows('Answer number 71.'); assert.deepEqual(await said(), [70, 69, 68]); assert.equal(await page.locator('#w-post').count(), 0);
  await until(async () => !/unread/.test((await row(71).getAttribute('data-state')) ?? ''), 'read once it shows'); assert.match(await row(70).getAttribute('data-state'), /unread/); ok('one press shows the message, with what it answers');
  await side.locator('.earlier>.older-line').click(); await until(async () => (await said()).length === 13, 'ten more'); await side.locator('.earlier>.older-line').click(); await until(async () => (await said()).length === 23, 'ten more again');
  while (await side.locator('.earlier>.older-line').isVisible()) { const had = (await said()).length; await side.locator('.earlier>.older-line').click(); await until(async () => (await said()).length > had || !(await side.locator('.earlier>.older-line').isVisible()), 'more'); }
  assert.deepEqual(await said(), [...Array.from({ length: 30 }, (_, i) => 70 - i), 36, 35]); ok('the whole conversation, down to the first message');
  // The arrows go on from message to message, though each one is drawn again once it is read. They ask for little.
  const at = () => page.evaluate(() => document.activeElement.dataset.item ?? ''); await row(35).focus(); asks.length = 0;
  for (const n of [72, 71, 70]) { await page.keyboard.press('ArrowDown'); assert.equal(await at(), `post:${C}:${n}`); assert.equal(await row(n).getAttribute('aria-selected'), 'true'); }
  await shows('Answer number 70.'); await page.keyboard.press('ArrowUp'); await shows('Answer number 71.'); assert.equal(await at(), `post:${C}:71`); assert.ok(asks.length <= 6, asks.join(' ')); ok('the arrows go through the messages');
  while (!(await said()).includes(60)) { const had = (await said()).length; await side.locator('.earlier>.older-line').click(); await until(async () => (await said()).length > had, 'more of the conversation'); }
  await side.locator('.remark[data-n="60"] .goto').click(); await until(async () => (await row(60).count()) === 1 && (await row(60).getAttribute('aria-selected')) === 'true', 'the message is chosen in the list'); await shows('Answer number 60.');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.item), `post:${C}:60`); ok('a message of the conversation opens its place in the list');
  await row(59).click({ modifiers: ['ControlOrMeta'] }); await shows('Choose a message to read it here.'); await row(60).click(); await shows('Answer number 60.'); ok('several chosen messages show none');
  await row(60).dblclick(); await until(async () => (await page.locator('#w-post').count()) === 1, 'its own window'); await page.locator('#w-post').focus(); await page.keyboard.press('Escape'); await until(async () => (await page.locator('#w-post').count()) === 0, 'closed'); ok('two presses open its window');

  // ── The reply ──
  await page.locator(`${WIN} .toolbar [data-go=reply]`).click(); await text.waitFor(); assert.equal(await page.locator('.window[data-win=compose]').count(), 0); await text.fill('It is on the west shore.');
  await row(71).click(); await shows('Answer number 71.'); assert.equal(await place.count(), 0); await row(60).click(); await until(async () => (await place.count()) === 1, 'the words again'); assert.equal(await text.inputValue(), 'It is on the west shore.'); ok('the words wait under their message');
  add(C, 73, jon, 'Re: Beacon test schedule', 0, { parent: 39 }); news(); await until(async () => (await items()).includes(73), 'a new message'); assert.equal(await text.inputValue(), 'It is on the west shore.'); ok('a new message leaves the words alone');
  await page.locator(WIN).focus(); await page.keyboard.press('Escape'); await page.locator('dialog[open]').waitFor(); assert.match(await page.locator('dialog[open]').innerText(), /not sent/); await page.keyboard.press('Enter');
  await until(async () => (await page.locator('dialog[open]').count()) === 0, 'the question goes'); assert.equal(await text.inputValue(), 'It is on the west shore.'); ok('closing asks first');
  seen.length = 0; next.push([403, { error: 'FORBIDDEN' }]); const send = place.locator('[data-go=send-answer]'), mine = () => posts[C].filter((p) => p.body === 'It is on the west shore.');
  await send.click(); await until(async () => (await place.locator('[role=status]').innerText()) !== '', 'why it was refused'); assert.equal(await text.inputValue(), 'It is on the west shore.'); assert.equal(mine().length, 0);
  assert.equal(await send.isDisabled(), false); await send.evaluate((b) => { b.click(); b.click(); }); await until(async () => (await place.count()) === 0, 'the reply left');
  assert.deepEqual(mine().map((p) => p.parent), [60]); assert.equal(new Set(sent().map(([door]) => door)).size, 1); await until(async () => (await items())[1] === mine()[0].n, 'the reply in the list'); ok('a refusal keeps the words, and two presses send one message');
  await side.locator('.remark .reply-here').first().click(); await text.waitFor(); await page.keyboard.press('Escape'); await until(async () => (await place.count()) === 0, 'Escape takes the empty place away'); assert.equal(await page.locator(WIN).count(), 1); ok('Escape on an empty reply');
  role(C, 'reader'); line('/api/line', { say: 'rights', conference: C }); await until(async () => (await side.locator('.reply-here').count()) === 0, 'no Reply for a reader'); role(C, 'controller'); line('/api/line', { say: 'rights', conference: C });
  await until(async () => (await side.locator('.reply-here').count()) > 0, 'Reply is back'); ok('Reply follows the right to write');

  // ── The strip ──
  await page.locator(`${WIN} .refresh`).hover(); await until(async () => (await page.locator('.tool-label').innerText().catch(() => '')) === 'Refresh', 'the name of the tool'); asks.length = 0; await page.locator(`${WIN} .refresh`).click();
  await until(async () => /Up to date/.test(await page.locator(`${WIN} .status`).innerText().catch(() => '')), 'Refresh says so'); assert.ok(asks.some((path) => path.startsWith(`${C}/talks`)), asks.join(' ')); ok('Refresh');
  await page.locator(`${WIN} [name=thread]`).uncheck(); await until(async () => (await items())[0] === mine()[0].n, 'one list, the newest first'); assert.equal(await page.locator(`${WIN} [data-sort=at]`).getAttribute('aria-sort'), 'descending');
  // The arrow says the newest first at the press itself, before the board has answered.
  const press = (key) => page.evaluate(([w, k]) => { const head = document.querySelector(`${w} .cols [data-sort=${k}]`); (head.querySelector('.sort') ?? head).click(); return head.getAttribute('aria-sort'); }, [WIN, key]);
  assert.equal(await press('subject'), 'ascending'); await until(async () => (await items()).length > 5, 'by subject'); assert.equal(await press('at'), 'descending'); await until(async () => (await items())[0] === mine()[0].n, 'the newest first again'); ok('the date begins with the newest');
  assert.equal(await page.locator(`${WIN} [data-go=newest]`).isVisible(), false); assert.equal(await row(60).getAttribute('aria-selected'), 'true'); await page.locator(`${WIN} [name=thread]`).check(); await until(async () => (await page.locator(`${WIN} .branch`).count()) > 0, 'the discussions again'); ok('By Thread, off and on');
  await page.locator(`${WIN} [name=preview]`).uncheck(); assert.equal(await side.isVisible(), false); await page.locator(`${WIN} [name=preview]`).check(); await shows('Answer number 60.'); ok('Preview, off and on');
  const edge = page.locator(`${WIN} .splitter`), wide = async () => (await side.boundingBox()).width, was = await wide(); await edge.focus(); await page.keyboard.press('ArrowLeft'); assert.equal(Math.round(await wide() - was), 16); ok('the width by the keyboard');
  await page.setViewportSize({ width: 800, height: 700 }); await until(async () => !(await side.isVisible()), 'no room for the preview'); assert.equal(await page.locator(`${WIN} [name=preview]`).isVisible(), false);
  await row(39).dblclick(); await until(async () => (await page.locator('#w-post').innerText().catch(() => '')).includes('Beacon test schedule'), 'the message in its own window'); ok('a narrow window gives the list all the room');
  console.log(`${done.length} things done: ${done.join(' · ')}`);
};
