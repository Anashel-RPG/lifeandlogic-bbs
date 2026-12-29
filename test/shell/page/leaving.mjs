// follows: proof
// The end of a session: what has not left this device, what was typed, and a sign-out that fails. check.mjs runs these with the others.
import { strict as assert } from 'node:assert';
import { as, keysOf, open, run, until } from './hands.mjs';
import { member } from './stage.mjs';

const PHONE = { width: 375, height: 812, touch: true }, TEXT = '#w-compose [name=body]';
const letter = (id) => ({ id, rev: 1, to: [{ kind: 'person', id: 'p-2', name: 'Jon Bell' }], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: 'Tide', body: 'Low at noon.',
  files: [], parent: null, priority: 'normal', at: 1 });
/** « Sign Out », where a person finds it. */
const signOut = async (page, phone = false) => { const press = phone ? 'tap' : 'click'; await page[press](phone ? '.more' : '[data-menu=File]'); await page[press]('#menu [data-go=sign-out]'); };
const choose = (page, choice) => page.click(`dialog [data-choice=${choice}]`);
const isOut = (w) => w.asked.includes('/api/sign-out');
const splash = (page) => page.locator('#w-splash').waitFor({ timeout: 15_000 });
const OUT = 'You are signed out on this device.', LAST = { saved: 'What you had typed is in your drafts.', lost: 'The last words you typed were not saved.' };
const band = (page) => page.locator('#notice p').textContent();
/** Nothing of the member is left: in the page, its fields, its title, its address and its history, and in what this browser keeps. */
async function nothingLeft(page) {
  const left = await page.evaluate(async () => JSON.stringify([document.documentElement.outerHTML, [...document.querySelectorAll('input,textarea')].map((n) => n.value), document.title,
    location.href, history.state, { ...localStorage }, { ...sessionStorage }, await indexedDB.databases()]));
  for (const one of ['Mara Chen', 'p-1', 'Not sent yet']) assert.ok(!left.includes(one), `« ${one} » is still there`);
}
/** The member types a letter, and the page has a mark that only a new start takes away. */
const typing = async (page, last = 'saved') => { await page.evaluate((how) => { probe.last = how; probe.mark = 1; }, last); await open(page, 'mail'); await open(page, 'compose');
  await page.fill(TEXT, 'Not sent yet'); };
const isNew = (page) => page.evaluate(() => probe.mark === undefined);

