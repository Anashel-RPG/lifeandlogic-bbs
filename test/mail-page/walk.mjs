// follows: proof
// Writes, loses the network, closes, reloads and sends as a person does, with the pointer and the keyboard, in the hidden browser. It throws at the end with the list of what fails.
//   node tools/stage.mjs mail --open mail --look stripes --size 960x680 --do test/mail-page/walk.mjs
import { NOW } from '../../tools/stage/world.mjs';
import { aboutPost, hold, mail, many, next, pace, seen } from './answers.mjs';

export default async function walk({ page, line }) {
  const faults = [], phone = page.viewportSize().width < 700;
  const is = (what, got, wanted) => { if (JSON.stringify(got) !== JSON.stringify(wanted)) faults.push(`${what}: ${JSON.stringify(got)}, and ${JSON.stringify(wanted)} is right`); };
  const until = async (what, fn, ms = 6_000) => {
    for (const end = performance.now() + ms; performance.now() < end; await page.waitForTimeout(60)) { const got = await fn(); if (got) return got; }
    faults.push(`${what}: did not happen`); return null;
  };
  const win = (kind) => page.locator(`.window[data-win="${kind}"]`), go = (name, box) => box.locator(`.content [data-go="${name}"]:visible`).first(),
    item = (id, box = win('mail')) => box.locator(`[data-item="${id}"]:visible`).first();
  const compose = win('compose'), field = (name) => compose.locator(`[name="${name}"]`), question = page.locator('dialog.question'), choose = (name) => question.locator(`[data-go="${name}"]`).click();
  const drafts = () => [...mail.drafts.values()], texts = () => drafts().map((d) => d.body).sort(),
    heard = (start) => seen.filter((s) => `${s.method} ${s.path}`.startsWith(start)),
    focus = () => page.evaluate(() => document.activeElement?.name || document.activeElement?.dataset.item || document.activeElement?.dataset.go ||
    document.activeElement?.className || document.activeElement?.tagName);
  const shut = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(80); },
    run = async (name) => {
      const near = page.locator(`.window.active [data-go="${name}"]:visible:not(:disabled)`);
      if (await near.count()) { await near.first().click(); return; }
      for (const head of await page.locator('[data-menu]:visible').all()) {
        await head.click(); const one = page.locator(`#menu [data-go="${name}"]:visible:not(:disabled,[aria-disabled=true])`);
        if (await one.count()) { await one.first().click(); return; }
        await page.keyboard.press('Escape');
      }
      throw new Error(`no command « ${name} »`);
    };
  const write = async () => { await front(); await item('letter:l-5').click(); await run('compose'); await compose.waitFor(); };
  /** MailBox, with nothing in front of it. */
  const front = async () => { for (const k of ['history', 'post', 'read', 'folder']) while (await win(k).count()) {
    const cross = win(k).last().locator('.title [data-go="close"]');
    if (await cross.count()) { await cross.click(); continue; }
    await win(k).last().locator('.title [data-go="sys"]').click(); await page.locator('#menu [data-go="close"]').click();
  } };
  const saved = (body) => until(`« ${body} » is saved`, () => drafts().some((d) => d.body === body)), off = (yes) => page.context().setOffline(yes);
  /** What is read aloud from now on stands in `globalThis.heard`. One listener for one page. */
  const listen = () => page.evaluate(() => {
    const at = document.getElementById('say'), first = !globalThis.heard; globalThis.heard = [];
    if (first) new MutationObserver(() => { if (at.textContent) globalThis.heard.push(at.textContent); }).observe(at, { childList: true, characterData: true, subtree: true });
  });
  const steps = {
    async 'names and saving'() {
      await write(); is('the first field has the focus', await focus(), 'subject');
      await field('subject').fill('Radio check'); await field('to').pressSequentially('mar'); await compose.locator('.suggest li').first().waitFor();
      await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
      is('a proposed name becomes a piece', await compose.locator('.names .name[data-item]').allInnerTexts(), ['Mara Chen']);
      await field('to').fill('jon bell'); await page.keyboard.press('Enter');
      await until('two people have this name', async () => (await compose.locator('[data-choose="to"]:visible [data-item^="person:"]').count()) === 2);
      is('nobody was chosen for the person', await compose.locator('.names .name[data-item]').count(), 1);
      await compose.locator('[data-choose] li').nth(1).click(); is('the one that was picked', await compose.locator('.names .name[data-item]').allInnerTexts(), ['Mara Chen', 'Jon Bell']);
      await field('to').fill('Lea'); await page.keyboard.press('Enter');
      await until('a part of one name says whose it is', async () => (await compose.innerText()).includes('“Lea” is a part of a name. Write Lea Klein in full, or choose it in the list.'));
      is('and that one person is in the list', await compose.locator('[data-choose="to"]:visible [data-item^="person:"]').count(), 1);
      await compose.locator('[data-choose] li').first().click(); is('one press takes it', (await compose.locator('.names .name[data-item]').allInnerTexts()).at(-1), 'Lea Klein');
      await field('to').focus(); await page.keyboard.press('Backspace');
      await field('to').fill('Nobody Here'); await page.keyboard.press('Enter');
      await until('an unknown name is said', () => compose.locator('[data-state~="unknown"]').count());
      is('its letters stand on a label', await compose.locator('.name[data-state="nobody"]').innerText(), 'Nobody Here');
      await compose.locator('[data-correct]').click(); is('which gives them back', [await field('to').inputValue(), await focus()], ['Nobody Here', 'to']); await field('to').fill('');
      await page.keyboard.press('Backspace'); is('Backspace takes the last name away', await compose.locator('.names .name[data-item]').allInnerTexts(), ['Mara Chen']);
      await field('body').pressSequentially('See you at 8.'); await saved('See you at 8.');
      is('the board has the name', drafts()[0].to.map((a) => a.id), ['p_marachen000000000000000000000000']);
    },
    async 'undo and redo'() {
      await page.keyboard.press('Control+z'); is('undo', await field('body').inputValue(), ''); await page.keyboard.press('Control+y'); is('redo', await field('body').inputValue(), 'See you at 8.');
      is('the names are still there', await compose.locator('.names .name[data-item]').count(), 1);
    },
    async 'closing asks'() {
      await field('body').click(); await shut(); await question.waitFor();
        is('the three choices', await question.locator('button').evaluateAll((all) => all.map((b) => b.dataset.go)), ['discard', 'keep', 'send']);
      is('Keep has the focus', await focus(), 'keep'); await page.keyboard.press('Escape');
        is('Escape goes back to the text', [await compose.count(), await field('body').inputValue()], [1, 'See you at 8.']);
      await shut(); await choose('keep'); await compose.waitFor({ state: 'detached' });
      const { id } = drafts()[0], row = item(`draft:${id}`); await row.waitFor();
      is('the draft is marked in MailBox', [await row.getAttribute('data-state'), /unsent/.test(await row.innerText())], ['unsent', true]);
      await row.dblclick(); await compose.waitFor(); is('it opens whole',
        [await field('subject').inputValue(), await field('body').inputValue(), await compose.locator('.names .name[data-item]').count()], ['Radio check', 'See you at 8.', 1]);
    },
    async 'sent once with a double click'() {
      const was = mail.letters.length; pace.slow = 150; await go('send', compose).dblclick(); await compose.waitFor({ state: 'detached' }); pace.slow = 0;
      is('one message', [mail.letters.length - was, heard('POST /api/drafts').filter((s) => s.path.endsWith('/send')).length, drafts().length], [1, 1, 0]);
      await until('it stands in MailBox', async () => /Radio check/.test(await win('mail').innerText()));
    },
    async 'Send right after a name'() {
      await write(); await field('subject').fill('At once'); const was = mail.letters.length; pace.slow = 150;
      await field('to').fill('Mara Chen'); await go('send', compose).click(); await compose.waitFor({ state: 'detached' }); pace.slow = 0;
      is('one press is enough', mail.letters.length, was + 1);
    },
    async 'Send at once with a slow search'() {
      const names = () => mail.letters[0].to.map((a) => a.name), press = { mouse: () => go('send', compose).click(), 'Ctrl+Enter': () => page.keyboard.press('Control+Enter') };
      await listen();
      pace.search = 400;
      for (const [how, sends] of Object.entries(press)) {
        for (const [typed, people] of [['Mara Chen', ['Mara Chen']], ['Mara Chen; Lea Klein', ['Mara Chen', 'Lea Klein']]]) {
          const was = mail.letters.length; await write(); await field('subject').fill(`${typed}, ${how}`); await field('to').pressSequentially(typed); await sends();
          await until(`${typed}, ${how}: it left`, () => mail.letters.length === was + 1); is(`${typed}, ${how}: to`, names(), people); await compose.waitFor({ state: 'detached' });
        }
        const was = mail.letters.length; await write(); await field('subject').fill('Nobody'); await field('to').pressSequentially('Nobody Here');
          await page.evaluate(() => { globalThis.heard.length = 0; });
        await sends(); await until(`nobody, ${how}: it is said`, () => compose.locator('[data-state~="unknown"]').count()); await page.waitForTimeout(1_200);
        is(`nobody, ${how}: once`, await page.evaluate(() => globalThis.heard.filter((t) => /Nobody is called/.test(t)).length), 1);
        is(`nobody, ${how}: the letters stay`, [await compose.locator('.name[data-state="nobody"]').innerText(), mail.letters.length], ['Nobody Here', was]);
        await field('subject').press('Escape'); await choose('discard'); await compose.waitFor({ state: 'detached' });
      }
      pace.search = 0;
    },
    async 'names typed with no pause'() {
      const labels = (name) => compose.locator(`.names:has([name="${name}"]) .name`), all = (name) => labels(name).evaluateAll((l) => l.map((n) => [n.innerText.trim(), n.dataset.state ?? 'here'])),
        ends = (name) => until(`${name}: the answers`, async () => !(await all(name)).some(([, state]) => state === 'pending'));
      await write(); await field('subject').fill('No pause'); pace.search = 600; await listen();
      const answer = hold((_, path) => path === '/api/address'); await field('to').focus();
      for (const name of ['Mara Chen', 'Lea Klein']) { await page.keyboard.type(name); await page.keyboard.press('Enter'); }
      is('both wait as labels, and the field is free', [await all('to'), await field('to').inputValue()], [[['Mara Chen', 'pending'], ['Lea Klein', 'pending']], '']);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}-names-wait.png` });
      await page.keyboard.type('Jo'); answer(); await ends('to'); is('what is typed meanwhile stays', [await all('to'), await field('to').inputValue()], [[['Mara Chen', 'here'], ['Lea Klein', 'here']], 'Jo']);
      await page.waitForTimeout(300);
      is('each one is heard once', await page.evaluate(() => ['Mara Chen', 'Lea Klein'].map((n) => globalThis.heard.join(' ').split(`${n} is added.`).length - 1)), [1, 1]);
      await field('to').fill(''); await field('to').press('Enter'); is('Enter pressed once more sends nothing', [await compose.count(), await question.count()], [1, 0]);
      await field('to').fill(''); await go('more', compose).click(); await field('cc').focus(); await page.keyboard.type('Jo Park,Nobody Here;Mara Chen');
        await field('subject').focus(); await ends('cc');
      is('one unknown name between two known ones', await all('cc'), [['Jo Park', 'here'], ['Nobody Here', 'nobody'], ['Mara Chen', 'here']]);
      is('the window says which', /Nobody is called “Nobody Here”/.test(await compose.innerText()), true);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}-names-fault.png` });
      await field('bcc').evaluate((n) => { n.focus(); n.value = 'Harbour Watch, Lea Klein'; n.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })); });
      is('a list that is pasted gives a label for each name', (await all('bcc')).map(([name]) => name), ['Harbour Watch', 'Lea Klein']);
      const was = mail.letters.length; await go('send', compose).click(); await ends('bcc'); await page.waitForTimeout(300);
        is('Send stays while a name is wrong', [mail.letters.length, await compose.count()], [was, 1]);
      await labels('cc').locator('[data-correct]').press('Enter'); is('its letters are back in the field', await field('cc').inputValue(), 'Nobody Here');
      await field('cc').fill('Lea Klein'); await go('send', compose).click(); await compose.waitFor({ state: 'detached' }); pace.search = 0;
      is('everybody has it', ['to', 'cc', 'bcc'].map((f) => mail.letters[0][f].map((a) => a.name)),
        [['Mara Chen', 'Lea Klein'], ['Jo Park', 'Mara Chen', 'Lea Klein'], ['Harbour Watch', 'Lea Klein']]);
    },
    async 'a blank message asks nothing'() {
      const was = mail.strays.length; await write(); await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await compose.waitFor();
      await field('subject').waitFor(); is('the board is not asked for a draft that it never had', mail.strays.length, was); await shut(); await compose.waitFor({ state: 'detached' });
    },
    async 'to a person and nothing is written'() {
      await front(); await item('letter:l-1').dblclick(); await win('read').locator('[data-item^="person:"]').first().click(); await win('person').waitFor();
      await win('person').locator('.content [data-go="compose"]').click(); await compose.waitFor();
        is('the name is there', await compose.locator('.names .name[data-item]').allInnerTexts(), ['Mara Chen']);
      await shut(); await compose.waitFor({ state: 'detached' }); is('it closes with no question', await question.count(), 0); await until('no draft stays', () => drafts().length === 0);
      if (await win('person').count()) await shut(); await win('person').waitFor({ state: 'detached' }); await front();
    },
    async 'signing out with a draft that has not left'() {
      await write(); await off(true); await field('body').fill('Only on this device'); await shut(); await choose('keep'); await compose.waitFor({ state: 'detached' });
      await run('sign-out'); await question.waitFor();
      is('it says what is lost', /1 draft has not left this device\. If you sign out now, it is deleted\./.test(await question.innerText()), true); await choose('stay');
      await question.waitFor({ state: 'detached' }); await off(false); await saved('Only on this device'); mail.drafts.clear(); line('/api/line', { say: 'mail', unread: 2 });
    },
    async 'a reload in the middle of a sentence'() {
      await write(); await field('body').pressSequentially('Half a sen'); await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await compose.waitFor();
      await until('the text comes back', async () => (await field('body').inputValue()) === 'Half a sen'); await field('body').press('End');
        await field('body').pressSequentially('tence'); await saved('Half a sentence');
      is('one draft', texts(), ['Half a sentence']);
    },
    async 'the network is cut'() {
      await off(true); await field('body').fill('Written on the pier'); await until('the window says where the text is', async () => /device/i.test(await compose.innerText()));
      await field('subject').fill('Offline'); await field('to').fill('Mara Chen'); await go('send', compose).click();
      await until('a name that cannot be checked is said', async () => /online/i.test(await compose.innerText())); is('and the window stays', await compose.count(), 1);
      await off(false); await saved('Written on the pier'); await until('the name is found', () => compose.locator('.names .name[data-item]').count());
      await off(true); await field('body').fill('Sent from the pier'); const was = mail.letters.length; await go('send', compose).click(); await compose.waitFor({ state: 'detached' });
      await until('it waits in MailBox', () => win('mail').locator('[data-state~="waiting"]').count()); is('nothing has left', mail.letters.length, was);
      await off(false); await until('it leaves by itself', () => mail.letters.length === was + 1, 12_000); is('the text is whole', mail.letters[0].body, 'Sent from the pier');
      await until('nothing waits', async () => !(await win('mail').locator('[data-state~="waiting"]').count()));
    },
    async 'another device wrote'() {
      await write(); await field('body').fill('Mine'); await saved('Mine'); const [d] = drafts(); mail.drafts.set(d.id, { ...d, rev: d.rev + 1, body: 'From my phone' });
      await field('body').fill('Mine, longer'); await saved('Mine, longer'); is('both texts are kept', texts(), ['From my phone', 'Mine, longer']);
      const mine = drafts().find((x) => x.body === 'Mine, longer'); mail.drafts.set(mine.id, { ...mine, rev: mine.rev + 1, body: 'Then from my phone' }); line('/api/line', { say: 'mail', unread: 2 });
      await until('the last text shows', async () => (await field('body').inputValue()) === 'Then from my phone');
      mail.drafts.delete(mine.id); mail.deleted.add(mine.id); await field('body').fill('Words after the end'); await saved('Words after the end');
      for (const x of drafts()) mail.drafts.delete(x.id); await shut(); if (await question.count()) await choose('discard');
    },
    async 'a refusal'() {
      await write(); await field('subject').fill('News'); await off(true); await field('to').fill('News'); await field('to').press('Enter');
        await until('the conference', () => compose.locator('.names .name[data-item]').count()); await off(false);
      await field('body').fill('Please post this'); await saved('Please post this'); next.push({ status: 403, error: 'CLOSED', why: 'reader' });
      await go('send', compose).click(); await until('the reason is in the window', async () => /cannot post there/.test(await compose.innerText()));
      is('Send has the focus again', await focus(), 'send');
      is('the text stays, and can change', [await field('body').inputValue(), await field('body').isEditable()], ['Please post this', true]);
        await field('body').fill('Please post this, thanks'); await saved('Please post this, thanks');
      await shut(); await choose('discard'); await compose.waitFor({ state: 'detached' }); await until('discarded', () => !drafts().length);
    },
    async 'a message that came back'() {
      await write(); await field('subject').fill('Buoy'); await field('to').fill('News'); await field('to').press('Enter');
        await until('the conference', () => compose.locator('.names .name[data-item]').count());
      await field('body').fill('It is back'); await saved('It is back'); await off(true); await field('body').fill('It is back in place');
      await go('send', compose).click(); await compose.waitFor({ state: 'detached' }); next.push({ status: 403, error: 'CLOSED', why: 'reader' }); await off(false);
      const row = win('mail').locator('[data-state~="returned"]').first(), said = () => compose.locator('[role=status]').allInnerTexts().then((all) => all.join(' '));
        await row.waitFor({ timeout: 15_000 });
      await row.dblclick(); await compose.waitFor(); await saved('It is back in place'); await until('it says that it is saved', async () => /Saved/.test(await compose.innerText()));
      await page.waitForTimeout(800); is('the reason is still there', /was not sent.*cannot post there/.test(await said()), true);
      await field('body').evaluate((n) => { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); await page.keyboard.type('.'); await until('it goes once the person writes', async () => !/was not sent/.test(await said()));
      await saved('It is back in place.'); await shut(); await choose('discard'); await compose.waitFor({ state: 'detached' });
    },
    async 'the history of a post that was just read'() {
      await front(); aboutPost(); line('/api/line', { say: 'mail', unread: 2 }); await item('letter:l-post').dblclick(); await win('read').waitFor(); await run('prev-thread');
      await until('the post', async () => (await win('post').count()) && /broke loose/.test(await win('post').innerText())); is('its mark has not left yet', mail.marked, []);
      await run('history'); await win('history').locator('table').waitFor();
      is('my reading is in it', await win('history').locator('tr').evaluateAll((all) => all.some((r) => /Read/.test(r.innerText) && /Anna Wells/.test(r.innerText))), true);
      await front(); mail.letters = mail.letters.filter((r) => r.id !== 'l-post'); line('/api/line', { say: 'mail', unread: 2 }); await item('letter:l-post').waitFor({ state: 'detached' });
    },
    async 'an answer'() {
      await item('letter:l-4').dblclick(); await win('read').waitFor(); await until('the letter', async () => /southeast/.test(await win('read').innerText()));
      await run('reply-all'); await compose.waitFor(); is('to everybody', await compose.locator('.names .name[data-item]:visible').allInnerTexts(), ['Lea Klein', 'Jon Bell', 'Harbour Watch']);
      await shut(); await compose.waitFor({ state: 'detached' }); is('an answer in which nothing was written closes with no question', await question.count(), 0);
      await off(true); await win('read').locator('.title').first().click(); await run('reply'); await compose.waitFor();
      is('offline, this device makes the answer', [await field('subject').inputValue(), await compose.locator('.names .name[data-item]:visible').allInnerTexts()],
        ['Re(2): Weather reports', ['Lea Klein']]);
      await field('body').fill('From the boat'); await go('send', compose).click(); await compose.waitFor({ state: 'detached' }); const was = mail.letters.length; await off(false);
      await until('the answer leaves', () => mail.letters.length === was + 1, 12_000); is('under its letter', mail.letters[0].parent, { kind: 'letter', id: 'l-4' });
    },
    async 'files hold Send'() {
      await write(); await field('subject').fill('With a file'); await field('to').fill('Mara Chen'); await field('to').press('Enter');
        await until('the name', () => compose.locator('.names .name[data-item]').count());
      let arrive; const wait = () => { pace.file = new Promise((ok) => { arrive = ok; }); }, was = mail.letters.length; await field('body').fill('The table is here'); wait();
      await compose.locator('input[type="file"]').first().setInputFiles({ name: 'table.txt', mimeType: 'text/plain', buffer: Buffer.from('high 06:12\nlow 12:40') });
      await until('the file is named', async () => /table\.txt/.test(await compose.innerText()));
      is('Send stays in sight beside a file', await compose.evaluate((w) => { const [box, send] = ['.content', '.form [data-go="send"]'].map((s) => w.querySelector(s).getBoundingClientRect());
        return send.top >= box.top && send.bottom <= box.bottom; }), true);
      await go('send', compose).dblclick();
      await until('Send waits, and says it', async () => /when its files are here/.test(await compose.innerText()));
        is('nothing has left', mail.letters.length, was); arrive();
      await compose.waitFor({ state: 'detached' }); await until('it left by itself, once', () => mail.letters.length === was + 1);
        is('with its file', mail.letters[0].attached.length, 1);
      await write(); await field('subject').fill('Another file'); await field('to').fill('Mara Chen'); await field('to').press('Enter');
        await until('the name', () => compose.locator('.names .name[data-item]').count());
      pace.refuse = 'type'; wait(); await compose.locator('input[type="file"]').first().setInputFiles({ name: 'odd.txt', mimeType: 'text/plain', buffer: Buffer.from('odd') });
      await until('the file is named', async () => /odd\.txt/.test(await compose.innerText())); await go('send', compose).click(); arrive();
      await until('a refused file keeps the message here', async () => /could not be attached/.test(await compose.innerText())); is('and nothing left without it', mail.letters.length, was + 1);
      pace.refuse = ''; pace.file = 0; await go('send', compose).click(); await compose.waitFor({ state: 'detached' }); is('Send pressed again', mail.letters.length, was + 2);
    },
    async 'folders'() {
      await front();
      await item('letter:l-1').click(); await run('new-folder'); await win('new-folder').waitFor(); const called = win('new-folder').locator('input').first();
        await called.fill('Harbour'); await called.press('Enter');
        await win('new-folder').waitFor({ state: 'detached' });
      const made = await until('the folder', () => mail.folders.find((f) => f.name === 'Harbour')); await item(`folder:${made.id}`).waitFor();
      await item('letter:l-1').click(); await run('move'); await win('move').waitFor(); await win('move').locator('select').selectOption({ label: 'Harbour' });
        await win('move').locator('select').press('Enter'); await win('move').waitFor({ state: 'detached' });
      await until('moved', () => mail.letters.find((r) => r.id === 'l-1').folder === made.id); await item('letter:l-1').waitFor({ state: 'detached' });
      await item(`folder:${made.id}`).click(); await run('delete'); await question.waitFor(); is('a first question, with the number', /1 item/.test(await question.innerText()), true);
        await choose('delete'); await until('a second question', async () => /Are you sure/.test(await question.innerText())); is('nothing left yet', made.parent, null);
        is('its focus is on Go Back', await focus(), 'stay'); await choose('stay'); is('the folder stays', made.parent, null);
      await item(`folder:${made.id}`).click(); await run('delete'); await question.waitFor(); await choose('delete');
        await until('the second question again', async () => /Are you sure/.test(await question.innerText())); await choose('delete');
      await until('in the Trash', () => made.parent === 'trash'); await item('folder:trash').dblclick(); const trash = page.locator('#w-folder-trash');
        await item(`folder:${made.id}`, trash).click(); await run('restore');
      await until('put back', () => made.parent === null);
      await item(`folder:${made.id}`).waitFor();
    },
    async 'letters typed at once'() {
      await front(); const answer = hold((_, path) => path === '/api/mail/folders'), called = win('new-folder').locator('input').first();
      await item('letter:l-4').click(); await run('new-folder'); await called.waitFor(); await page.keyboard.type('Quay');
      is('New Folder has every letter before the board answers', await called.inputValue(), 'Quay');
      answer(); await until('the folders come', async () => (await win('new-folder').locator('option').count()) > 1); is('and after', await called.inputValue(), 'Quay');
      const again = hold((method, path) => method === 'GET' && path === '/api/mail/folders'); await page.keyboard.press('Enter');
      await win('new-folder').waitFor({ state: 'detached' }); is('its name', mail.folders.some((f) => f.name === 'Quay'), true);
      await item('letter:l-4').click(); await run('move'); await win('move').waitFor(); is('Move has the focus at once', await focus(), 'folder'); again();
      await until('the new folder is in the list', async () => (await win('move').locator('option').allInnerTexts()).includes('Quay')); await shut(); await win('move').waitFor({ state: 'detached' });
    },
    async 'a folder that is not made yet'() {
      const called = win('new-folder').locator('input').first(), ask = async () => { await front(); await item('letter:l-4').click(); await run('new-folder'); await called.waitFor();
        await until('the folders come', async () => (await win('new-folder').locator('option').count()) > 1); };
      await ask(); await shut(); await win('new-folder').waitFor({ state: 'detached' }); is('nothing was typed, and nothing is asked', await question.count(), 0);
      await ask(); await called.fill('Lamps'); await shut(); await question.waitFor(); is('Go Back has the focus', await focus(), 'stay'); await choose('stay');
      is('the name is still there', await called.inputValue(), 'Lamps'); await shut(); await choose('leave'); await win('new-folder').waitFor({ state: 'detached' });
      is('no folder was made', mail.folders.some((f) => f.name === 'Lamps'), false);
    },
    async 'a draft of this device opens at once'() {
      await write(); await field('subject').fill('Tide'); await field('body').fill('High at noon'); await saved('High at noon');
      await until('the window knows it', async () => /Saved/.test(await compose.innerText()));
      const { id } = drafts().find((d) => d.body === 'High at noon'), answer = hold((method, path) => method === 'GET' && path === `/api/drafts/${id}`);
      await page.reload({ waitUntil: 'commit' }); await field('body').waitFor(); is('its words show before the board answers', await field('body').inputValue(), 'High at noon');
      await field('body').press('End'); await page.keyboard.type(', low at six'); answer(); await saved('High at noon, low at six'); await page.waitForTimeout(600);
      is('and what was typed meanwhile stays', [await field('body').inputValue(), texts().filter((t) => /noon/.test(t)).length], ['High at noon, low at six', 1]);
      await shut(); await choose('discard'); await compose.waitFor({ state: 'detached' });
    },
    async 'a board that cannot answer'() {
      await write(); await field('subject').fill('Later'); await field('to').fill('Mara Chen'); await field('to').press('Enter');
        await until('the name', () => compose.locator('.names .name[data-item]').count());
      await field('body').fill('When you can'); await saved('When you can'); await until('the window knows it', async () => /Saved/.test(await compose.innerText()));
      const was = mail.letters.length, full = { status: 503, error: 'TRY_AGAIN' }; next.push(...Array(12).fill(full)); await go('send', compose).click(); await compose.waitFor({ state: 'detached' });
      await until('it says that the board cannot take it now', async () => /board cannot take your message now/.test(await page.locator('#say').textContent()));
      next.length = 0; await until('it leaves by itself', () => mail.letters.length === was + 1, 30_000);
    },
    async 'what is not there any more'() {
      await front(); mail.lost.add('d-pier'); await item('folder:d-pier').dblclick(); const pier = page.locator('#w-folder-d-pier');
      await until('a lost folder says it', async () => /This folder does not exist any more/.test(await pier.locator('.status').innerText().catch(() => ''))); await page.waitForTimeout(300);
      is('and keeps its own sentence', await pier.locator('.status').innerText(), 'This folder does not exist any more.'); mail.lost.clear(); await front();
      const id = `d${'7'.repeat(32)}`; mail.drafts.set(id,
        { id, rev: 1, to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: 'From the phone', body: 'Only the board has it', files: [],
        parent: null, priority: 'normal', at: NOW });
      line('/api/line', { say: 'mail', unread: 2 }); await item(`draft:${id}`).waitFor(); await off(true); await item(`draft:${id}`).dblclick();
      await until('the window says why it is empty', async () => /You are offline/.test(await compose.locator('.fault').innerText().catch(() => '')));
      is('and nothing else', /could not open/.test(await compose.innerText()), false);
      await off(false); await compose.locator('[data-go="retry"]').click(); await field('body').waitFor(); is('then it opens', await field('body').inputValue(), 'Only the board has it');
      await shut(); await choose('discard'); await compose.waitFor({ state: 'detached' });
    },
    async 'taken back'() {
      await front(); await item('letter:l-3').click(); await run('unsend'); await win('history').waitFor();
      await until('what became of each copy', async () => /what became of each copy/.test(await win('history').innerText()) && /Taken back/.test(await win('history').innerText())); await shut();
    },
    async 'next unread'() {
      await front(); await item('letter:l-2').click();
        if (!mail.letters.find((r) => r.id === 'l-2').unread) { await run('flag'); await until('flagged', () => mail.letters.find((r) => r.id === 'l-2').unread); }
      await item('letter:l-5').click(); await run('next'); await until('the unread letter opens', async () => /Tide chart/.test(await win('read').innerText()));
        await until('and is read', () => !mail.letters.find((r) => r.id === 'l-2').unread);
      is('its file can be saved', await win('read').locator('[data-go="download"]').first().getAttribute('href'), '/files/mail/l-2/f-chart');
      const files = await win('read').locator('.attachment').allInnerTexts();
      is('a type that no window shows says so', files.map((words) => [/View/.test(words), /This type does not open in a window\. You can download it\./.test(words)]), [[true, false], [false, true]]);
    },
    async 'a long list'() {
      many(90); line('/api/line', { say: 'mail', unread: 1 }); const body = win('mail').locator('.content'); await front();
        await until('the pages', async () => (await win('mail').locator('[data-item]').count()) >= 30);
      await win('mail').locator('[data-sort="subject"] button').click(); await until('sorted', () => win('mail').locator('[data-sort="subject"][aria-sort="ascending"]').count());
      for (let i = 0; i < 40 && !(await win('mail').innerText()).includes('Watch report 089');
        i++) { await body.evaluate((n) => { for (const e of [n, ...n.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 4) e.scrollTop = e.scrollHeight; });
        await page.waitForTimeout(100); }
      is('the last one is reached', (await win('mail').innerText()).includes('Watch report 089'), true);
      const last = win('mail').locator('[data-item]', { hasText: 'Watch report 089' }), order = async (way) => { await win('mail').locator('[data-sort="subject"] button').click();
        await until(way, () => win('mail').locator(`[data-sort="subject"][aria-sort="${way}"]`).count()); };
      await last.click(); await order('descending'); await until('the first page', () => last.count()); await order('ascending'); await until('another page', async () => !(await last.count()));
      for (let i = 0; i < 40 && !(await last.count()); i++) { await body.evaluate((n) => { n.scrollTop = n.scrollHeight; }); await page.waitForTimeout(100); }
      is('the chosen letter is still chosen on its later page', await last.getAttribute('aria-selected'), 'true');
      // An order that does not come leaves the rows as they are, and the heading says the order that they have.
      const says = () => win('mail').locator('.cols [aria-sort]').evaluateAll((all) => all.map((e) => [e.dataset.sort, e.getAttribute('aria-sort')])),
        rows = () => win('mail').locator('[data-item]').evaluateAll((all) => all.map((e) => e.dataset.item)), had = await rows();
      await page.route('**/api/mail?*', (route) => route.fulfill({ status: 503, json: { error: 'TRY_AGAIN' } }), { times: 1 }); await win('mail').locator('[data-sort="size"] button').click();
      await until('the window says that it did not work', async () => /try again/i.test(await win('mail').innerText()));
      is('the heading says the order of the rows', await says(), [['subject', 'ascending']]); is('and the rows are the same', await rows(), had);
      await win('mail').locator('[data-sort="size"] button').click(); await until('the order that comes', async () => JSON.stringify(await says()) === '[["size","ascending"]]');
    },
    // The last step: the page has another member after it.
    async 'somebody else signs in'() {
      await write(); next.push({ status: 503, error: 'TRY_AGAIN' }); await field('body').fill('Mine alone');
      await until('the words wait for the next try', async () => !next.length && /device/i.test(await compose.innerText()));
      mail.drafts = new Map(); mail.me = { id: 'p_jopark0000000000000000000000000', name: 'Jo Park' }; line('/api/line', { say: 'desk' });
      await until('the page has the second member', async () => /Jo Park/.test(await win('desktop').innerText())); await page.waitForTimeout(5_000);
      is('the words of the first one do not reach the account of the second one', texts(), []);
    },
  };
  await item(phone ? 'letter:l-1' : 'letter:l-1').waitFor();
  if (phone) {
    const back = page.locator('#menubar .back'), title = () => page.locator('.window.active').getAttribute('data-win');
    await item('letter:l-2').tap(); await win('read').waitFor(); await until('the letter', async () => /revised chart/.test(await win('read').innerText()));
    await back.tap(); await until('Back gives MailBox', async () => (await title()) === 'mail'); await win('mail').locator('[data-go="compose"]').first().tap(); await compose.waitFor();
    await field('subject').fill('From the pier'); await field('to').pressSequentially('mar'); await compose.locator('.suggest li').first().tap();
      await field('body').fill('On my phone'); await saved('On my phone');
    is('a file or a photo can be added', await compose.locator('input[type="file"]').count() > 0, true);
    is('nothing goes sideways', await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth), 0);
    const was = mail.letters.length; await go('send', compose).tap(); await until('it left', () => mail.letters.length === was + 1);
      await until('and MailBox is back', async () => (await title()) === 'mail');
    if (faults.length) throw new Error(`\n${faults.join('\n')}`);
    return;
  }
  const only = process.env.ONLY?.split(',');
  for (const [name, step] of Object.entries(steps)) {
    if (only && !only.includes(name)) continue;
    try { await step(); console.log(`ok   ${name}`); } catch (e) { faults.push(`${name}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`);
      await page.screenshot({ path: `${process.env.SHOTS ?? '.'}-fault-${name.replaceAll(' ', '-')}.png` }); await off(false);
      pace.slow = 0; pace.file = 0; pace.search = 0; pace.hold?.let(); next.length = 0;
      if (await question.count()) await choose('discard').catch(() => page.keyboard.press('Escape'));
        if (await compose.count()) { await shut(); if (await question.count()) await choose('discard').catch(() => {}); } }
  }
  if (faults.length) throw new Error(`\n${faults.join('\n')}`);
}
