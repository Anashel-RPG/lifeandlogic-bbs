// follows: proof
// The filter of a conference, in the real page: node tools/stage.mjs conf --open conf --id c-harbour --size 1280x800|375x812 --do test/conf-page/filter.mjs
import { strict as assert } from 'node:assert';
import { PEOPLE } from '../../tools/stage/world.mjs';
import { add, moved, posts } from './answers.mjs';

const C = 'c-harbour', WIN = `#w-conf-${C}`, { jon, mara } = PEOPLE;
const until = async (what, said, ms = 6_000) => { const end = Date.now() + ms;
  for (;;) { if (await what()) return; if (Date.now() > end) throw new Error(`waited in vain: ${said}`); await new Promise((ok) => setTimeout(ok, 40)); } };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// A question that is cut on purpose.
export const expected = [/net::ERR_FAILED$/];
export default async ({ page, line }) => {
  const done = [], ok = (what) => { done.push(what); }, at = (go) => page.locator(`${WIN} [data-go=${go}]`), row = (n) => page.locator(`${WIN} [data-item="post:${C}:${n}"]`);
  const field = page.locator(`${WIN} .query`), offers = page.locator(`${WIN} .proposal`), list = page.locator(`${WIN} .mail-rows`), side = page.locator(`${WIN} .reading`), box = page.locator(`${WIN} .order input`).first();
  const items = () => page.locator(`${WIN} [data-item^="post:"]`).evaluateAll((all) => all.map((e) => Number(e.dataset.item.split(':')[2])));
  const top = () => list.evaluate((e) => Math.round(e.scrollTop)), says = async (words) => until(async () => (await page.locator(`${WIN} .summary`).innerText()).includes(words), `the window says ${words}`);
  const news = () => line(`/api/conferences/${C}/line`, { say: 'posts', last: Math.max(...posts[C].map((p) => p.n)), v: moved(C) }), chosen = (n) => until(async () => (await row(n).getAttribute('aria-selected').catch(() => '')) === 'true', `${n} is chosen`);
  const asks = [], find = () => asks.filter((a) => a.startsWith('find')), hear = (r) => { const u = new URL(r.url()); if (u.pathname.startsWith(`/api/conferences/${C}/`)) asks.push(`${u.pathname.split(`${C}/`)[1]}${u.search}`); };
  page.on('request', hear);
  const live = posts[C].filter((p) => p.state === 'live'), of = (who) => live.filter((p) => p.from.id === who.id).sort((a, b) => b.at - a.at || b.n - a.n).map((p) => p.n);
  for (let n = 42, up = 41; n <= 71; n++) { add(C, n, n % 2 ? mara : jon, 'Re: Missing red buoy', 71 - n, { parent: up, body: `Answer number ${n}.` }); up = n; }
  news(); await until(async () => (await items())[1] === 71, 'thirty more answers');

  const tell = () => console.log(`${done.length} behaviours of the filter\n  ${done.join('\n  ')}`);
  // A phone shows one window at a time: a message covers the results, and Back gives them again.
  const phone = async () => {
    // One row over the messages: the headings and the two ways of the discussions are one button, and the filter waits behind another.
    const order = page.locator(`${WIN} .pick-order`), opener = at('open-filter'), high = () => page.locator(`${WIN} .order`).evaluate((e) => e.offsetHeight), first = async (n, said) => until(async () => (await items())[0] === n, said);
    const tall = await high(); assert.ok(tall <= 52, `the row is ${tall} high`); assert.equal(await page.evaluate((w) => { const o = document.querySelector(`${w} .order`).getBoundingClientRect(), r = document.querySelector(`${w} .mail-rows .rows`).getBoundingClientRect();
      const t = document.querySelector(`${w} .toolbar`).getBoundingClientRect(), g = document.querySelector(`${w} .places`); return r.top - o.bottom < 1 && (g && !g.hidden || o.top - t.bottom < 1); }, WIN), true, 'nothing else stands over the messages'); assert.equal(await field.isVisible(), false); ok('one row over the messages');
    const size = (p) => (p.state === 'removed' ? 0 : p.size), sent = (p) => p.at, run = async (label, key, way) => { await order.selectOption({ label }); await until(async () => { const all = (await items()).map((n) => key(posts[C].find((p) => p.n === n)));
      return all.length > 20 && new Set(all).size > 1 && all.every((one, i) => !i || (all[i - 1] < one ? 1 : all[i - 1] > one ? -1 : 0) * way >= 0); }, label); };
    assert.equal(await order.inputValue(), 'thread down'); await order.selectOption({ label: 'Oldest Threads' }); await first(1, 'the oldest discussion'); await run('Largest Messages', size, -1); await run('Smallest Messages', size, 1); await run('Newest Messages', sent, -1); await run('Oldest Messages', sent, 1);
    await run('Name, A to Z', (p) => p.from.name.toLowerCase(), 1); await run('Name, Z to A', (p) => p.from.name.toLowerCase(), -1); assert.equal(await order.inputValue(), 'who down'); await order.selectOption({ label: 'Newest Threads' }); await first(35, 'the discussions again'); assert.equal(await order.inputValue(), 'thread down'); ok('one button holds every order, both ways');
    await opener.tap(); assert.equal(await page.evaluate(() => document.activeElement.className), 'query'); assert.equal(await opener.isVisible(), false); assert.equal(await high(), tall); await page.locator(`${WIN} .clear-box button`).tap(); await until(async () => opener.isVisible(), 'the row as it was'); assert.equal(await field.isVisible(), false); ok('the filter opens in the row, and its cross closes it with nothing written');
    await opener.tap(); await page.keyboard.type('j'); await page.keyboard.type('on', { delay: 60 }); assert.equal(await page.evaluate(() => document.activeElement.className), 'query', 'the field keeps the keyboard while the list changes'); await until(async () => (await offers.count()) === 1, 'Jon alone'); const seen = await page.evaluate(() => {
      const r = document.querySelector('.proposals').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width > innerWidth - 20 && r.bottom <= innerHeight; });
    assert.equal(seen, true); await offers.first().tap(); await says('of'); assert.equal(await field.inputValue(), 'Jon Bell'); const kept = await items(); assert.ok(kept.length > 9); assert.equal(await order.inputValue(), 'at down'); await order.selectOption({ label: 'Oldest Messages' }); await until(async () => (await items())[0] === Math.min(...kept.filter((n) => posts[C].find((p) => p.n === n).at === Math.min(...kept.map((k) => posts[C].find((p) => p.n === k).at)))), 'the results turned round'); await order.selectOption({ label: 'Newest Messages' });
      await until(async () => (await items()).join() === kept.join(), 'and back'); ok('a tap takes a proposal, and the same button orders the results');
    await row(44).tap(); const letter = page.locator('#w-post'); await letter.getByText('Answer number 44.').waitFor(); await page.getByRole('button', { name: 'Back', exact: true }).first().tap();
    await until(async () => (await page.locator('#w-post').count()) === 0, 'the list again'); assert.deepEqual(await items(), kept); assert.equal(await field.inputValue(), 'Jon Bell'); assert.equal(await high(), tall); ok('Back from a message gives the results again');
    await at('show-thread').tap(); await until(async () => (await items()).includes(43), 'its discussion'); await at('back-results').tap(); await until(async () => !(await items()).includes(43), 'the results'); assert.equal(await field.isVisible(), true); assert.equal(await high(), tall); ok('to the discussion and back');
    await page.locator(`${WIN} .clear-box button`).tap(); await until(async () => (await items())[0] === 35, 'the whole list'); assert.equal(await opener.isVisible(), true); assert.equal(await field.isVisible(), false); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); ok('the cross gives back the list');
    page.off('request', hear); tell();
  };
  if (page.viewportSize().width < 700) return void await phone();

  // ── The letters ──
  // The list as the person made it: a history open, a message chosen, a place in the list.
  await page.locator(`${WIN} [data-item="more:35"] .older-line`).click(); await until(async () => (await items()).includes(49), 'the history'); await row(60).click(); await chosen(60);
  await list.evaluate((e) => { e.scrollTop = 130; }); const had = { items: await items(), top: await top() }; assert.ok(had.top > 100);
  asks.length = 0; await field.click(); await page.keyboard.type('b'); await until(async () => !(await items()).includes(1), 'one letter filters'); await wait(400); assert.equal(find().length, 0); assert.equal(await offers.count(), 0); await says('matches'); ok('one letter keeps what is here, and asks nothing');
  await page.keyboard.type('eac', { delay: 30 }); await until(async () => (await offers.count()) === 1, 'one proposal'); assert.deepEqual(find().map((a) => new URLSearchParams(a.split('?')[1]).get('q')), ['beac']); assert.match(await offers.innerText(), /^Beacon test schedule\s+2$/);
  assert.deepEqual((await items()).sort((a, b) => a - b), posts[C].filter((p) => p.thread === 39 && p.state === 'live').map((p) => p.n).sort((a, b) => a - b)); await says('2 matches'); assert.equal(await field.getAttribute('aria-expanded'), 'true'); ok('the board is asked once the fingers rest');
  await page.locator(`${WIN} .clear-box button`).click(); await until(async () => (await items()).length === had.items.length, 'the whole list'); assert.deepEqual(await items(), had.items); assert.equal(await top(), had.top); await chosen(60);
  assert.equal(await field.inputValue(), ''); assert.equal(await page.evaluate(() => document.activeElement.className), 'query'); assert.ok(!asks.some((a) => /^(talks|posts\?)/.test(a)), asks.join(' ')); assert.equal(await box.isChecked(), true); ok('the cross gives back the list, its history, its place and the choice');
  // An answer about other letters comes late.
  await page.route(/\/find\?q=jo(&|$)/, async (r) => { await wait(900); await r.continue(); }); await page.keyboard.type('jo'); await wait(320); await page.keyboard.type('n'); await until(async () => (await offers.count()) === 1, 'Jon alone'); await wait(900);
  assert.match(await offers.innerText(), /^Jon Bell/); await page.unroute(/\/find\?q=jo(&|$)/); ok('an answer about other letters is dropped');

  // ── The choice ──
  const his = [...posts[C]].filter((p) => p.state === 'live' && p.from.id === jon.id).length, all = posts[C].filter((p) => p.state === 'live').length;
  await page.keyboard.press('ArrowDown'); const lit = await field.getAttribute('aria-activedescendant'); assert.equal(await page.locator(`[id="${lit}"]`).getAttribute('aria-selected'), 'true'); asks.length = 0; await page.keyboard.press('Enter');
  await says(`${his} of ${all} messages`); assert.equal(await field.inputValue(), 'Jon Bell'); assert.equal(await offers.first().isVisible(), false); assert.ok(asks.some((a) => a.startsWith('posts?') && a.includes(`who=${jon.id}`) && a.includes('sort=at') && a.includes('down=true')), asks.join(' '));
  assert.deepEqual([...await items()].sort((a, b) => a - b), of(jon).concat(Array.from({ length: 15 }, (_, i) => 42 + 2 * i)).sort((a, b) => a - b)); assert.equal(await box.isChecked(), false); assert.equal(await at('newest').isVisible(), false); ok('a person: all their messages, the newest first');
  await page.locator(`${WIN} .cols button`, { hasText: 'Size' }).or(page.locator(`${WIN} [role=columnheader]`, { hasText: 'Size' })).first().click(); await until(async () => asks.some((a) => a.includes('sort=size') && a.includes(`who=${jon.id}`)), 'by size'); await says(`${his} of ${all}`);
  await page.locator(`${WIN} .cols button`, { hasText: 'Date' }).or(page.locator(`${WIN} [role=columnheader]`, { hasText: 'Date' })).first().click(); await until(async () => (await items())[0] === 70, 'by date again'); ok('a heading orders what the filter keeps');
  // A new message of that person arrives.
  add(C, 72, jon, 'Re: Missing red buoy', 0, { parent: 35, body: 'One more.' }); news(); await until(async () => (await items())[0] === 72, 'the new message in the results'); ok('a new message takes its place in the results');

  // ── To the discussion and back ──
  await chosen(60); assert.equal(await at('show-thread').isVisible(), true); await row(44).click(); await chosen(44); await side.getByText('Answer number 44.').waitFor(); const place = await top(); await at('show-thread').click();
  await until(async () => (await box.isChecked()) && (await row(44).count()) === 1, 'in its discussion'); await chosen(44); assert.equal(await field.inputValue(), ''); assert.ok((await items()).includes(43)); assert.equal((await items())[0], 35); assert.equal(await row(44).evaluate((e) => {
    const r = e.getBoundingClientRect(), b = e.closest('.scroll').getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom + 1; }), true); await side.getByText('Answer number 44.').waitFor(); ok('a result shows in its discussion');
  asks.length = 0; await at('back-results').click(); await until(async () => (await field.inputValue()) === 'Jon Bell', 'the results again'); await chosen(44); assert.equal(await top(), place); assert.equal((await items()).every((n) => n !== 43), true); assert.equal(asks.filter((a) => /^(posts\?|talks|find)/.test(a)).length, 0); assert.equal(await at('back-results').isVisible(), false); ok('and back to the results, as they were');
  // A message of the conversation that the filter does not keep.
  await side.locator('.remark[data-n="43"] .goto').click(); await until(async () => (await row(43).count()) === 1, 'the message before it'); await chosen(43); assert.equal(await at('back-results').isVisible(), true); ok('a message outside the filter opens in its discussion');
  await at('oldest').click(); await until(async () => (await items())[0] === 1, 'the oldest first'); assert.equal(await at('back-results').isVisible(), true); await at('newest').click(); await until(async () => (await items())[0] === 35, 'the newest first');
  await box.uncheck(); await until(async () => (await items())[0] === 72, 'one list by date'); assert.equal(await at('back-results').isVisible(), false); await box.check(); await until(async () => (await items())[0] === 35, 'the discussions'); ok('the results wait while the person looks around, and leave with the discussions');

  // ── Enter first, nothing found, Escape ──
  await page.route(/\/find\?/, async (r) => { await wait(500); await r.continue(); }); await field.click(); await page.keyboard.type('red bu'); await page.keyboard.press('Enter'); await until(async () => (await field.inputValue()) === 'Missing red buoy', 'the first proposal'); await says('messages'); await page.unroute(/\/find\?/);
  assert.ok((await items()).length > 30); assert.ok((await items()).every((n) => posts[C].find((p) => p.n === n).thread === 35)); ok('Enter before the answer takes the first proposal, and a subject keeps its discussion');
  await list.locator('.row').first().focus(); await page.keyboard.press('Escape'); await until(async () => (await field.inputValue()) === '', 'Escape in the list'); assert.equal(await page.locator(WIN).count(), 1); assert.equal(await box.isChecked(), true); ok('Escape takes the filter off, and the window stays');
  await field.click(); await page.keyboard.type('zzz'); await list.getByText('No messages match this filter.').waitFor(); assert.equal(await at('show-thread').isVisible(), false); await list.locator('[data-go=clear-filter]').click(); await until(async () => (await items())[0] === 35, 'the list again'); ok('nothing found says so, with the way out');
  // The board has it, and this window does not have it yet.
  await box.uncheck(); await until(async () => !(await at('newest').isVisible()), 'one list by date'); await field.click(); await page.keyboard.type('petra'); await until(async () => (await offers.count()) >= 1, 'Petra'); await page.keyboard.press('Escape'); assert.equal(await box.isChecked(), false); assert.equal((await items())[0], 72); ok('the list by date comes back as a list by date');
  // By Thread is the way back to the discussions.
  await field.click(); await page.keyboard.type('jon'); await until(async () => (await offers.count()) === 1, 'Jon'); await page.keyboard.press('Enter'); await says('of'); await row(44).click(); await chosen(44); await box.check(); await until(async () => (await items()).includes(43), 'the discussions'); await chosen(44); assert.equal(await field.inputValue(), ''); ok('By Thread goes to the discussion of what is chosen');
  // Without an answer the letters still work.
  await page.route(/\/find\?/, (r) => r.abort()); await field.click(); await page.keyboard.type('mara'); await until(async () => (await page.locator(WIN).innerText()).includes('The board did not answer.'), 'why there is no proposal'); assert.ok((await items()).length > 3); await page.keyboard.press('Escape'); await page.unroute(/\/find\?/); ok('without the board the letters keep what is here');
  page.off('request', hear); tell();
};
