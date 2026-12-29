// follows: proof, quiet
//   node tools/stage.mjs sign --look office --size 960x680 --do test/sign-page/page/walk.mjs
// The sign-in walked in the built page: guest, letter, link, name, suspension, sessions, and a network that falls at each step. It stops with the list of what is false.
import { strict as assert } from 'node:assert';

export default async function walk({ page, line, answers }) {
  const { start, refused, LINK, OWN, OTHER, NOW, ME } = answers, base = new URL(page.url()).origin, faults = [], hung = () => new Promise(() => {});
  // The Desktop belongs to another area. Without it, being signed in is what the step looks at.
  await page.evaluate(() => { location.hash = '#open=desktop'; }); await new Promise((done) => setTimeout(done, 300));
  const desk = (await page.locator('#w-desktop').count()) > 0;
  if (!desk) console.log('no Desktop here: the steps look at who is signed in');
  const phone = (await page.evaluate(() => innerWidth)) < 700, now = () => answers.at.now;
  const at = (win, what = '') => page.locator(`#w-${win} ${what}`), go = (win, name) => at(win, `.content [data-go="${name}"]`).last();
  const open = () => page.evaluate(() => [...document.querySelectorAll('.window')].map((w) => w.dataset.win)).catch(() => ['login']); // the page starts again at this moment
  const seen = (win) => at(win).waitFor({ timeout: 8_000 }), gone = (win) => at(win).waitFor({ state: 'detached', timeout: 8_000 });
  const cards = ['login', 'splash', 'sent'];
  const inside = async () => {
    if (desk) await at('desktop').waitFor({ state: 'attached', timeout: 8_000 });
    else await until('the board', async () => now().who === 'member' && !(await open()).some((k) => cards.includes(k))); };
  const load = async (path, change = {}) => {
    await page.context().setOffline(false);
    await page.clock.setFixedTime(NOW);
    answers.at.now = { ...start(), ...change };
    await page.goto('about:blank');
    await page.goto(base + path);
    await page.locator('#stage[data-ready]').waitFor();
  };
  const ask = async (to = 'anna.wells@example.com') => { await page.fill('#w-login [name=email]', to); await go('login', 'send-link').click(); };
  const until = async (what, test) => { for (let i = 0; i < 80; i++) { if (await test()) return; await new Promise((done) => setTimeout(done, 100)); } assert.fail(`never: ${what}`); };
  /** Messages of the member that wait on this device for the network. */
  const waits = (count) => page.evaluate(async ({ ME, count, at }) => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open(`bbs-${ME}`); r.onsuccess = () => ok(r.result); r.onerror = no; }), one = db.transaction('waiting', 'readwrite');
    for (let i = 1; i <= count; i++) one.objectStore('waiting').put({ id: `d-${i}`, at, title: 'Fog at six', to: 'Harbour Watch', why: '', failed: 0, saved: false, state: 'waiting', draft: {
      id: `d-${i}`, rev: 1, to: [{ kind: 'conference', id: 'c-harbour', name: 'Harbour Watch' }], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: 'Fog at six', body: 'Text.',
      files: [], parent: null, priority: 'normal', at } });
    await new Promise((ok) => { one.oncomplete = ok; }); db.close();
  }, { ME, count, at: NOW });
  /** The window of the suspension says how many were not sent, and its three buttons are in sight with that sentence. */
  const unsent = async (words) => {
    assert.equal(await at('suspended', '[data-unsent]').innerText(), words);
    const hidden = await at('suspended', '.bar button').evaluateAll((all) => all.filter((b) => { const r = b.getBoundingClientRect(),
      on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(on === b || b.contains(on)); }).map((b) => b.textContent));
    assert.deepEqual(hidden, []);
  };
  const step = async (name, run) => {
    try { await run(); console.log(`ok   ${name}`); } catch (e) { faults.push(name); console.log(`NO   ${name}\n     ${String(e.message).split('\n').slice(0, 6).join('\n     ')}`); }
  };

  if (desk) await step('a guest goes in and reads, and the cards are gone', async () => {
    await load('/');
    assert.deepEqual(await open(), ['splash']);
    await go('splash', 'guest').click(); await seen('desktop'); await gone('splash');
    assert.deepEqual(await open(), ['desktop']);
  });
  if (desk) await step('a guest who reads something goes back to it', async () => {
    await load('/#open=desktop'); await page.evaluate(() => { location.hash = '#open=login&next=%2Fc%2Fc-harbour%2F41'; }); await seen('login');
    await go('login', 'guest').click(); await gone('login'); assert.deepEqual(await open(), ['desktop']);
  });
  await step('the way back goes in the request, and opens after the link', async () => {
    await load('/#open=session'); await seen('login');
    assert.equal(await page.inputValue('#w-login [name=email]'), '');
    await ask(); await seen('sent');
    assert.equal(now().letters[0].next, '/#open=session');
    await page.goto('about:blank'); await page.goto(`${base}/sign-in#${LINK}`); await seen('session');
    assert.equal(new URL(page.url()).pathname, '/'); assert.ok(!page.url().includes(LINK));
  });
  await step('the link that is put in the same tab opens, from the other side of the card and from the splash', async () => {
    for (const from of ['sent', 'splash']) {
      await load('/sign-in'); await seen('login'); if (from === 'sent') await ask(); else await go('login', 'cancel').click(); await gone('login'); await seen(from);
      await page.goto(`${base}/sign-in#${LINK}`); await inside(); assert.equal(new URL(page.url()).pathname, '/'); assert.ok(!page.url().includes(LINK));
    }
  });
  await load('/#open=post&id=c-harbour&n=41', { becomes: 'new' });
  if (await at('post').waitFor({ timeout: 3_000 }).then(() => true, () => false)) await step('a visitor who presses Reply comes back to the same post, with a name', async () => {
    await page.locator('#w-post [data-go=reply]').last().click(); await seen('login'); await ask('jo.park@example.com'); await seen('sent');
    await page.goto('about:blank'); await page.goto(`${base}/sign-in#${LINK}`); await seen('join');
    await page.fill('#w-join [name=name]', 'Jo Park'); await page.check('#w-join [name=sixteen]'); await page.check('#w-join [name=rules]'); await go('join', 'enter').click();
    await seen('post'); await at('post').getByText('It moved.').waitFor({ timeout: 8_000 });
  });
  else console.log('no reading window here: Reply is not walked');
  await step('the other side shows the address and no trace of the letter', async () => {
    await load('/#open=login'); await ask(); await seen('sent');
    const text = await at('sent').innerText(), html = await page.content();
    assert.ok(text.includes('anna.wells@example.com')); assert.match(text, /mail box/i); assert.match(text, /in 45\s?s/);
    assert.ok(!html.includes('sign-in#') && !html.includes(LINK)); assert.equal(await at('sent', ':is(iframe,a)').count(), 0);
    assert.equal(await page.locator('input[type=password],[autocomplete*=password],[autocomplete=one-time-code]').count(), 0);
  });
  await step('a new letter waits its time, then leaves once', async () => {
    assert.ok(await go('sent', 'again').isDisabled());
    now().clock = 46_000; await page.clock.setFixedTime(NOW + 46_000);
    await until('the button', () => go('sent', 'again').isEnabled());
    await go('sent', 'again').click(); await until('the second letter', () => now().letters.length === 2);
    await until('the wait again', () => go('sent', 'again').isDisabled());
  });
  const clocks = [[30_000, '30 seconds ahead'], [-30_000, '30 seconds behind'], [-3_600_000, 'an hour late']];
  for (const [wrong, words] of clocks) await step(`a computer that is ${words} asks when the board says yes`, async () => {
    await load('/#open=login'); await page.clock.setFixedTime(NOW + wrong); await ask(); await seen('sent');
    await until('45 s', async () => /in 45\s?s/.test(await at('sent').innerText()));
    const passes = async (ms) => { now().clock = ms; await page.clock.setFixedTime(NOW + wrong + ms); await new Promise((done) => setTimeout(done, 1_300)); };
    await passes(45_500); assert.ok(await go('sent', 'again').isDisabled(), 'the button waits for the board');
    await passes(46_000); await until('the button', () => go('sent', 'again').isEnabled());
  });
  await step('another address comes back to the card, with the first one ready to be changed', async () => {
    await go('sent', 'another').click(); await seen('login'); await gone('sent');
    assert.equal(await page.inputValue('#w-login [name=email]'), 'anna.wells@example.com');
  });
  await step('the tab that waited comes in when the letter was opened in another one', async () => {
    await load('/#open=login&next=%2F%23open%3Dsession'); await ask(); await seen('sent'); now().who = 'member';
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await seen('session');
  });
  await step('an address that is not one never leaves', async () => {
    await load('/#open=login'); await ask('anna@'); await at('login', '.wrong').waitFor();
    assert.equal(now().letters.length, 0); assert.equal(await page.getAttribute('#w-login [name=email]', 'aria-invalid'), 'true');
  });
  await step('the keyboard alone does it, in the other language, and the address stays', async () => {
    await load('/#open=login'); await page.locator('#w-login [name=email]').focus(); await page.keyboard.type('anna.wells@example.com');
    await go('login', 'language').focus(); await page.keyboard.type('Fr');
    await until('French', async () => (await at('login', '.content').getAttribute('lang')) === 'fr');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.go), 'language');
    assert.equal(await page.inputValue('#w-login [name=email]'), 'anna.wells@example.com');
    await page.locator('#w-login [name=email]').focus(); await page.keyboard.press('Enter'); await seen('sent');
    assert.equal(now().letters[0].lang, 'fr'); await go('sent', 'language').selectOption('en');
  });
  await step('the card and the choice of a name open the terms and the privacy page in the language that they show', async () => {
    const papers = (win) => at(win, '.content a[target=_blank]').evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    for (const [win, path, who] of [['login', '/#open=login', 'visitor'], ['join', '/', 'new']]) {
      await load(path, { who }); await seen(win); assert.deepEqual(await papers(win), ['/terms', '/privacy'], win);
      for (const [lang, all] of [['fr', ['/conditions', '/confidentialite']], ['ko', ['/terms', '/privacy']], ['en', ['/terms', '/privacy']]]) {
        await go(win, 'language').selectOption(lang); await until(lang, async () => (await at(win, '.content').getAttribute('lang')) === lang); assert.deepEqual(await papers(win), all, `${win} ${lang}`);
      }
    }
  });
  await step('cut while asking: the card says so, Cancel stops the wait and keeps the address', async () => {
    await load('/#open=login'); await page.context().setOffline(true); await ask(); await at('login', '[data-state=offline]').first().waitFor();
    await go('login', 'cancel').click(); assert.equal(await at('login', '[data-state]').count(), 0);
    assert.equal(await page.inputValue('#w-login [name=email]'), 'anna.wells@example.com');
    await page.context().setOffline(false); await new Promise((done) => setTimeout(done, 3_000));
    assert.equal(now().letters.length, 0); await go('login', 'send-link').click(); await seen('sent'); assert.equal(now().letters.length, 1);
  });
  await step('cut while asking: the request leaves by itself with the network, once', async () => {
    await load('/#open=login'); await page.context().setOffline(true); await ask(); await at('login', '[data-state=offline]').first().waitFor();
    await page.context().setOffline(false); await seen('sent'); assert.equal(now().letters.length, 1);
  });
  if (desk) await step('Enter and the picture let a guest in, as the main button does', async () => {
    await load('/'); assert.equal(await at('splash', '.default').getAttribute('data-go'), 'guest'); await page.keyboard.press('Enter'); await seen('desktop'); await gone('splash');
    await load('/'); await at('splash', '.sky').click(); await seen('desktop'); await gone('splash');
  });
  await step('a guest chooses a theme on the first page: it shows at once, stays after a reload, and goes with them into the account', async () => {
    const look = () => page.evaluate(() => document.querySelector('#stage').className), chosen = () => at('splash', '.theme[aria-pressed=true]').evaluateAll((all) => all.map((b) => b.dataset.look));
    const was = await page.evaluate(() => localStorage.getItem('bbs.look')), to = was === 'office' ? 'early' : 'office';
    try {
      await load('/'); await at('splash', `[data-look=${to}]`).focus(); await page.keyboard.press('Enter'); await until(to, async () => (await look()).includes(to)); assert.deepEqual([await chosen(), await open()], [[to], ['splash']]);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.look), to, 'the focus stays on the choice'); await load('/'); assert.ok((await look()).includes(to)); assert.deepEqual(await chosen(), [to]);
      await load(`/sign-in#${LINK}`, { becomes: 'new' }); await seen('join'); assert.ok((await look()).includes(to), 'the choice of a name keeps the theme');
      await page.fill('#w-join [name=name]', 'Jo Park'); for (const box of ['sixteen', 'rules']) await page.check(`#w-join [name=${box}]`);
      await go('join', 'enter').click(); await until('the settings', () => now().settings?.look === to); assert.equal(now().joined.name, 'Jo Park');
    } finally { await page.evaluate((l) => (l ? localStorage.setItem('bbs.look', l) : localStorage.removeItem('bbs.look')), was); }
  });
  await step('« Connect… » opens the card, Cancel closes it, and the first page is there', async () => {
    await load('/'); await go('splash', 'login').click(); await seen('login'); await go('login', 'cancel').click(); await gone('login'); assert.deepEqual(await open(), ['splash']);
  });
  await step('cut while the link opens: the same link opens again by itself', async () => {
    await load(`/sign-in#${LINK}`, { use: hung }); await at('login', '.busy').waitFor(); await page.context().setOffline(true);
    await go('login', 'retry').waitFor(); now().use = null; await page.context().setOffline(false); await inside(); assert.equal(await at('login').count(), 0);
  });
  await step('Cancel while the link opens leaves nobody half in', async () => {
    await load(`/sign-in#${LINK}`, { use: hung }); await at('login', '.busy').waitFor(); await go('login', 'cancel').click(); await gone('login');
    await until('the end of the session', () => now().outs === 1); assert.equal(new URL(page.url()).pathname + new URL(page.url()).hash, '/'); assert.deepEqual(await open(), ['splash']);
  });
  await step('a link that is over offers a new one, and the card takes an address', async () => {
    await load('/sign-in#an-old-link'); await go('login', 'renew').click(); await page.locator('#w-login [name=email]').waitFor();
    assert.equal(new URL(page.url()).pathname, '/'); await ask(); await seen('sent');
  });
  await step('a second link opened in the same tab is read', async () => {
    await load('/sign-in#an-old-link'); await go('login', 'renew').waitFor(); await page.evaluate((link) => { location.hash = `#${link}`; }, LINK); await inside(); assert.equal(now().outs, 0);
  });
  await step('a member who opens a link again is heard each time, and a refused one says so', async () => {
    await load('/', { who: 'member' });
    for (let i = 1; i <= 2; i++) { await page.goto('about:blank'); await page.goto(`${base}/sign-in#${LINK}`); await until(`use ${i}`, () => now().used === i); await inside(); }
    await page.goto('about:blank'); await page.goto(`${base}/sign-in#an-old-link`); await go('login', 'renew').waitFor(); assert.equal(now().outs, 0);
  });
  await step('a member who opens the link of somebody else is asked first: Enter stays, and nothing leaves', async () => {
    const stays = async () => {
      await gone('login'); await inside(); const url = new URL(page.url()); assert.equal(url.pathname + url.hash, '/'); assert.deepEqual([now().used, now().outs, now().other], [0, 0, undefined]);
    };
    await load(`/sign-in#${OTHER}`, { who: 'member' }); await go('login', 'stay').waitFor();
    assert.match(await at('login').innerText(), /You are signed in as Anna Wells\. This link opens another account\./);
    assert.deepEqual(await at('login', '.bar:last-child button').evaluateAll((all) => all.map((b) => b.dataset.go)), ['stay', 'open-other']);
    // The first key of the page: nothing was touched before it, and the focus is still on the window.
    await until('the focus', () => page.evaluate(() => document.activeElement.closest('[data-win]')?.dataset.win === 'login')); await page.keyboard.press('Enter'); await stays();
    await load(`/sign-in#${OTHER}`, { who: 'member' }); await go('login', 'stay').waitFor();
    // A network that falls and comes back sends nothing before the answer.
    await page.context().setOffline(true); await new Promise((done) => setTimeout(done, 300)); await page.context().setOffline(false); await new Promise((done) => setTimeout(done, 2_500));
    assert.equal(now().used, 0); await go('login', 'stay').waitFor();
    await go('login', 'language').selectOption('fr');
    await until('French', async () => /Votre session est ouverte sous le nom Anna Wells\./.test(await at('login').innerText())); await go('login', 'language').selectOption('en');
    await go('login', 'stay').focus(); await page.keyboard.press('Enter'); await stays();
    await page.reload(); await page.locator('#stage[data-ready]').waitFor(); await stays();
    await load(`/sign-in#${OTHER}`, { who: 'member' }); await go('login', 'stay').waitFor(); await page.keyboard.press('Escape'); await stays();
  });
  await step('the other account opens after a yes, and the own link of the member opens at once', async () => {
    await load(`/sign-in#${OTHER}`, { who: 'member' }); await go('login', 'open-other').waitFor();
    const again = page.waitForEvent('load'); // the page of Anna starts again for Mara, and the next step waits for it
    await go('login', 'open-other').click(); await until('Mara', () => now().other === true); await again; await inside(); assert.equal(now().used, 1);
    await load(`/sign-in#${OWN}`, { who: 'member' }); await until('the use', () => now().used === 1); await inside(); assert.equal(await at('login').count(), 0);
  });
  await step('the member signs out in another tab while the question is there: the link opens', async () => {
    await load(`/sign-in#${OTHER}`, { who: 'member' }); await go('login', 'stay').waitFor(); now().who = 'visitor'; line('/api/line', { say: 'over', why: 'signed-out' });
    await until('the use', () => now().used === 1); await inside();
  });
  await step('a robot, and too many requests, keep the link', async () => {
    await load(`/sign-in#${LINK}`, { use: () => refused(403, 'CLOSED') }); await go('login', 'renew').waitFor(); assert.match(await at('login').innerText(), /robot/);
    await load(`/sign-in#${LINK}`, { use: () => refused(429, 'WAIT') }); await go('login', 'retry').waitFor(); now().use = null; await go('login', 'retry').click(); await inside();
  });
  await step('a new person chooses a name: refused names and missing boxes stay in the window', async () => {
    await load(`/sign-in#${LINK}`, { becomes: 'new', letters: [{ next: '/#open=session' }] }); await seen('join');
    for (const name of ['listed', 'online', 'sixteen', 'rules']) assert.ok(!(await page.isChecked(`#w-join [name=${name}]`)), `${name} is off`);
    await page.fill('#w-join [name=name]', 'Operator'); await go('join', 'enter').click(); assert.equal(await at('join', '.wrong').count(), 2); assert.equal(now().joined, null);
    await page.check('#w-join [name=sixteen]'); await go('join', 'enter').click(); assert.equal(await at('join', '.wrong').count(), 1);
    await page.check('#w-join [name=rules]'); await go('join', 'enter').click();
    await until('the refusal', async () => /belongs to the board/.test(await at('join').innerText())); assert.equal(now().joined, null);
    await page.fill('#w-join [name=name]', 'Jo Park'); await go('join', 'enter').click(); await seen('session');
    assert.deepEqual(now().joined, { name: 'Jo Park', listed: false, online: false, sixteen: true, rules: true, lang: 'en', zone: 'America/Toronto' });
  });
  await step('a new person who closes the window stays, and « Cancel and leave » signs them out', async () => {
    await load('/', { who: 'new' }); await page.keyboard.press('Escape'); await until('the sentence', async () => /signs you out/.test(await at('join').innerText()));
    await go('join', 'leave-join').click(); await seen('splash'); assert.equal(now().outs, 1); await gone('join');
  });
  await step('a suspended person reads why and until when, keeps the page, and can sign out', async () => {
    await load('/', { who: 'suspended' }); const text = await at('suspended').innerText(); assert.match(text, /two warnings/); assert.match(text, /December 30, 2026/);
    assert.equal(await at('suspended', '[data-state=suspended]').count(), 1); assert.equal(await at('suspended', '[data-unsent]').count(), 0, 'nothing waited');
    await page.keyboard.press('Escape'); await until('the sentence', async () => /This window stays open/.test(await at('suspended').innerText()));
    for (const name of ['export', 'leave']) assert.equal(await go('suspended', name).count(), 1);
    await go('suspended', 'sign-out').click(); await seen('splash'); assert.equal(now().outs, 1);
  });
  if (!phone) await step('the menus of somebody who has no name yet, or who is suspended, end the session, and nothing in them waits for a sign-in', async () => {
    const offered = () => page.evaluate(() => [...document.querySelectorAll('[data-menu]')].flatMap((head) => { head.click();
      return [...document.querySelectorAll('#menu .cmd:not([aria-disabled=true])')].map((row) => row.dataset.go); }));
    const some = ['login', 'sign-out', 'compose', 'new-room', 'new-date', 'listed', 'help'], of = (names) => some.filter((name) => names.includes(name));
    for (const who of ['new', 'suspended']) { await load('/', { who }); assert.deepEqual(of(await offered()), ['sign-out', 'help'], who); }
    await load('/', { who: 'member' }); await inside(); assert.deepEqual(of(await offered()), some.slice(1));
    await load('/'); assert.deepEqual(of(await offered()), ['login', 'compose', 'help'], 'a visitor who writes is asked to sign in');
  });
  await step('a member who finds the suspension when the page opens reads what was not sent', async () => {
    await load('/', { who: 'member' }); await inside(); await waits(1); await load('/', { who: 'suspended' });
    await unsent('One message was waiting on this device. It was not sent, and it was removed.');
  });
  await step('a suspension that comes while the page is open takes its place', async () => {
    await load('/', { who: 'member' }); await inside(); await waits(2);
    // As the real board: no session is left, and the word of the line is the only one that holds the reason.
    now().who = 'visitor'; line('/api/line', { say: 'over', why: 'suspended', suspended: { why: 'Three posts sold a service after two warnings.', until: NOW + 14 * 86_400_000 } });
    await seen('suspended'); const text = await at('suspended').innerText(); assert.match(text, /two warnings/); assert.match(text, /December 30, 2026/);
    assert.deepEqual(await open(), ['suspended']); assert.ok(!(await page.locator('#notice').isVisible()), 'the page says « signed out »');
    await unsent('2 messages were waiting on this device. They were not sent, and they were removed.');
    await go('suspended', 'export').click(); await seen('login'); assert.match(await at('login').innerText(), /same place after you sign in/); await go('login', 'cancel').click(); await gone('login');
    await go('suspended', 'sign-out').click(); await seen('splash'); await gone('suspended');
  });
  await step('Session Status ends one session, then the others, then this one', async () => {
    await load('/', { who: 'member' }); await page.evaluate(() => { location.hash = '#open=session'; });
    const row = (id) => at('session', `[data-item="session:${id}"]`); await row('s-phone').waitFor(); assert.ok(await go('session', 'end-session').isDisabled());
    assert.deepEqual(await Promise.all(['s-here', 's-phone'].map((id) => row(id).locator('.glyph').first().getAttribute('data-kind'))), ['computer', 'telephone'], 'the drawing of each device');
    if (!phone) {
      const [box, bar] = [await at('session').boundingBox(), await go('session', 'close').boundingBox()];
      assert.deepEqual([box.x, box.y, box.width, box.height], [247, 150, 464, 490]); assert.ok(bar.y + bar.height < box.y + box.height, 'the buttons are in sight');
    }
    await row('s-phone').click(); await go('session', 'end-session').click(); await row('s-phone').waitFor({ state: 'detached' }); assert.equal(await row('s-old').count(), 1);
    await go('session', 'end-others').click(); await row('s-old').waitFor({ state: 'detached' }); assert.ok(await go('session', 'end-others').isDisabled());
    assert.equal(await at('session', '[data-waiting]').getAttribute('data-waiting'), '1');
    await row('s-here').click(); await go('session', 'end-session').click(); await seen('splash'); assert.equal(now().outs, 1);
  });
  if (!phone) await step('« Sign Out This Device » of the menus and of the right button ends the chosen session', async () => {
    await load('/', { who: 'member' }); await page.evaluate(() => { location.hash = '#open=session'; }); const line = page.locator('#menu [data-go="end-session"]');
    const row = (id) => at('session', `[data-item="session:${id}"]`), off = async () => { await page.locator('[data-menu="Service"]').click(); return line.getAttribute('aria-disabled'); };
    await row('s-phone').waitFor(); assert.equal(await off(), 'true'); await page.keyboard.press('Escape'); await row('s-phone').click(); assert.notEqual(await off(), 'true');
    await line.click(); await row('s-phone').waitFor({ state: 'detached' }); await row('s-old').click({ button: 'right' }); await line.click(); await row('s-old').waitFor({ state: 'detached' });
    assert.equal(await row('s-here').count(), 1); assert.equal(now().outs, 0);
  });
  console.log(faults.length ? `\n${faults.length} false${phone ? ' on the phone' : ''}` : '\nall true');
  if (faults.length) throw new Error(faults.join('\n'));
}
