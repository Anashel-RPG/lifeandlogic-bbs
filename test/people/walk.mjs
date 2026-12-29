// follows: proof
// Finds, picks, writes, blocks and changes a profile as a person does, with the pointer and the keyboard, in the hidden browser. It throws at the end with the list of what fails.
//   node tools/stage.mjs people --look stripes --size 960x680 --do test/people/walk.mjs
import { PEOPLE } from '../../tools/stage/world.mjs';
import { blocked, next, people, seen } from './answers.mjs';

const M = `person:${PEOPLE.mara.id}`, J = `person:${PEOPLE.jon.id}`, PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export default async function walk({ page }) {
  const faults = [], phone = page.viewportSize().width < 700;
  const is = (what, got, wanted) => { if (JSON.stringify(got) !== JSON.stringify(wanted)) faults.push(`${what}: ${JSON.stringify(got)}, and ${JSON.stringify(wanted)} is right`); };
  const until = async (what, fn, ms = 6_000) => { for (const end = performance.now() + ms; performance.now() < end; await page.waitForTimeout(50)) if (await fn()) return;
    faults.push(`${what}: did not happen`); };
  const win = (kind) => page.locator(`.window[data-win="${kind}"]`), go = (name, box) => box.locator(`[data-go="${name}"]:visible`).first(), row = (id,
    box) => box.locator(`[data-item="${id}"]:visible`);
  const open = (kind, given = {}) => page.evaluate((to) => { location.hash = String(new URLSearchParams(to)); }, { open: kind, ...given });
  const dir = win('directory'), who = win('person'), mine = win('profile'), stop = win('blocked'), compose = win('compose'), q = dir.locator('[name=q]');
  const rows = () => dir.locator('[data-item]').evaluateAll((all) => all.map((one) => one.dataset.find)), names = (box) => box.locator('.names .name').allInnerTexts();
  const find = async (text, wanted) => { await q.fill(text); await until(`« ${text} »`, async () => JSON.stringify(await rows()) === JSON.stringify(wanted)); };
  const steps = {
    async 'the list grows shorter, and says when nobody matches'() {
      // Before the first press, the shell gives the focus to the window itself. A person who is here has pressed something.
      await page.keyboard.press('Shift'); await open('directory'); await dir.waitFor(); is('the name has the focus', await page.evaluate(() => document.activeElement?.name), 'q');
      is('Select waits for a name', await go('address', dir).isDisabled(), true);
      await find('ma', ['Mara Chen', 'Marek Wickham', 'Rosa Marchetti']); await find('mar ch', ['Mara Chen']); await find('ch mar', ['Mara Chen']);
      await find('emi', ['Émile Tremblay']); await find('zzz', []);
      is('nobody is said', await dir.getByText('No name matches “zzz”.').isVisible(), true); is('Select still waits', await go('address', dir).isDisabled(), true);
    },
    async 'names picked in several searches start a message'() {
      const pick = async (text, id) => { await q.fill(text); await row(id, dir).waitFor(); await row(id, dir).click(phone ? { modifiers: ['ControlOrMeta'] } : {}); };
      await pick('mara', M); await pick('jon', J); await pick('watch', 'conf:c-harbour');
      is('the names of before are beside the list', await names(dir), ['Mara Chen', 'Jon Bell', 'Harbour Watch']);
      await dir.getByRole('button', { name: 'Remove Jon Bell' }).click(); is('one is taken away', await names(dir), ['Mara Chen', 'Harbour Watch']);
      await go('address', dir).evaluate((b) => { b.click(); b.click(); }); await dir.waitFor({ state: 'detached' }); is('one message for a double press', await compose.count(), 1);
      is('they are in To', await compose.first().locator('.names:has([name=to]) .name').allInnerTexts(), ['Mara Chen', 'Harbour Watch']);
    },
    async 'from a draft, they enter the field that asked'() {
      await go('directory', compose).click(); await dir.waitFor(); await q.fill('jon'); await row(J, dir).waitFor();
      await q.press('ArrowDown'); await until('the arrow goes into the list', () => page.evaluate(() => document.activeElement?.dataset.item === 'person:p_jonbell0000000000000000000000000'));
      await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await dir.waitFor({ state: 'detached' });
      is('the same draft has the three', (await names(compose)).sort(), ['Harbour Watch', 'Jon Bell', 'Mara Chen']); is('one draft is open', await compose.count(), 1);
      if (await go('discard', compose).count()) await go('discard', compose).click(); else await page.keyboard.press('Escape');
      const ask = page.locator('dialog.question [data-go=discard]'); if (await ask.count()) await ask.click(); await until('the draft is closed', async () => (await compose.count()) === 0);
    },
    async 'a finger or two clicks open a profile, and a block shows'() {
      await open('directory'); await dir.waitFor(); await q.fill('mara'); await row(M, dir).waitFor(); await (phone ? row(M, dir).tap() : row(M, dir).dblclick()); await who.waitFor();
      await until('its text', async () => (await who.innerText()).includes('I keep the light at the east pier'));
      await go('block', who).click(); await go('unblock', who).waitFor(); is('the board heard it', blocked[0].id, PEOPLE.mara.id);
      is('it is said', (await who.locator('.status').innerText()).startsWith('Mara Chen is blocked.'), true);
    },
    async 'the blocked people, and one let go'() {
      await open('blocked'); await stop.waitFor(); is('two names', await stop.locator('[data-item]').count(), 2); is('Unblock waits', await go('unblock', stop).isDisabled(), true);
      await row(M, stop).click(phone ? { modifiers: ['ControlOrMeta'] } : {}); await go('unblock', stop).click(); await until('one is left', async () => (await stop.locator('[data-item]').count()) === 1);
      is('the board heard that too', blocked.map((b) => b.name), ['Sven Dahl']); await go('close', stop).click(); await stop.waitFor({ state: 'detached' });
    },
    async 'my profile: a refusal keeps the words'() {
      await open('profile'); await mine.waitFor(); const name = mine.locator('[name=name]'), place = mine.locator('[name=location]');
      await name.fill(''); await place.fill('The old wharf'); await go('save-profile', mine).click();
      is('an empty name is refused under the field', await mine.locator('.wrong').innerText(), 'Write your name.'); is('nothing was sent', seen.some(([door]) => door === 'PUT /api/people/me'), false);
      next.push([409, { error: 'CHANGED', why: 'taken' }]); await name.fill('Mara Chen'); await go('save-profile', mine).click();
      await until('the refusal of the board', async () => (await mine.locator('.wrong').allInnerTexts()).includes('Somebody already has this name. Choose another one.'));
      for (const [status, body, words] of [[409, { error: 'CHANGED', why: 'kept' }, 'This name is kept for the board. Choose another one.'], [400, { error: 'BAD_REQUEST', why: 'letters' }, 'Use ']]) {
        next.push([status, body]); await go('save-profile', mine).click();
        await until(`the words for « ${body.why} »`, async () => (await mine.locator('.wrong').allInnerTexts()).some((said) => said.startsWith(words)));
      }
      is('what was typed stays', [await name.inputValue(), await place.inputValue()], ['Mara Chen', 'The old wharf']);
      await page.keyboard.press('Escape'); const ask = page.locator('dialog.question'); await ask.waitFor(); await ask.locator('[data-go=stay]').click(); is('it is still there',
        await place.inputValue(), 'The old wharf');
    },
    async 'my profile: a picture, then saved'() {
      await mine.locator('[name=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
      is('a text is no picture', await mine.locator('.status').innerText(), 'Choose a PNG, JPEG, GIF or WebP picture.');
      await mine.locator('[name=file]').setInputFiles({ name: 'face.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
      await until('the picture shows', () => mine.locator('img.portrait').evaluate((img) => img.naturalWidth > 0)); await mine.locator('[name=name]').fill('Anna Wells-Reed');
        await go('save-profile', mine).click();
      await mine.waitFor({ state: 'detached' }); const [, sent] = seen.findLast(([door]) => door === 'PUT /api/people/me');
      if (!phone) await until('the Desktop says the new name', async () => (await win('desktop').locator('.summary').innerText()).includes('Anna Wells-Reed'));
      is('what the board heard', [sent.name, sent.location, typeof sent.picture], ['Anna Wells-Reed', 'The old wharf', 'string']);
    },
    async 'who is online'() {
      await open('directory'); await dir.waitFor(); await dir.getByRole('tab', { name: 'Online' }).click();
      await find('mara', ['Mara Chen']); await q.fill('');
      const here = people.filter((p) => p.online).length; await until('only who is here', async () => (await rows()).length === here);
      await dir.getByRole('tab', { name: 'Online' }).click();
      await page.keyboard.press('ArrowRight'); await until('the arrow shows the conferences', async () => (await rows()).every((n) => !/Wells|Chen/.test(n)));
      await page.keyboard.press('ArrowLeft'); await until('and back', async () => { const now = await rows(); return now.length === here && now.some((n) => /Wells/.test(n)); }); is('the focus stays there',
        await page.evaluate(() => document.activeElement?.dataset.tab), 'online');
      const cut = await dir.locator('.badge').evaluateAll((all) => all.filter((b) => { const box = b.closest('.rooms').getBoundingClientRect(), r = b.getBoundingClientRect(),
        cell = b.parentElement.getBoundingClientRect(); return r.right > box.right || r.right > cell.right + 1; }).map((b) => b.innerText));
      is('no pill is cut', cut, []);
      is('those who are not available are told apart', [await dir.getByRole('option', { name: 'Online, not available for chat' }).count() > 0,
        await dir.locator('.badge[data-state=online]').count() > 0], [true, true]);
      for (const name of ['All', 'People', 'Online', 'Bulletin Boards', 'BBSes']) {
        await dir.getByRole('tab', { name }).click(); await (name === 'BBSes' ? dir.getByText('No member has made a BBS yet.') : dir.locator('[data-item]').first()).waitFor();
        is(`with ${name}, no choice leaves its line`, await dir.getByRole('tablist').evaluate((bar) => { const box = bar.getBoundingClientRect();
          return [...bar.querySelectorAll('[role=tab]')].filter((tab) => { const r = tab.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1; })
            .map((tab) => tab.innerText); }), []);
      }
    },
    async 'my profile: no answer, then « Try Again »'() {
      // The board answers with a fault twice. The window has one sentence and a way to ask again, and its form comes when the board answers.
      let silent = 2; await page.route(new RegExp(`/api/people/${people[0].id}$`), (r) => (r.request().method() === 'GET' && silent-- > 0
        ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"FAULT"}' }) : r.fallback()));
      await open('profile'); await go('retry', mine).waitFor(); is('it says why', (await mine.locator('.fault').innerText()).startsWith('The board'), true);
      is('nothing covers the sentence', await mine.locator('.status').filter({ hasText: /\S/ }).count(), 0);
      // A press does nothing while the board is asked, so the next one waits for the second sentence.
      await mine.locator('.fault').evaluate((n) => { n.dataset.first = 'yes'; }); await go('retry', mine).click();
      await mine.locator('.fault:not([data-first])').waitFor(); is('it was asked twice', silent, 0); await go('retry', mine).focus(); await page.keyboard.press('Enter');
      const place = mine.locator('[name=location]'); await place.waitFor(); is('the form is there, with the focus', await page.evaluate(() => document.activeElement?.name), 'name');
      await place.fill('The new wharf'); await page.keyboard.press('Escape'); const ask = page.locator('dialog.question'); await ask.locator('[data-go=stay]').click();
      is('a form that came late asks too', await place.inputValue(), 'The new wharf'); await page.keyboard.press('Escape'); await ask.locator('[data-go=discard]').click();
      await mine.waitFor({ state: 'detached' });
    },
  };
  for (const [name, run] of Object.entries(steps)) try { await run(); } catch (e) { faults.push(`« ${name} » stopped: ${String(e.message).split('\n').slice(0, 3).join(' ')}`); break; }
  if (faults.length) throw new Error(`The walk\n  ${faults.join('\n  ')}`);
  console.log(`the walk: ${Object.keys(steps).length} steps, no fault`);
}