export function leavingChecks({ check, each, all }) {
  each('what has not left this device is told before a sign-out deletes it, and « Stay » keeps it', async (look) => {
    const { page, w, end } = await all.visit(as(look)), waits = () => page.evaluate(() => probe.waiting.get().length);
    await page.evaluate(async (two) => { probe.unsent = 1; await probe.workOffline(true); for (const one of two) await probe.sendDraft(one); }, [letter('d-1'), letter('d-2')]);
    await open(page, 'mail'); await signOut(page);
    assert.equal(await page.locator('dialog p').textContent(), '2 messages and 1 draft have not left this device. If you sign out now, they are deleted.');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.choice), 'stay', 'Enter deletes nothing');
    await page.keyboard.press('Enter'); await page.locator('dialog').waitFor({ state: 'detached' });
    assert.deepEqual([await keysOf(page), await waits(), isOut(w)], [['desktop', 'mail'], 2, false]);
    await signOut(page); await choose(page, 'leave'); await splash(page);
    assert.deepEqual([await keysOf(page), await waits(), isOut(w)], [['splash'], 0, true]);
    await end();
  });
  check('a text that is not sent asks before the sign-out: « Go back » keeps it, « Discard » signs out', async () => {
    const { page, w, end } = await all.visit(as('stripes'));
    await open(page, 'compose'); await page.fill(TEXT, 'Not sent yet'); await signOut(page); await choose(page, 'stay');
    assert.deepEqual([(await keysOf(page)).includes('compose'), await page.inputValue(TEXT), isOut(w)], [true, 'Not sent yet', false]);
    await signOut(page); await choose(page, 'discard'); await splash(page); assert.ok(isOut(w));
    await end();
  });
  check('a draft that a window keeps at the sign-out is told before it is deleted, and « Stay » brings the Desktop back', async () => {
    const { page, w, end } = await all.visit(as('office'));
    await open(page, 'compose'); await page.fill(TEXT, 'Not sent yet'); await signOut(page); await choose(page, 'keep');
    await until(async () => (await page.locator('dialog p').textContent()) === '1 draft has not left this device. If you sign out now, it is deleted.');
    await choose(page, 'stay'); await page.locator('#w-desktop').waitFor();
    assert.deepEqual([await keysOf(page), isOut(w)], [['desktop'], false]);
    await end();
  });
  for (const phone of [false, true]) check(`a sign-out that failed is written in the window at the front${phone ? ', on a phone' : ''}`, async () => {
    const { page, w, end } = await all.visit(as('office'), phone ? PHONE : {}), line = page.locator('.window.active > .status');
    await open(page, 'mail'); w.silent = true; await signOut(page, phone);
    await line.waitFor({ timeout: 15_000 }); assert.match(await line.textContent(), /^You are still signed in\. [A-Z].+\.$/);
    assert.ok((await keysOf(page)).includes('desktop')); assert.equal(await page.locator('#w-splash').count(), 0);
    w.silent = false; await signOut(page, phone); await splash(page);
    await end();
  });
  check('a board that falls silent once the session has ended says so, and nobody reads that they are still signed in', async () => {
    const { page, w, end } = await all.visit(as('office'));
    await open(page, 'mail'); w.cut = true; await signOut(page); await page.locator('#silent').waitFor({ timeout: 15_000 });
    assert.deepEqual([await keysOf(page), isOut(w)], [[], true]); assert.ok(!/still signed in/.test(await page.locator('body').innerText())); await nothingLeft(page);
    w.cut = w.silent = false; await page.click('#silent button'); await splash(page);
    await end();
  });
  for (const last of ['saved', 'lost']) each(`a session that ends elsewhere leaves nothing of the member, and the next page says that the last words are ${last}`, async (look) => {
    const { page, w, say, end } = await all.visit(as(look));
    // A question is open too: it closes with its window.
    await typing(page, last); await run(page, 'close'); await page.locator('dialog').waitFor();
    w.me = null; say('/api/line', { say: 'over', why: 'signed-out' }); await splash(page);
    assert.deepEqual([await keysOf(page), await page.locator('dialog').count(), await isNew(page), await band(page)], [['splash'], 0, true, `${OUT} ${LAST[last]}`]); await nothingLeft(page);
    await page.click('#notice button'); await page.locator('#w-login').waitFor();
    await page.reload(); await page.locator('#stage[data-ready]').waitFor(); assert.equal(await page.locator('#notice').isVisible(), false, 'it is said once');
    await end();
  });
  check('words that stand in a field are told as lost, and a person who typed nothing reads nothing of it', async () => {
    for (const [text, more] of [['Not sent yet', ` ${LAST.lost}`], ['', '']]) {
      // The address of the sign-in, with no link in it, changes nothing.
      const { page, w, say, end } = await all.visit(as('stripes'), { path: text ? '/sign-in' : '/' });
      await page.evaluate(() => { probe.mark = 1; }); await open(page, 'talk'); if (text) await page.fill('#w-talk [name=say]', text);
      w.me = null; say('/api/line', { say: 'over', why: 'signed-out' }); await until(async () => (await isNew(page)) && (await keysOf(page)).join() === 'splash');
      await page.locator('#stage[data-ready]').waitFor(); assert.equal(await band(page), OUT + more); await nothingLeft(page);
      await end();
    }
  });
  check('another member who signs in on the same computer finds nothing of the one before', async () => {
    const { page, w, end } = await all.visit(as('office'));
    await typing(page); w.me = member({ id: 'p-2', name: 'Jon Bell', look: 'office', session: 's-2' }); await page.evaluate(() => { void probe.askHello(); });
    await until(async () => (await isNew(page)) && (await keysOf(page)).join() === 'desktop');
    await page.locator('#stage[data-ready]').waitFor(); await nothingLeft(page); assert.equal(await page.locator('#notice').isVisible(), false);
    await end();
  });
  check('a suspension leaves its reason, what became of the last words, and nothing else', async () => {
    const { page, w, say, end } = await all.visit(as('early'));
    await typing(page, 'lost'); w.me = null; say('/api/line', { say: 'over', why: 'suspended', suspended: { why: 'Three reports', until: null } }); await page.locator('#w-suspended').waitFor();
    await page.locator('#stage[data-ready]').waitFor();
    assert.deepEqual([await keysOf(page), await isNew(page), await band(page)], [['suspended'], true, LAST.lost]); await nothingLeft(page);
    assert.match(await page.locator('#w-suspended').textContent(), /Three reports/);
    await end();
  });
  check('an act that ends the session itself shows its own page, such as the receipt of an account that was deleted', async () => {
    const { page, w, say, end } = await all.visit(as('office'));
    await typing(page); await page.evaluate(() => { void probe.ending(async () => { await new Promise((ok) => { probe.answer = ok; }); probe.startPage('/#open=board'); }); });
    // The word of the end comes before the answer of the act.
    w.me = null; say('/api/line', { say: 'over', why: 'deleted' }); await until(async () => (await keysOf(page)).length === 0); await page.waitForTimeout(300); assert.equal(await isNew(page), false);
    await page.evaluate(() => { probe.answer(); }); await page.locator('#w-board').waitFor(); assert.equal(await page.locator('#notice').isVisible(), false); await nothingLeft(page);
    await end();
  });
  check('a session that ends without the network closes everything at once, and the page starts again when the network is back', async () => {
    const { page, w, end } = await all.visit(as('office')), context = page.context();
    await typing(page); await context.setOffline(true); w.me = null; await page.evaluate(() => { void probe.over(); });
    await page.locator('#silent').waitFor({ timeout: 15_000 });
    assert.equal(await page.locator('#silent p').textContent(), `${OUT} The board does not answer. Check your connection, then try again.`); assert.deepEqual(await keysOf(page), []);
    await nothingLeft(page); await context.setOffline(false); await splash(page); assert.deepEqual([await isNew(page), await band(page)], [true, `${OUT} ${LAST.saved}`]);
    await end();
  });
  check('a page that loads again gives the text back to the member who typed it, and to nobody else', async () => {
    for (const [id, text] of [['p-1', 'Not sent yet'], ['p-2', '']]) {
      const { page, w, end } = await all.visit(as('office'));
      await open(page, 'compose'); await page.fill(TEXT, 'Not sent yet'); w.me = member({ id, look: 'office', session: 's-2' });
      await page.evaluate(() => probe.tell('release')); await Promise.all([page.waitForEvent('load'), page.locator('#notice button').first().click()]);
      await page.locator('#stage[data-ready]').waitFor(); if (!(await keysOf(page)).includes('compose')) await open(page, 'compose');
      assert.equal(await page.inputValue(TEXT), text, id);
      await end();
    }
  });
  check('a browser that keeps nothing says that the message waits in the page, until it has left', async () => {
    const { page, end } = await all.visit(as('office'), { bare: true }), band = page.locator('#notice');
    await page.evaluate(async (one) => { await probe.workOffline(true); await probe.sendDraft(one); }, letter('d-1'));
    await until(async () => (await band.textContent()) === 'This browser keeps nothing, so your message waits in this page. Keep the page open until it has left.');
    await page.evaluate(() => probe.workOffline(false)); await band.waitFor({ state: 'hidden' });
    await end();
  });
}
