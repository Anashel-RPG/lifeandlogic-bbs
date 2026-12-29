// follows: proof
// What a person does in the conferences, in the real page: node tools/stage.mjs conf --open conf --id c-harbour --do test/conf-page/page.mjs [--size 375x812]
import { strict as assert } from 'node:assert';
import { abouts, add, again, crowd, jo, moved, next, posts, rights, role, seen } from './answers.mjs';
import { PEOPLE } from '../../tools/stage/world.mjs';

const C = 'c-harbour', WIN = `#w-conf-${C}`, { anna, jon, mara } = PEOPLE;
const until = async (what, said, ms = 6_000) => { const end = Date.now() + ms;
  for (;;) { if (await what()) return; if (Date.now() > end) throw new Error(`waited in vain: ${said}`); await new Promise((ok) => setTimeout(ok, 40)); } };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// A name that is taken, the last controller who leaves, a role that is refused, and a network that is cut.
export const expected = [/^409: .*\/api\/conferences$/, /^409: .*\/api\/conferences\/c-(made2|harbour)\/rights$/, /net::ERR_INTERNET_DISCONNECTED$/];
export default async ({ page, line }) => {
  const phone = page.viewportSize().width < 700, done = [], ok = (what) => { done.push(what); };
  const row = (n, id = C) => page.locator(`#w-conf-${id} [data-item="post:${id}:${n}"]`), post = page.locator('#w-post'), text = (sel) => page.locator(sel).innerText();
  const items = (win = WIN) => page.locator(`${win} [data-item^="post:"]`).evaluateAll((all) => all.map((e) => Number(e.dataset.item.split(':')[2])));
  const state = (n) => row(n).getAttribute('data-state').then((s) => s ?? '');
  const tell = (say, more) => line(`/api/conferences/${C}/line`, { say, ...more });
  /** The board changed: it says the newest number and the name of its new copy. */
  const news = () => tell('posts', { last: Math.max(...posts[C].filter((p) => p.state === 'live').map((p) => p.n)), v: moved(C) });
  /** A right that changes is told on the line of the person. */
  const mine = () => line('/api/line', { say: 'rights', conference: C });
  const run = async (go) => {
    // A hidden button gives the command by its name.
    await page.evaluate((name) => { const b = document.createElement('button'); b.dataset.go = name; b.id = 'try-me'; b.hidden = true; document.getElementById('stage').append(b); b.click();
      b.remove(); }, go);
  };
  const open = async (n) => { if (phone) await row(n).tap(); else { await row(n).focus(); await page.keyboard.press('Enter'); } };
  const opened = (words) => until(async () => (await post.count()) === 1 && (await post.innerText()).includes(words), `the message with ${words}`);
  const close = async (win) => { await page.locator(`${win}`).focus(); await page.keyboard.press('Escape'); await until(async () => (await page.locator(win).count()) === 0, `${win} closes`); };
  const front = () => page.evaluate(() => document.querySelector('.window.active')?.id);
  /** Escape where something was typed: one question comes, and Enter on « Go Back » keeps every word. */
  const kept = async (field, words) => { await page.keyboard.press('Escape'); await page.locator('dialog[open]').waitFor(); assert.match(await text('dialog[open]'), /Leave without saving\?/);
    await page.keyboard.press('Enter'); await until(async () => (await page.locator('dialog[open]').count()) === 0, 'the question goes'); assert.equal(await field.inputValue(), words); };
  /** The answers of these doors wait until what this gives is called. */
  const hold = async (doors) => { let go; const late = new Promise((yes) => { go = yes; }); await page.route(doors, async (r) => { await late; await r.fallback(); }); return go; };
  /** Two presses, the second one before any answer. */
  const twice = (button) => button.evaluate((b) => { b.click(); b.click(); });
  await until(async () => (await items()).length > 0, 'the list');

  // 1 · The discussion that moved last comes first, with its three newest answers one step in. One press brings the older ones.
  assert.deepEqual((await items()).slice(0, 7), [35, 41, 38, 37, 39, 40, 34]); const older = page.locator(`${WIN} [data-item="more:35"]`);
  assert.match(await older.innerText(), /view entire history \(4\)/i); await older.locator('.older-line').click(); await until(async () => (await items()).includes(36), 'the history');
  assert.deepEqual([(await items()).slice(0, 7), await older.count()], [[35, 41, 38, 37, 36, 39, 40], 0]);
  assert.deepEqual(await Promise.all([35, 36, 41].map((n) => row(n).locator('.stem').count())), [0, 1, 1]);
  assert.match(await row(37).innerText(), /Message removed by a moderator/); assert.match(await state(37), /removed/);
  assert.match(await state(39), /unread/); assert.doesNotMatch(await state(38), /unread/); ok('the list by thread');

  // 2 · Reading takes the flag away, in the list and in the count.
  assert.match(await text(`${WIN} .summary`), /2 unread/);
  const asked = [], hear = (r) => { asked.push(new URL(r.url()).pathname); }, marked = await hold(/\/api\/desk\/marks/); page.on('request', hear);
  await open(39); await opened('The tide is at its lowest'); await until(async () => !/unread/.test(await state(39)), 'the flag of 39 goes');
  await until(async () => /1 unread/.test(await text(`${WIN} .summary`)), 'the count'); ok('read once opened');
  // The board says « desk » before it answers the marks of a reading. The desk is asked for once, after them. It blocks the same people as before, so the open message is not asked for again.
  await until(() => asked.includes('/api/desk/marks'), 'the marks'); asked.length = 0; line('/api/line', { say: 'desk' }); await wait(200); marked();
  await until(() => asked.includes('/api/desk'), 'the desk'); await wait(400); page.off('request', hear);
  assert.deepEqual(asked.filter((path) => /posts|desk$/.test(path)), ['/api/desk']); ok('no question twice');

  // 3 · Next in Thread stays in the discussion, in the same window, and says when there is nothing after.
  await run('next-thread'); await opened('Re: Beacon test schedule'); await run('next-thread'); await until(async () => /last message/.test(await text('#w-post .status')), 'the end of the thread');
  assert.match(await post.innerText(), /Re: Beacon/); await run('prev-thread'); await until(async () => !/Re: Beacon/.test(await post.innerText()), 'the first of the thread');
    assert.equal(await post.count(), 1); ok('through a thread');

  // 4 · Next Unread goes to the last one, then says that everything is read.
  await run('next'); await opened('Re(3): Missing red buoy'); await until(async () => /0 unread/.test(await text(`${WIN} .summary`)), 'nothing unread');
  await run('next'); await until(async () => /read everything/.test(await text('#w-post .status')), 'the words'); ok('next unread');

  // 5 · Escape closes and the focus is back on the row. Mark Unread, on the row, brings the flag back and it stays.
  await close('#w-post'); if (!phone) { await until(async () => (await page.evaluate(() => document.activeElement?.dataset.item ?? '')).startsWith(`post:${C}:`), 'the focus is on a row'); }
  await row(39).focus(); if (!phone) await page.keyboard.press('Space'); ok('the focus comes back');
  if (!phone) {
    await row(39).click(); await run('flag'); await until(async () => /unread/.test(await state(39)), 'marked unread'); await run('flag');
      await until(async () => !/unread/.test(await state(39)), 'marked read');
    await run('flag'); await run('read-all'); await until(async () => !/unread/.test(await state(39)), 'all read'); ok('the marks by hand');
  }

  // 6 · A new message comes by the line alone, and the page asks for it alone.
  add(C, 42, jon, 'Found on the west shore', 1); news(); await until(async () => (await items())[0] === 42, 'the new row'); assert.match(await state(42), /unread/); ok('a new message');

  // 7 · Two messages wait. The one who approves says yes to the first, and no to the second with a reason.
  add(C, 43, jo, 'A chart for the pilots', 1, { state: 'pending' }); add(C, 44, jo, 'Cheap paint', 1, { state: 'pending' }); news();
  await until(async () => /pending/.test(await state(44)), 'the state of the row'); assert.match(await row(44).innerText(), /waiting for approval/);
  await until(async () => /2 waiting for approval/.test(await text(`${WIN} .summary`)), 'the count of what waits');
  // The list and the message come again after the yes. While they are on their way, nothing still says that it waits.
  await open(43); await opened('waiting for approval'); seen.length = 0; const answered = await hold(/\/api\/conferences\/c-harbour(\/posts.*)?$/);
    await twice(post.locator('.banner [data-go=approve]')); await opened('The message is approved');
    assert.deepEqual([await post.locator('.banner').count(), /pending/.test(await state(43))], [0, false], 'an approved message still waits'); answered();
    await until(async () => !/pending/.test(await state(43)), 'approved'); assert.deepEqual(seen, [[`POST /api/conferences/${C}/decide`, { n: 43, yes: true }]]);
  await until(async () => (await post.locator('.banner').count()) === 0, 'the band goes'); await close('#w-post');
  await open(44); await opened('waiting for approval'); await run('refuse'); await until(async () => (await page.locator('[name=why]').count()) === 1, 'the reason');
  assert.equal(await page.evaluate(() => document.activeElement.name), 'why'); seen.length = 0; await page.keyboard.press('Enter');
    await until(async () => /Write the reason/.test(await page.locator('.wrong').innerText()), 'a reason is needed'); assert.equal(seen.length, 0);
  await page.locator('[name=why]').fill('This is an advertisement.'); await kept(page.locator('[name=why]'), 'This is an advertisement.'); await page.keyboard.press('Enter');
    await until(async () => (await page.locator('[name=why]').count()) === 0, 'the window closes');
  assert.deepEqual(seen[0], [`POST /api/conferences/${C}/decide`, { n: 44, yes: false, why: 'This is an advertisement.' }]);
  await opened('Reason: This is an advertisement.'); ok('approve and refuse'); await close('#w-post');

  // 8 · A removal, and back.
  await open(36); await opened('Re: Missing red buoy'); await run('remove'); await until(async () => (await page.locator('[name=why]').count()) === 1, 'the reason of the removal');
    seen.length = 0; await page.keyboard.press('Enter'); await until(async () => /Write the reason/.test(await page.locator('.wrong').innerText()), 'a removal needs a reason');
    assert.equal(seen.length, 0); await page.locator('[name=why]').fill('Said twice.'); await page.keyboard.press('Enter');
  await until(async () => /removed/.test(await state(36)), 'removed in the list'); await opened('Reason: Said twice.');
    assert.deepEqual(seen[0], [`POST /api/conferences/${C}/remove`, { n: 36, why: 'Said twice.' }]); await until(async () => (await post.locator('[data-go=restore]').count()) === 1, 'Put Back');
    await post.locator('[data-go=restore]').click();
  await until(async () => (await state(36)) === '', 'back in its place'); await close('#w-post'); ok('remove and put back');
  // « Bulletin Boards › Remove » and « Edit › Delete » are one act.
  await open(38); await opened('Re: Missing red buoy');
  for (const go of ['remove', 'delete']) {
    await run(go); await page.locator('dialog[open]').waitFor(); assert.match(await text('dialog[open]'), /Remove your message/, go); await page.keyboard.press('Escape');
    await until(async () => (await page.locator('dialog[open]').count()) === 0, 'the question closes'); assert.equal(await state(38), '');
  }
  ok('one’s own is asked first');

  // One more comes and is removed before anybody opened it. It leaves no unread mark behind.
  const count = async () => Number(await page.locator(`${WIN} .summary [data-count]`).innerText().then((t) => /\d+/.exec(t)[0])), before = await count();
  add(C, 45, jon, 'Sent by mistake', 1); news(); await until(async () => (await count()) === before + 1, 'one more unread');
  posts[C].splice(posts[C].findIndex((p) => p.n === 45), 1); tell('changed', { n: 45, v: moved(C) }); await until(async () => !(await items()).includes(45), 'the row leaves');
    await until(async () => (await count()) === before, 'the mark leaves with it'); ok('a removed message is not unread');

  // 9 · A right that ends closes the commands with no reload, and gives them back.
  const off = (go) => post.locator(`.toolbar [data-go=${go}]`).getAttribute('aria-disabled');
  if (!phone) {
    assert.equal(await off('reply'), null); role(C, 'reader'); mine(); await until(async () => (await off('reply')) === 'true', 'Reply is closed', 2_000);
      await until(async () => (await page.locator(`${WIN} .toolbar [data-go=compose]`).getAttribute('aria-disabled')) === 'true', 'New is closed in the list too', 2_000);
    seen.length = 0; const tool = post.locator('.toolbar [data-go=reply]'); if (await tool.isVisible()) await tool.click({ force: true }); else await run('reply');
      await wait(150); assert.equal(seen.filter(([d]) => d.includes('answer')).length, 0);
    // A message that was closed after a report opens for its author and the moderators. A reader has the right to read, so the sentence sends them to nobody.
    add(C, 46, jo, 'A sharp word', 1, { state: 'folded' }); news(); await until(async () => (await items()).includes(46), 'the closed message'); await open(46);
      await until(async () => /This message is closed after a report/.test(await text(`${WIN} .status`)), 'why it stays closed');
      posts[C].splice(posts[C].findIndex((p) => p.n === 46), 1); tell('changed', { n: 46, v: moved(C) }); await until(async () => !(await items()).includes(46), 'its row leaves');
      await post.focus();
    role(C, 'controller'); mine(); await until(async () => (await off('reply')) === null, 'Reply is back'); ok('rights with no reload');
  }
  // Two presses on Reply while the board makes the draft: one draft.
  const drafted = await hold(/drafts\/answer/); seen.length = 0; await run('reply-sender'); await run('reply-sender'); await wait(100); drafted();
    await until(() => seen.some(([d]) => d === 'POST /api/drafts/answer'), 'an answer'); await wait(200); assert.equal(seen.filter(([d]) => d.endsWith('answer')).length, 1);
    assert.deepEqual(seen.find(([d]) => d.endsWith('answer'))[1], { parent: { kind: 'post', conference: C, n: 38 }, to: 'sender', quote: false });
  await until(async () => (await page.locator('.window[data-win=compose]').count()) === 1, 'the draft'); await close('.window[data-win=compose]'); ok('answers');
  // A new message has the conference in its address already. Nobody has written in it, so it closes with no question.
  await run('compose'); await until(async () => (await page.locator('.window[data-win=compose] .name', { hasText: 'Harbour' }).count()) === 1, 'the address of the new message');
    await close('.window[data-win=compose]'); assert.equal(await page.locator('dialog[open]').count(), 0); ok('a new message closes with no question');
  await page.evaluate(() => { location.reload(); }); await wait(300); await page.goto(new URL(`/#open=conf&id=${C}`, page.url()).href); await page.reload();
    await page.locator('#stage[data-ready]').waitFor(); await until(async () => (await items()).length > 0, 'the list again');
  // A phone shows one window, and the message that was open can come back in front of the list.
  if (phone) await until(async () => { if ((await front()) === WIN.slice(1)) return true; await page.keyboard.press('Escape'); await wait(200); return false; }, 'the list in front');

  // 10 · The order of a heading, both ways, over the whole list. The chosen row stays chosen.
  if (!phone) {
    for (let n = 45; n <= 110; n++) add(C, n, [mara, jon][n % 2], `Late note ${n}`, 0, { size: 500 + ((n * 911) % 3_000) }); news(); await until(async () => (await items()).includes(110), 'many');
    const whole = async () => { const box = page.locator(`${WIN} .mail-rows`);
      for (let still = 0, had = 0; still < 6;) { await box.evaluate((e) => { for (const n of [e, ...e.querySelectorAll('*')]) if (n.scrollHeight > n.clientHeight + 4) n.scrollTop = n.scrollHeight;
      }); await wait(60); const now = (await items()).length; still = now === had ? still + 1 : 0; had = now; } return items(); };
    const all = posts[C].filter((p) => p.state !== 'refused' || p.from === anna).length;
    await row(110).click(); const sizes = new Map(posts[C].map((p) => [p.n, p.state === 'removed' ? 0 : p.size]));
    for (const way of [1, -1]) {
      await page.locator(`${WIN} .cols [data-sort=size] .sort`).click();
        await until(async () => (await page.locator(`${WIN} [data-sort=size]`).getAttribute('aria-sort')) === (way === 1 ? 'ascending' : 'descending'), 'the arrow');
      await until(async () => { const got = await items(); return got.every((n, i) => !i || (sizes.get(got[i - 1]) - sizes.get(n)) * way <= 0); }, 'the order'); const got = await whole();
      assert.ok(got.every((n, i) => !i || (sizes.get(got[i - 1]) - sizes.get(n)) * way <= 0), 'sorted to the end'); assert.equal(new Set(got).size, got.length);
        assert.ok(got.length >= all, `${got.length} of ${all}`);
      assert.equal(await row(110).getAttribute('aria-selected'), 'true');
    }
    for (const [words, way] of [['By date', 'descending'], ['By date', 'ascending']]) { await run('sort'); await page.locator('dialog[open]').waitFor(); await page.locator('dialog[open] button', { hasText: words }).click();
      await until(async () => (await page.locator(`${WIN} [data-sort=at]`).getAttribute('aria-sort')) === way, `${words}, ${way}`); }
    await run('sort'); await page.locator('dialog[open]').waitFor(); await page.locator('dialog[open] button', { hasText: 'By thread' }).click();
      await until(async () => (await items())[0] === 110 && (await page.locator(`${WIN} [aria-sort]`).count()) === 0, 'by thread again'); ok('sorting');
  }

  // 11 · About, its change, and the name that follows everywhere.
  await page.locator(WIN).focus(); await run('about'); await until(async () => /Harbour Watch, for everybody/.test(await text('#w-about')), 'About');
    await page.locator('#w-about [data-go=change]').click();
  assert.match(await text('#w-about'), /visitors lose their access/);
  await page.locator('#w-about [name=name]').fill('Harbour and Pier'); await page.locator('#w-about [name=about]').fill('Boats, tides and lights.'); seen.length = 0;
    await kept(page.locator('#w-about [name=about]'), 'Boats, tides and lights.'); await page.locator('#w-about .default').click();
  await until(async () => /Boats, tides and lights/.test(await text('#w-about')), 'the change');
    assert.deepEqual(seen.find(([d]) => d.startsWith('PUT /api/conferences'))[1], { name: 'Harbour and Pier', about: 'Boats, tides and lights.' });
  if (!phone) await until(async () => /Harbour and Pier/.test(await text(`${WIN} .summary`)), 'the name in the list');
  // « Cancel » asks too, and « Do Not Save » brings the facts back with nothing sent.
  await page.locator('#w-about [data-go=change]').click(); await page.locator('#w-about [name=name]').fill('Another name'); seen.length = 0;
    await page.locator('#w-about [data-go=cancel]').click(); await page.locator('dialog[open] [data-choice=leave]').click();
  await until(async () => (await page.locator('#w-about [name=name]').count()) === 0 && /Harbour and Pier/.test(await text('#w-about')), 'the facts again'); assert.equal(seen.length, 0);
    await close('#w-about'); ok('about');

  // 12 · A private conference inside this one. A name that is taken keeps the words.
  await page.locator(WIN).focus(); await run('new-conference'); const make = page.locator('#w-new-conference'); await make.waitFor(); await page.keyboard.type('Buoys and lights');
    assert.equal(await make.locator('[name=name]').inputValue(), 'Buoys and lights');
  await make.locator('[name=about]').fill('The pier at night.'); await kept(make.locator('[name=about]'), 'The pier at night.'); await make.locator('[name=hidden]').check();
    await make.locator('.default').click();
    await until(async () => /already a board/.test(await make.innerText()), 'the name is taken'); assert.equal(await make.locator('[name=about]').inputValue(), 'The pier at night.');
  await make.locator('[name=name]').fill('Pier at night'); await make.locator('.default').click(); await until(async () => (await make.count()) === 0, 'it closes');
    const last = seen.findLast(([d]) => d === 'POST /api/conferences')[1];
  assert.deepEqual([last.parent, last.hidden, last.supervised], [C, true, false]);
    await until(async () => (await page.locator('[data-win=conf]').count()) >= 1 && /^w-conf-c-made/.test(await front()), 'the new one opens'); const made = (await front()).slice(7);
  await until(async () => /nothing|no message|first/i.test(await text(`#w-conf-${made} .content`)), 'its empty list');

  // Its last controller stays, and the board says why. Once somebody else runs it, the way out is there.
  const leave = page.locator('#w-about [data-go=leave]'), question = page.locator('dialog[open]');
  await run('leave-conference'); await question.waitFor(); await question.locator('button', { hasText: 'Leave' }).click();
    await until(async () => /always has a controller/.test(await text(`#w-conf-${made}`)), 'why it stays');
  await run('about'); await until(async () => /Controller/.test(await text('#w-about')), 'her role'); await wait(200); assert.equal(await leave.count(), 0);
    rights[made].unshift({ who: mara, role: 'controller', at: Date.now() }); await line('/api/line', { say: 'rights', conference: made }); await leave.waitFor();
  await close('#w-about');
  // Nobody opens it to visitors while it is private, and the window of its roles says so.
  await run('access'); const closed = page.locator('#w-access'); await closed.locator('[data-item="role:visitors"]').click();
    await until(async () => /Visitors have no access to a private board/.test(await closed.innerText()), 'the sentence about visitors');
    assert.deepEqual(await closed.locator('[name=role] option').evaluateAll((all) => all.map((o) => o.value)), ['none']);
  await close('#w-access'); await run('about'); await page.locator('#w-about [data-go=change]').click(); assert.doesNotMatch(await text('#w-about'), /visitors lose/); await close('#w-about');
  await close(`#w-conf-${made}`); ok('the last controller stays');
    await until(async () => (await page.locator(`${WIN} [data-item="conf:${made}"]`).count()) === 1, 'inside the first one'); ok('a private one inside');

  // 13 · Permissions: a role that changes, a person who is added, and one's own.
  await page.locator(WIN).focus(); await run('access'); const access = page.locator('#w-access'); await until(async () => /Mara Chen/.test(await access.innerText()), 'the people');
  await access.locator(`[data-item="person:${jo.id}"]`).click(); await until(async () => (await access.locator('[name=role]').inputValue()) === 'moderator', 'the role of Jo');
    await access.locator('[name=role]').selectOption('approver'); await kept(access.locator('[name=role]'), 'approver'); seen.length = 0; await access.locator('.default').click();
  await until(async () => /Approver/.test(await access.locator(`[data-item="person:${jo.id}"]`).innerText()), 'the new role');
    assert.deepEqual(seen[0], [`PUT /api/conferences/${C}/rights`, { person: jo.id, role: 'approver' }]);
  await access.locator('[data-go=add-person]').click(); await access.locator('[name=to]').fill('Petra Lund'); await access.locator('[name=role]').selectOption('moderator');
    await access.locator('.default').click(); await until(async () => /Petra Lund/.test(await access.locator('table').innerText()), 'Petra is in the list');
  // The board is slow: each name leaves the field at Enter, so the next one never joins it. Save waits for both, and a double press gives each role once.
  const found = await hold(/\/api\/address/); await access.locator('[data-go=add-person]').click(); await access.locator('[name=to]').focus(); seen.length = 0;
  for (const one of [jon, jo]) { await page.keyboard.type(one.name); await page.keyboard.press('Enter'); }
  assert.deepEqual([await access.locator('.name').allInnerTexts(), await access.locator('[name=to]').inputValue()], [[jon.name, jo.name], '']);
  await access.locator('[name=role]').selectOption('approver'); await twice(access.locator('.default')); await wait(150); assert.equal(seen.length, 0); found();
  await until(async () => /Approver/.test(await access.locator(`[data-item="person:${jon.id}"]`).innerText().catch(() => '')), 'Jon is in the list');
    assert.deepEqual(seen.map(([, { person, role: given }]) => [person, given]), [[jon.id, 'approver'], [jo.id, 'approver']]); ok('names typed quickly');
  next.push([409, { error: 'CHANGED', why: 'kept' }]); await access.locator(`[data-item="person:${mara.id}"]`).click(); await access.locator('[name=role]').selectOption('reader');
    await access.locator('.default').click(); await until(async () => /always has a controller/.test(await access.innerText() + await text('#stage')), 'the last controller');
  // The word on the role of Petra passes after five seconds. The refusal that came meanwhile stays.
  await wait(5_300); assert.match(await text('#w-access .status'), /always has a controller/); await access.locator('[data-item="role:everyone"]').click();
  if (!phone) { await page.keyboard.press('ArrowDown'); assert.equal(await page.evaluate(() => document.activeElement.dataset.item), 'role:visitors'); }
  await close('#w-access'); ok('permissions');

  // A person who is off the list has what everybody has, and « No access » keeps their line.
  await page.locator(WIN).focus(); await run('access'); const jos = access.locator(`[data-item="person:${jo.id}"]`), give = async (to) => { await jos.click();
    await access.locator('[name=role]').selectOption(to); seen.length = 0; await access.locator('.default').click(); };
  await give('none'); await until(async () => /No access/.test(await jos.innerText()), 'the line that stays'); await give('away'); await until(async () => (await jos.count()) === 0, 'off the list');
    assert.deepEqual(seen[0], [`PUT /api/conferences/${C}/rights`, { person: jo.id, role: 'away' }]); assert.match(await text('#w-access .status'), /off the list/); await close('#w-access');
    ok('off the list');

  // 14 · Many people: 500 at a time, and a role that changes keeps the pages that were opened.
  crowd(C, 1_100); await page.locator(WIN).focus(); await run('access'); const many = () => access.locator('[data-item^="person:"]').count(), rest = access.locator('[data-go=more]');
    await until(async () => (await many()) === 500, 'the first 500'); await rest.click(); await until(async () => (await many()) === 1_000, 'the next 500');
  assert.match(await text('#w-access .status'), /1,000 people/);
    await access.locator('[data-item="person:p_crowd0900"]').click(); await access.locator('[name=role]').selectOption('moderator'); await access.locator('.default').click();
  await until(async () => /Moderator/.test(await access.locator('[data-item="person:p_crowd0900"]').innerText()), 'the role of somebody far down'); assert.equal(await many(), 1_000);
    await rest.click(); await until(async () => (await many()) > 1_100, 'everybody'); assert.equal(await rest.isVisible(), false); await close('#w-access'); ok('more than 500 people');

  // 15 · Leaving a private conference: one question, then its icon and its windows are gone.
  await page.locator(WIN).focus(); await run('about'); await until(async () => /Harbour and Pier/.test(await text('#w-about')), 'About of an open one'); assert.equal(await leave.count(), 0);
    await close('#w-about'); if (phone) await page.locator(`${WIN} [data-item="conf:c-night"]`).tap(); else await page.locator(`${WIN} [data-item="conf:c-night"]`).dblclick();
  await until(async () => (await page.locator('#w-conf-c-night').count()) === 1, 'the private one opens'); await run('about'); await leave.waitFor(); seen.length = 0; await leave.click();
    await question.waitFor(); assert.match(await question.innerText(), /no longer find “Night watch”\. Its controllers will see that you left\./);
  await page.keyboard.press('Escape'); await wait(150); assert.equal(seen.filter(([d]) => /rights/.test(d)).length, 0); assert.equal(await page.locator('#w-about').count(), 1);
    await run('leave-conference'); await question.waitFor(); await question.locator('button', { hasText: 'Leave' }).click();
  await until(async () => (await page.locator('#w-about').count()) + (await page.locator('#w-conf-c-night').count()) === 0, 'its windows close');
  assert.deepEqual(seen.find(([d]) => /rights/.test(d)), ['PUT /api/conferences/c-night/rights', { person: anna.id, role: 'none' }]);
    await until(async () => (await page.locator('[data-item="conf:c-night"]').count()) === 0, 'its icon goes'); ok('leaving a private one');

  // 16 · Deleting tells what is inside, and does nothing before the yes.
  await page.locator(WIN).focus(); await run('about'); await page.locator('#w-about [data-go=change]').click(); seen.length = 0;
    await twice(page.locator('#w-about [data-go=delete-conference]')); await page.locator('dialog[open]').waitFor(); await wait(150);
    assert.deepEqual(seen.map(([d]) => d), [`DELETE /api/conferences/${C}`]); assert.match(await text('dialog[open]'), /The 3 boards inside it go up one level\. You/); assert.ok(abouts[C]);
  await page.keyboard.press('Escape'); await wait(100); assert.ok(abouts[C]); await page.locator('#w-about [data-go=delete-conference]').click();
    await page.locator('dialog[open] button', { hasText: 'Delete' }).click(); await until(async () => !abouts[C] && (await page.locator(WIN).count()) === 0, 'it is gone, and its window too');
    ok('delete');

  // 17 · « Next Unread » with no window open and no connection: the sentence is read aloud.
  if (!phone) {
    for (let i = 0; i < 9 && (await page.locator('.window').count()); i++) { await run('close'); await wait(100); }
    assert.equal(await page.locator('.window').count(), 0); await page.context().setOffline(true); await page.evaluate(() => dispatchEvent(new Event('offline')));
    await run('next'); await until(async () => /You are offline\. Check your connection/.test(await page.locator('#say').textContent()), 'why no message opens');
    await page.context().setOffline(false); await page.evaluate(() => dispatchEvent(new Event('online'))); ok('no connection and no window');
  }
  again(); console.log(`${done.length} things done: ${done.join(' · ')}`);
};
