// follows: proof
// What a member and an operator do in these windows, by the keyboard alone, in one look and one size:
//   node tools/stage.mjs ops --look office --size 960x680 --do test/ops-page/walk.mjs     with WALK=<folder> to keep the pictures
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { PEOPLE } from '../../tools/stage/world.mjs';
import { writes } from './answers.mjs';

export default async ({ page, line }) => {
  const folder = process.env.WALK, phone = page.viewportSize().width < 700,
    look = await page.evaluate(() => document.getElementById('stage').className.split(' ').find((c) => ['stripes', 'office', 'early'].includes(c)) ?? 'look');
  const shot = async (name) => { await page.waitForTimeout(150); if (folder) await page.screenshot({ path: join(folder, `${name}-${look}${phone ? '-phone' : ''}.png`), animations: 'disabled' }); };
  const win = (key) => page.locator(`#w-${key}`), last = () => writes.at(-1);
  const go = async (given) => { await page.evaluate((hash) => { const a = document.createElement('a');
    a.href = `/#${hash}`; document.getElementById('stage').append(a); a.click(); a.remove(); }, new URLSearchParams(given).toString()); };
  const press = (...keys) => keys.reduce((was, key) => was.then(() => page.keyboard.press(key)), Promise.resolve());
  const until = async (what, why) => { for (let i = 0; i < 60; i++) { if (await what()) return; await page.waitForTimeout(50); } assert.fail(why); };
  /** Tab until the focus is on it: what a person without a mouse does. */
  const reach = async (css, most = 60) => {
    for (let i = 0; i < most; i++) { if (await page.evaluate((c) => document.activeElement?.matches(c) ?? false, css)) return; await press('Tab'); }
    assert.fail(`Tab never comes to ${css}`);
  };
  /** Escape asks first when something was typed: « Go Back » has the focus and keeps the words, and the other choice closes. */
  const leave = async (key, no = 'Do Not Save') => {
    const asks = page.locator('dialog[open]'), frame = win(key);
    await frame.locator('[name=why],[name=text]').last().focus(); await press('Escape'); await asks.waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.choice), 'stay', `${key}: the first focus is on the choice that loses the words`);
    await press('Enter'); await asks.waitFor({ state: 'detached' }); assert.equal(await frame.count(), 1, `${key} closes and its words are lost`);
    await frame.locator('[name=why],[name=text]').last().focus(); await press('Escape'); await asks.waitFor();
    assert.ok((await asks.innerText()).includes(no)); await asks.locator('[data-choice=leave]').click(); await frame.waitFor({ state: 'detached' });
  };
  /** Nothing is wider than the window, and nothing hides a control. */
  const fits = async (key) => assert.ok(await win(key).evaluate((w) => { const c = w.querySelector('.content'); return c.scrollWidth <= c.clientWidth + 1; }), `${key} is wider than its window`);
  /** The last buttons of a form stand whole in the window, before any scroll. */
  const ready = async (key) => assert.deepEqual(await win(key).evaluate((w) => { const box = w.querySelector('.content').getBoundingClientRect();
    return [...w.querySelectorAll('.form>.bar:last-child button')].filter((b) => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return r.top < box.top || r.bottom > box.bottom || !(at === b || b.contains(at)); }).map((b) => b.textContent); }), [], `${key} opens with buttons out of sight`);
  const read = async (key, ...words) => { const text = await win(key).innerText(); for (const w of words) assert.ok(text.includes(w), `« ${w} » is not in ${key}: ${text.slice(0, 900)}`); };

  // ── A report, its receipt, its answer ──
  await go({ open: 'report', kind: 'post', conference: 'c-harbour', post: '40', name: 'Something else' });
  await win('report').locator('[name=note]').waitFor();
  await read('report', 'Re: The red buoy', 'Message by Mara Chen in Harbour Watch');
  assert.ok(!(await win('report').innerText()).includes('Something else'), 'the window names the thing as the address says');
  await fits('report'); await shot('report');
  await reach('#w-report .default'); await press('Enter');
  await read('report', 'Choose a reason, then send your report.');
  assert.equal(writes.length, 0, 'a report without a reason leaves');
  await win('report').locator('[value=child]').check();
  await read('report', 'This item closes at once for everybody'); await shot('report-child');
  // One wrong press never sends this one: a question stands before it, and Enter goes back.
  for (const way of ['Enter', 'Escape']) {
    await win('report').locator('[data-go=send-report]').click();
    await page.locator('dialog.question').getByText('the operator writes to the police').waitFor();
    if (way === 'Enter') await shot('report-sure');
    await press(way); await page.locator('dialog.question').waitFor({ state: 'detached' });
    assert.equal(writes.length, 0, `${way} sends the report`);
  }
  await win('report').locator('[value=child]').focus(); await press('ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp');
  assert.equal(await win('report').locator('[name=reason]:checked').getAttribute('value'), 'harass', 'the arrows choose the reason');
  await reach('#w-report [name=note]'); await page.keyboard.type('Look at this post.');
  await reach('#w-report .default'); await press('Enter', 'Enter');
  await until(async () => (await win('report').innerText()).includes('R-1043'), 'no receipt');
  assert.equal(writes.length, 1, 'two presses are two reports');
  assert.deepEqual({ ...last().input, id: '' }, { id: '', target: { kind: 'post', conference: 'c-harbour', n: 40 }, reason: 'harass', note: 'Look at this post.' });
  await shot('receipt');
  await reach('#w-report [data-go=reports]'); await press('Enter');
  await win('reports').locator('[data-report]').nth(2).waitFor();
  await read('reports', 'More than 3 reports, the newest first', 'Report R-1043', 'waiting for an answer', 'The message is removed and its author has read the reason.');
  await fits('reports');
  await reach('#w-reports [data-go=more]'); await press('Enter');
  await until(() => page.evaluate(() => document.activeElement?.dataset.report === 's-0'), 'the focus is lost after the older reports');
  await read('reports', '4 reports, the newest first', 'Report R-0954'); await shot('reports');
  await go({ open: 'report', kind: 'line', room: 'r-public', line: '88', name: 'Somebody' });
  await until(async () => (await win('report').innerText()).includes('Line of chat by Jon Bell in Public Chat'), 'a line has not the name that the board gives');
  await read('report', 'Anybody selling a boat?');
  await go({ open: 'report', kind: 'post', conference: 'c-harbour', post: 'forty' });
  await until(async () => (await win('report').innerText()).includes('There is nothing to report here.'), 'an address without a number still draws a form');

  // ── The case ──
  await go({ open: 'console' });
  await win('console').locator('[data-item="case:k-1"]').waitFor();
  await read('console', 'Reports to decide (5)', 'Messages to approve (3)', 'The night copy is late.', '41 of 900 emails sent today', 'Sealed for the police');
  assert.equal(await page.locator('[data-item^="letter:"]').count(), 0, 'a letter shows in the console');
  await fits('console'); await shot('console');
  assert.equal(await win('console').locator('[data-item="case:k-7"]').count(), 0);
  await reach('#w-console [data-go=more]'); await press('Enter');
  await until(() => page.evaluate(() => document.activeElement?.dataset.item === 'case:k-7'), 'the focus is lost after the older cases');
  line('/api/line', { say: 'report' }); await page.waitForTimeout(400);
  assert.equal(await win('console').locator('[data-item^="case:"]').count(), 5, 'the older cases leave when the console asks again');
  assert.ok(await page.evaluate(() => document.activeElement?.dataset.item === 'case:k-7'), 'the focus is lost when the console asks again');
  await win('console').locator('[data-item="case:k-1"]').focus();
  await reach('#w-console [data-item="case:k-1"]'); await press('Enter');
  await win('case').locator('[name=why]').waitFor(); await page.waitForTimeout(150); await ready('case');
  // What came before the reported item, then what came after it.
  assert.match(await win('case').innerText(), /What was reported[^]*Stay out of this harbour[^]*Before it\s+Jon Bell[^]*After it\s+Anna Wells/);
  await read('case', 'Harassment or threat', '3 reports', 'Stay out of this harbour', 'The red buoy is missing since Monday', 'Message in Harbour Watch', 'folded', 'Show the item again',
    'Close the report and show the item', 'Everybody can see the item again, and its author receives your reason.');
  await fits('case'); await shot('case');
  await reach('#w-case [name=verdict]'); await press('Space', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  assert.equal(await win('case').locator('[name=verdict]:checked').getAttribute('value'), 'suspend');
  assert.ok(await win('case').locator('[name=days]').isVisible(), 'a suspension asks no length');
  await read('case', 'The person who reported and the author both receive this reason.');
  await reach('#w-case [name=why]'); await press('Enter');
  await read('case', 'Write the reason.');
  assert.equal(writes.length, 1, 'a decision leaves without its reason');
  await page.keyboard.type('No'); await press('Enter'); await read('case', 'Write the reason in a few words.'); assert.equal(writes.length, 1, 'a reason of two letters leaves');
  await press('Backspace', 'Backspace'); await page.keyboard.type('Three threats in one day.'); await shot('case-decision'); await press('Enter', 'Enter');
  await until(async () => (await win('case').innerText()).includes('Member suspended'), 'the decision does not show');
  assert.deepEqual([writes.length, last().input], [2, { verdict: 'suspend', why: 'Three threats in one day.', days: 7 }]);
  await shot('case-decided');

  assert.ok((await win('case').innerText()).includes('Stay out of this harbour'), 'the words that the operator judged leave the screen');

  // Another report comes while the operator seals: the case is read again, and the reason that was typed stays.
  await go({ open: 'case', id: 'k-7' });
  await until(async () => (await win('case').innerText()).includes('I sell what the shops do not.'), 'the post does not show');
  await win('case').locator('[name=verdict][value=seal]').check(); await win('case').locator('[name=why]').fill('A crime, for the police.');
  await win('case').locator('[name=why]').press('Enter');
  await until(async () => (await win('case').innerText()).includes('Another report came meanwhile. This is the case as it is now.'), 'the operator does not hear of the other report');
  await read('case', '2 reports'); assert.equal(await win('case').locator('[name=why]').inputValue(), 'A crime, for the police.', 'the reason that was typed is lost');
  await shot('case-newer');
  await win('case').locator('[name=verdict][value=remove]').check(); await win('case').locator('[name=why]').press('Enter');
  await until(async () => (await win('case').innerText()).includes('Item removed'), 'the second decision does not leave');
  await until(async () => (await win('console').locator('[data-item="case:k-7"]').count()) === 0 || (line('/api/line', { say: 'report' }), false),
    'a decided case of an older page still waits in the console');
  await win('case').locator('[data-go=decide-again]').click(); await win('case').locator('[name=verdict][value=nothing]').check();
  await read('case', 'Close the report and show the item', 'Close and Show the Item',
    'The person who reported and the author both receive this reason.', 'Show the item again'); await shot('case-shows'); await leave('case');

  // An item that is sealed with another case meanwhile: its words leave, and the report can still be closed.
  await go({ open: 'case', id: 'k-4' });
  await until(async () => (await win('case').innerText()).includes('Anybody selling a boat?'), 'the line does not show');
  await win('case').locator('[name=verdict][value=remove]').check(); await win('case').locator('[name=why]').fill('Spam.'); await win('case').locator('[name=why]').press('Enter');
  await until(async () => (await win('case').innerText()).includes('sealed for the police with another case'), 'the case is not read again');
  assert.ok(!(await win('case').innerText()).includes('Anybody selling a boat?'), 'the words of a sealed item stay on the screen');
  await read('case', 'You can close this report.', 'sealed for the police meanwhile');
  assert.deepEqual(await win('case').locator('[name=verdict]').evaluateAll((all) => all.map((one) => one.value)), ['nothing']);
  await fits('case'); await shot('case-withheld');
  await win('case').locator('[name=verdict]').check(); await win('case').locator('[name=why]').fill('Sealed with R-1040.'); await win('case').locator('[name=why]').press('Enter');
  await until(async () => (await win('case').innerText()).includes('Decide Again'), 'a withheld report does not close');

  // A decision of long ago keeps its reason, and says where its words went.
  await go({ open: 'case', id: 'k-6' });
  await until(async () => (await win('case').innerText()).includes('180 days after the decision'), 'an old case does not say where its words went');
  await read('case', 'The same advertisement in five conferences.'); assert.ok(!(await win('case').innerText()).includes('Their words'), 'an old case shows an empty note');
  await shot('case-aged');
  for (const [id, verdict, says] of [['k-6', 'restore', 'has left the board. It cannot come back.'], 
    ['k-5', 'suspend', 'This member is barred. A suspension would open their address again.']]) {
    await go({ open: 'case', id }); await win('case').locator('[data-go=decide-again]').click();
    await win('case').locator(`[name=verdict][value=${verdict}]`).check(); await win('case').locator('[name=why]').fill('An appeal.'); await win('case').locator('[name=why]').press('Enter');
    await until(async () => (await win('case').innerText()).includes(says), `the refusal of ${verdict} does not say why`);
    assert.equal(await win('case').locator('[name=why]').inputValue(), 'An appeal.', 'the reason that was typed is lost'); await shot(`case-no-${verdict}`);
    await leave('case');
  }

  // ── A sealed one shows no item and takes no decision, only the notice ──
  const judged = writes.length;
  await go({ open: 'case', id: 'k-3' });
  await until(async () => (await win('case').innerText()).includes('Call 911'), 'the steps of the law do not show');
  assert.equal(await win('case').locator('[name=verdict],img:not(.glyph img),a[download]').count(), 0, 'a sealed case shows its item or a decision');
  await read('case', 'JPEG, 471K', 'SHA-256 e3b0', 'Not yet', 'Notice to the police');
  await fits('case'); await shot('sealed');
  await win('case').locator('[name=day]').fill('2027-01-05');
  await win('case').locator('[name=why]').fill('Harbour police, file 12.'); await win('case').locator('[name=why]').press('Enter');
  await read('case', 'They cannot be later than now.'); assert.equal(writes.length, judged, 'a notice of the future leaves');
  await win('case').locator('[name=day]').fill('2026-12-15'); await win('case').locator('[name=time]').fill('09:15');
  await shot('sealed-notice');
  await win('case').locator('[name=why]').press('Enter');
  await until(async () => (await win('case').innerText()).includes('Copy for the police'), 'the copy is not offered after the notice');
  assert.deepEqual(last().input, { verdict: 'seal', why: 'Harbour police, file 12.', noticed: Date.UTC(2026, 11, 15, 14, 15) });
  await win('case').locator('[name=why]').fill('Officer Roy.'); await win('case').locator('[name=why]').press('Enter');
  await until(async () => (await win('case').innerText()).includes('If the download stopped'), 'a copy that broke cannot be taken again');
  await read('case', 'The copy is on its way to the downloads of this device.', 'Copy given', 'Each try is in the log.');
  await win('case').locator('[data-go=copy-police]').scrollIntoViewIfNeeded(); await fits('case'); await shot('sealed-again');
  for (const [who, says] of [['Officer Roy, again.', 'The copy is on its way'], ['Officer Roy, late.', 'already given']]) {
    const count = writes.length;
    await win('case').locator('[name=why]').fill(who); await win('case').locator('[data-go=copy-police]').click();
    await until(async () => writes.length === count + 1 && (await win('case').innerText()).includes(says), `after « ${who} » the window does not say « ${says} »`);
    await until(async () => (await win('case').locator('[name=why]').inputValue()) === '', 'the case is not read again');
  }
  await shot('sealed-copy');
  assert.equal(await win('case').locator('[data-go=give-back]').count(), 0, 'an item that the police know of can be given back');

  // ── A report by mistake: the item comes back, and the report waits for a decision ──
  await go({ open: 'case', id: 'k-8' });
  await win('case').locator('[data-go=give-back]').waitFor(); await read('case', 'A report sent by mistake', 'Notice to the police'); await fits('case');
  const still = writes.length;
  await win('case').locator('[data-go=give-back]').click(); await read('case', 'Write how you know that the report was a mistake.');
  await win('case').locator('[name=known]').fill('The member wrote to me.'); await win('case').locator('[data-go=give-back]').scrollIntoViewIfNeeded(); await shot('mistake');
  await win('case').locator('[data-go=give-back]').click(); await page.locator('dialog.question').getByText('When you have a doubt').waitFor(); await shot('mistake-sure');
  await press('Enter'); await page.locator('dialog.question').waitFor({ state: 'detached' }); assert.equal(writes.length, still, 'Enter gives the item back');
  await win('case').locator('[data-go=give-back]').click(); await page.locator('dialog.question [data-choice=free]').click();
  await until(async () => (await win('case').innerText()).includes('High water at six.'), 'the item does not come back');
  assert.deepEqual(last().input, { verdict: 'free', why: 'The member wrote to me.' });
  await read('case', 'The item is open again. Decide on the report now.'); assert.ok(await win('case').locator('[name=verdict]').count() > 3, 'the report takes no decision'); await shot('mistake-back');

  // ── A link that names somebody else: the window says who the board says it is, and nobody can press before ──
  for (const kind of ['suspend', 'unsuspend', 'ban', 'erase']) {
    await go({ open: kind, id: PEOPLE.mara.id, name: PEOPLE.jon.name });
    await win(kind).locator('[name=why]').waitFor(); await read(kind, 'Mara Chen', PEOPLE.mara.id); await fits(kind);
    assert.ok(!(await win(kind).innerText()).includes('Jon Bell'), `${kind} names the person as the address says`);
    if (kind === 'ban') { await shot('ban'); await win(kind).locator('[name=why]').fill('A reason.'); await leave(kind); continue; }
    await win(kind).locator('.bar [data-go=close]').click(); await win(kind).waitFor({ state: 'detached' });
  }
  await go({ open: 'ban', id: 'p_nobody000000000000000000000000000', name: 'Jon Bell' });
  await until(async () => (await win('ban').innerText()).includes('The board has no member with this number.'), 'a number that nobody has can be barred');
  assert.equal(await win('ban').locator('[data-go=do-ban],[name=why]').count(), 0); await shot('ban-nobody');
  await win('ban').locator('.empty [data-go=close]').click(); await win('ban').waitFor({ state: 'detached' });

  // ── A suspension and its end ──
  await go({ open: 'members' });
  await win('members').locator('[name=q]').waitFor(); await win('members').locator('[data-item^="person:"]').nth(3).waitFor();
  await fits('members'); await shot('members');
  await reach('#w-members [data-go=more]'); await press('Enter');
  await until(() => page.evaluate(() => document.activeElement?.dataset.item === 'person:p_norapike0000000000000000000000000'), 'the focus is lost after more members');
  line('/api/line', { say: 'report' }); await page.waitForTimeout(400);
  assert.equal(await win('members').locator('[data-item^="person:"]').count(), 6, 'the second page leaves when the window asks again');
  await win('members').locator('[name=q]').focus(); await page.keyboard.type('jon');
  await until(async () => (await win('members').locator('[data-item]').count()) === 1, 'the search shows other people');
  await reach(`#w-members [data-item="person:${PEOPLE.jon.id}"]`); await press('Space');
  await reach('#w-members [data-go=suspend]'); await press('Enter');
  await win('suspend').locator('[name=why]').waitFor();
  await until(() => page.evaluate(() => document.activeElement?.getAttribute('name') === 'why'), 'the reason has no focus');
  await read('suspend', 'Jon Bell', 'signed out at once on every device'); await fits('suspend');
  await press('Enter'); await read('suspend', 'Write the reason.'); assert.notEqual(last().door.includes('members'), true, 'a suspension leaves without its reason');
  await page.keyboard.type('Three rude posts.'); await shot('suspend'); await press('Enter');
  await win('suspend').waitFor({ state: 'detached' });
  await until(async () => (await win('members').innerText()).includes('suspended'), 'the row does not say suspended');
  assert.deepEqual(last().input, { act: 'suspend', why: 'Three rude posts.', days: 7 });
  await win('members').locator(`[data-item="person:${PEOPLE.jon.id}"]`).focus(); await press('Space');
  await reach('#w-members [data-go=unsuspend]'); await press('Enter');
  await win('unsuspend').locator('[name=why]').waitFor(); await page.keyboard.type('A mistake.'); await press('Enter');
  await win('unsuspend').waitFor({ state: 'detached' });
  assert.deepEqual(last().input, { act: 'restore', why: 'A mistake.' });
  await win('members').locator('[name=q]').fill('anna');
  await until(async () => (await win('members').innerText()).includes('Anna Wells') && (await win('members').locator('[data-item]').count()) === 1, 'the operator is not in the list');
  await win('members').locator('[data-item]').focus(); await press('Space');
  assert.equal(await win('members').locator('.bar button:not(:disabled,[data-go=unbar])').count(), 0, 'an operator can act on their own account');

  // An account is erased only once it is suspended, after the reason and one more question.
  const lee = 'person:p_leeward0000000000000000000000000';
  await win('members').locator('[name=q]').fill('');
  await until(async () => (await win('members').locator('[data-item]').count()) === 4, 'the whole list does not come back');
  await win('members').locator(`[data-item="person:${PEOPLE.mara.id}"]`).focus(); await press('Space');
  assert.ok(await win('members').locator('[data-go=erase]').isDisabled(), 'an account that is not suspended can be erased');
  await win('members').locator(`[data-item="${lee}"]`).focus(); await press('Space');
  await reach('#w-members [data-go=erase]'); await press('Enter');
  await win('erase').locator('[name=why]').waitFor(); await page.keyboard.type('Under 16, the facts are checked.'); await press('Enter');
  const count = writes.length, sure = page.locator('dialog[open]');
  await sure.waitFor(); await shot('erase-sure');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.choice), 'keep', 'the first focus is on the choice that erases');
  await press('Enter'); await sure.waitFor({ state: 'detached' });
  assert.equal(writes.length, count, 'an account is erased by the choice that keeps it');
  await win('erase').locator('.default').click(); await sure.waitFor(); await page.locator('[data-choice=erase]').focus(); await press('Enter');
  await win('erase').waitFor({ state: 'detached' });
  assert.deepEqual(last(), { door: `POST /api/ops/members/${lee.slice(7)}`, input: { act: 'erase', why: 'Under 16, the facts are checked.', sure: true } });

  assert.match(await win('members').innerText(), /In alphabetical order/);

  // The bar of an address whose account has ended: a wrong address, one that is not barred, then the right one. The address stays out of the page.
  await reach('#w-members [data-go=unbar]'); await press('Enter');
  await win('unbar').locator('[name=email]').waitFor(); await fits('unbar'); await page.keyboard.type('rower'); await press('Enter');
  await read('unbar', 'Write a whole email address.', 'Write the reason.'); await shot('unbar');
  await leave('unbar'); await go({ open: 'unbar' }); await win('unbar').locator('[name=email]').waitFor();
  await win('unbar').locator('[name=email]').fill('nobody@example.com');
  await win('unbar').locator('[name=why]').fill('The appeal is accepted.'); await win('unbar').locator('[name=why]').press('Enter');
  const same = async (who) => {
    await until(async () => (await win('unbar').innerText()).includes('If this address was barred, the bar is over.'), `the answer for ${who} is another`);
    assert.deepEqual(await win('unbar').locator('input').evaluateAll((all) => all.map((one) => one.value)), ['', '']);
  };
  await same('an address that was never barred'); await shot('unbar-done');
  await win('unbar').locator('[name=email]').fill('rower@example.com'); await win('unbar').locator('[name=why]').fill('The appeal is accepted.');
  await win('unbar').locator('[name=email]').press('Enter');
  await until(async () => last().input.email === 'rower@example.com', 'the second address does not leave'); await same('a barred address');
  assert.deepEqual(last(), { door: 'POST /api/ops/barred', input: { email: 'rower@example.com', why: 'The appeal is accepted.' } });
  assert.ok(!page.url().includes('rower') && !(await page.locator('body').innerText()).includes('rower@'), 'the address stays in the page');
  await win('unbar').locator('[data-go=close]').last().click(); await win('unbar').waitFor({ state: 'detached' });

  // ── The switches, the notice, the log ──
  await go({ open: 'console' });
  await win('console').locator('[name=signUps]').focus();
  assert.equal(await win('console').locator('[name=why]').count(), 0, 'the reason shows before a change');
  await press('Space'); await read('console', 'Visitors will read that sign-ups are closed.');
  await reach('#w-console [name=why]'); await press('Enter'); await read('console', 'Write the reason.');
  await page.keyboard.type('Too many robots.');
  await press('Escape'); await page.locator('dialog[open]').waitFor(); await press('Enter'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
  await win('console').locator('[name=why]').focus(); await fits('console'); await shot('console-settings'); await press('Enter');
  await until(async () => (await win('console').innerText()).includes('The settings are saved.'), 'the settings are not saved');
  assert.deepEqual(last().input, { signUps: false, holdNew: false, why: 'Too many robots.' });
  await win('console').locator('[data-tab=pending]').focus();
  await until(async () => (await win('console').innerText()).includes('Buoys and lights'), 'what waits for approval does not show');
  await read('console', 'no controller', 'Open it and give somebody that role.', 'Without a controller first');
  assert.ok(!(await win('console').innerText()).includes('0 messages'), 'a conference that nobody runs says 0 messages'); await shot('console-pending');
  await win('console').locator('[data-go=notice]').focus(); await press('Enter');
  await win('notice').locator('[name=text]').waitFor(); await reach('#w-notice [name=text]');
  await page.keyboard.type('The board rests tonight at two.'); await fits('notice'); await shot('notice'); await press('Enter');
  await win('notice').waitFor({ state: 'detached' });
  assert.deepEqual(last(), { door: 'POST /api/ops/notices', input: { text: 'The board rests tonight at two.', mail: false } });
  line('/api/lobby', { say: 'notice', id: 'n-1', here: 1 });
  await until(async () => (await page.locator('#notice').innerText()).includes('The board rests tonight at two.'), 'the notice does not come');
  await go({ open: 'notice' }); await win('notice').locator('[name=text]').fill('Half a notice'); await leave('notice', 'Do Not Send'); await go({ open: 'notice' });
  await win('notice').locator('[data-go=notice-down]').waitFor(); await read('notice', 'On the screen now', 'The board rests tonight at two.'); await fits('notice'); await shot('notice-up');
  await reach('#w-notice [data-go=notice-down]'); await press('Enter'); await win('notice').waitFor({ state: 'detached' });
  assert.deepEqual(last(), { door: 'POST /api/ops/notices', input: { text: '', mail: false } });
  line('/api/lobby', { say: 'notice', id: 'n-2', here: 1 }); await until(async () => !(await page.locator('#notice').innerText()).includes('The board rests tonight'), 'the notice stays');
  await go({ open: 'log' });
  await win('log').locator('table').waitFor();
  const lines = await win('log').locator('tr').count();
  await reach('#w-log [data-go=more]'); await press('Enter');
  await until(async () => (await win('log').locator('tr').count()) > lines, 'the older lines do not come');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('#w-log tr')].indexOf(document.activeElement)), lines, 'the focus is lost after the older lines');
  while (await win('log').locator('[data-go=more]').count()) { await win('log').locator('[data-go=more]').click(); await page.waitForTimeout(150); }
  await read('log', 'Too many robots.', 'Three rude posts.', 'Anna Wells', 'Changed the settings'); await fits('log'); await shot('log');
  const before = await win('log').locator('tr').count();
  line('/api/line', { say: 'report' }); await page.waitForTimeout(300);
  assert.equal(await win('log').locator('tr').count(), before, 'the log repeats its lines when it asks again');
  console.log(`walked: ${look}${phone ? ', phone' : ''}, ${writes.length} writes`);
};
