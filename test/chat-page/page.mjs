// follows: proof
// What a person does in the rooms, in the real page: node tools/stage.mjs chat --open chat --do test/chat-page/page.mjs [--size 375x812]
import { strict as assert } from 'node:assert';
import { board, invite, jon, mara, next, NOW, petra, rooms, seen } from './answers.mjs';

const until = async (what, said, ms = 6_000) => { const end = Date.now() + ms;
  for (;;) { if (await what()) return; if (Date.now() > end) throw new Error(`waited in vain: ${said}`); await new Promise((ok) => setTimeout(ok, 40)); } };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export default async ({ page, line }) => {
  const phone = page.viewportSize().width < 700, has = (sel, text) => page.locator(sel).filter({ hasText: text });
  const lineOf = (win, text) => has(`#w-${win} .chatlog .line`, text), field = (win) => page.locator(`#w-${win} [name=line]`);
  const talk = (room, ...lines) => line(`/api/rooms/${room}/line`, { say: 'lines', lines });
  const said = (n, who, text, kind = 'said') => ({ n, id: `x-${n}`, who, text, at: NOW, kind });
  const focus = () => page.evaluate(() => { const n = document.activeElement; return `${n.closest('.window')?.id ?? ''} ${n.name ?? n.dataset.go ?? n.dataset.item ?? n.tagName}`; });
  const done = [], ok = (what) => { done.push(what); }, question = page.locator('dialog[open]');
  /** Escape where something was typed: one question comes, and Enter on « Go Back » keeps every word. */
  const kept = async (box, asks) => { const words = await box.inputValue(); await box.focus(); await page.keyboard.press('Escape'); await question.waitFor();
    assert.match(await question.innerText(), asks); await page.keyboard.press('Enter');
    await until(async () => (await question.count()) === 0, 'the question goes'); assert.equal(await box.inputValue(), words); };

  // 0 · The window opened by its address has the line of its room, once, and the list of the other rooms has none.
  await page.addInitScript(() => { const Real = WebSocket; window.lines = [];
    window.WebSocket = class extends Real { constructor(...all) { super(...all); window.lines.push(new URL(all[0]).pathname); } }; });
  await page.goto(`${new URL(page.url()).origin}/#open=chat&id=rooms`); await page.reload();
  await page.locator('[data-win=chat] .rooms [data-item="room:r-long"]').waitFor(); await wait(600);
  assert.deepEqual((await page.evaluate(() => window.lines)).filter((path) => path.startsWith('/api/rooms/')), ['/api/rooms/r-public/line']); ok('one line for one room, none for the list');
  await page.goto(`${new URL(page.url()).origin}/#open=chat`); await page.reload(); await page.locator('#w-chat .line').first().waitFor();
  // A name in a line of talk answers over the whole height of a target, and nothing cuts it to the height of its letters.
  const name = page.locator('#w-chat .line .byline').nth(1); await name.scrollIntoViewIfNeeded();
  const tall = await name.evaluate((n) => {
    const b = n.getBoundingClientRect(), x = b.x + b.width / 2, y = Math.round(b.y + b.height / 2); let found = 0;
    for (let d = -40; d <= 40; d++) if (document.elementFromPoint(x, y + d) === n) found++;
    return found;
  });
  assert.ok(tall >= (phone ? 44 : 24), `the name answers over ${tall} px`);
  ok('the target of a name');

  // 1 · Who is there, a line sent with Enter, and the same line said by the room once.
  await until(async () => (await lineOf('chat', 'Has the fog').count()) === 1, 'the talk');
  // A phone gives the names one row: the first of them, then how many more there are.
  if (phone) { const more = page.locator('#w-chat [data-everybody]'); assert.equal(await more.innerText(), 'and 2 more'); await more.tap(); ok('the names of a phone have one row, and open'); }
  assert.deepEqual(await page.locator('#w-chat [data-here] [data-item]').evaluateAll((all) => all.map((n) => n.textContent)), ['Anna Wells', 'Jon Bell', 'Mara Chen']);
  await field('chat').fill('Good evening to all.'); await field('chat').press('Enter');
  await until(async () => (await lineOf('chat', 'Good evening to all.').count()) === 1, 'my line');
  assert.equal(await field('chat').inputValue(), '');
  await until(() => seen.some(([door]) => door === 'POST /api/rooms/r-public/lines'), 'the request');
  const mine = seen.find(([door]) => door.endsWith('/lines'))[1];
  talk('r-public', { ...said(4, { id: 'p_annawells00000000000000000000000', name: 'Anna Wells' }, mine.text), id: mine.id });
  await wait(150);
  assert.equal(await lineOf('chat', 'Good evening to all.').count(), 1); ok('a line is there once');

  // 2 · A line that waits says so, keeps its order, and leaves with the same id.
  next.push([429, { error: 'WAIT', why: 'slow' }], [429, { error: 'WAIT', why: 'slow' }]); seen.length = 0;
  await field('chat').fill('first'); await field('chat').press('Enter'); await field('chat').fill('second'); await field('chat').press('Enter');
  await until(async () => (await page.locator('#w-chat .line[data-state=waiting]').count()) === 2, 'two lines that wait');
  assert.match(await page.locator('#w-chat .line[data-state=waiting]').first().innerText(), /waiting to be sent/);
  await until(() => seen.filter(([d]) => d.endsWith('/lines')).length === 4, 'the lines leave', 9_000);
  const sent = seen.filter(([d]) => d.endsWith('/lines')).map(([, i]) => i); assert.deepEqual(sent.map((i) => i.text), ['first', 'first', 'first', 'second']);
    assert.equal(new Set(sent.slice(0, 3).map((i) => i.id)).size, 1);
  await until(async () => (await page.locator('#w-chat .line[data-state=waiting]').count()) === 0, 'nothing waits'); ok('waiting lines leave in order');

  // 3 · A refused line comes back in the field with its reason.
  next.push([403, { error: 'CLOSED' }]); await field('chat').fill('not here'); await field('chat').press('Enter');
  await until(async () => (await field('chat').inputValue()) === 'not here', 'the text came back');
  assert.match(await page.locator('#w-chat .status').innerText(), /not sent/); await field('chat').fill(''); ok('a refused line comes back');

  // 4 · Another room at the same time. Older lines stay still while somebody talks.
  const row = page.locator('#w-chat [data-item="room:r-long"]'); assert.equal(await row.count(), 1);
  await row.focus(); await page.keyboard.press('Enter');
  await until(async () => (await lineOf('room-r-long', 'Line 160 ').count()) === 1, 'the second room');
  const log = page.locator('#w-room-r-long .chatlog'), top = () => log.evaluate((n) => n.scrollTop), low = () => log.evaluate((n) => n.scrollHeight - n.clientHeight - n.scrollTop);
  assert.ok((await low()) < 8, 'the window opens at the last line'); assert.equal(await page.locator('#w-room-r-long .note').innerText(), 'Who is up tonight?');
  await log.evaluate((n) => { n.scrollTop = 300; }); await wait(100);
  const was = await top(); talk('r-long', said(161, jon, 'New while you read')); await wait(200);
  assert.equal(await top(), was); const fresh = page.locator('#w-room-r-long .fresh'); assert.equal(await fresh.innerText(), '1 new line');
  assert.ok(await fresh.evaluate((b) => b.getBoundingClientRect().top >= b.closest('.window').querySelector('.chatlog').getBoundingClientRect().bottom), 'the button covers the last line in view');
  await fresh.click(); await wait(100); assert.ok((await low()) < 8); assert.equal(await fresh.isVisible(), false); ok('scroll lock and the new lines');
  talk('r-long', said(162, jon, 'At the end')); await wait(150); assert.ok((await low()) < 8); ok('the end follows');

  // 5 · Older lines arrive above, and what is read stays in place.
  await log.evaluate((n) => { n.scrollTop = 0; }); const first = lineOf('room-r-long', 'Line 101 '), y = () => first.evaluate((n) => Math.round(n.getBoundingClientRect().top));
    const at = await y();
  await page.locator('#w-room-r-long [data-older]').click(); await until(async () => (await lineOf('room-r-long', 'Older line 61.').count()) === 1, 'the older lines');
  assert.ok(Math.abs((await y()) - at) < 2, `the line that was read moved by ${(await y()) - at} px`); ok('older lines');

  // 6 · A line is chosen with the arrow keys, and can be reported. A removed line loses its words.
  await log.focus(); await page.keyboard.press('ArrowUp');
  assert.equal(await page.locator('#w-room-r-long .line.selected [data-go=report]').count(), 1);
  line('/api/rooms/r-long/line', { say: 'gone', n: 162 }); await until(async () => (await lineOf('room-r-long', 'At the end').count()) === 0, 'the line is gone'); ok('report and removal');

  // On a phone, the keyboard leaves the talk its lines: the names and the buttons go, the last line stays in sight, and everything comes back with the whole screen.
  if (phone) {
    const keys = (left) => page.evaluate((h) => { const view = window.visualViewport; if (h) Object.defineProperty(view, 'height', { configurable: true, get: () => h }); else delete view.height;
      view.dispatchEvent(new Event('resize')); }, left), here = page.locator('#w-room-r-long [data-here]');
    await log.evaluate((n) => { n.scrollTop = n.scrollHeight; }); await field('room-r-long').focus(); await wait(100); await keys(330); await wait(150);
    const [high, under] = await log.evaluate((n) => { const r = n.getBoundingClientRect(); return [r.height, n.lastElementChild.getBoundingClientRect().bottom - r.bottom].map(Math.round); });
    assert.ok(high >= 120 && under <= 0, `the talk has ${high} px, and its last line ends ${under} px under its edge`); assert.equal(await here.isVisible(), false);
    await keys(0); await wait(150); assert.equal(await here.isVisible(), true); ok('the keyboard of a phone');
  }

  // 7 · Who is there changes, and the end of the room closes the field.
  line('/api/rooms/r-long/line', { say: 'here', here: [jon, petra] }); if (phone) await page.locator('#w-room-r-long [data-everybody]').tap();
  await until(async () => (await page.locator('#w-room-r-long [data-here]').innerText()).includes('Petra Lund'),
    'who is there');
  line('/api/rooms/r-long/line', { say: 'over' }); await until(() => field('room-r-long').isDisabled(), 'the closed room'); ok('participants and the end');
  await page.keyboard.press('Escape'); await until(async () => (await page.locator('#w-room-r-long').count()) === 0, 'the window closes');

  // 8 · An invitation opens by itself, and whoever is writing goes on writing.
  await field('chat').click(); await page.keyboard.type('half a '); invite({}); line('/api/line', { say: 'invited', id: 'i' });
  await until(async () => (await page.locator('#w-invited').count()) === 1, 'the invitation'); assert.match(await page.locator('#w-invited').innerText(), /Petra Lund[^]*Two of us/);
  if (!phone) { await page.keyboard.type('thought'); assert.equal(await field('chat').inputValue(), 'half a thought'); }
  assert.ok(await page.locator('#w-invited').evaluate((n) => { const b = n.getBoundingClientRect(); return n.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); }),
    'the invitation is in front');
  // Every button shows whole in the window as it opens, with one invitation and with two, and no box is empty.
  const invited = page.locator('#w-invited'), cut = () => invited.evaluate((n) => {
    const whole = (b) => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.bottom - 2); return at === b || b.contains(at); };
    const empty = [...n.querySelectorAll('.note')].filter((p) => !p.textContent.trim());
    return [...[...n.querySelectorAll('.bar button')].filter((b) => !whole(b)).map((b) => b.textContent), ...empty.map(() => 'an empty box')];
  });
  assert.deepEqual(await cut(), []);
  invite({ name: 'Three of us' }); line('/api/line', { say: 'invited', id: 'j' });
  await until(async () => /1 more invitation waits/.test(await invited.innerText()), 'the second invitation');
  assert.deepEqual(await cut(), []);
  await invited.locator('[data-go=decline]').click(); await until(async () => /Three of us/.test(await invited.innerText()), 'the next one');
  await page.locator('#w-invited [data-go=decline]').click(); await until(async () => (await page.locator('#w-invited').count()) === 0, 'the answer');
  invite({}); line('/api/line', { say: 'invited', id: 'i' }); await page.locator('#w-invited [data-go=accept]').click();
  await until(async () => (await lineOf('room-r-petra', 'Hello Anna.').count()) === 1, 'the private room'); ok('invitations');

  // The lines of a blocked person are folded at once, and shown only when asked.
  board.blocked = [petra.id]; line('/api/line', { say: 'desk' });
  await until(async () => (await lineOf('room-r-petra', 'Hello Anna.').count()) === 0, 'the folded lines');
  const fold = page.locator('#w-room-r-petra .said'); assert.match(await fold.first().innerText(), /2 lines from people you blocked are hidden/);
    assert.ok(!(await page.locator('#w-room-r-petra').innerHTML()).includes('Hello Anna.'));
  await fold.first().locator('[data-show]').click(); await until(async () => (await lineOf('room-r-petra', 'Hello Anna.').count()) === 1, 'the lines shown');
  board.blocked = []; line('/api/line', { say: 'desk' }); ok('a blocked person');
  await field('room-r-petra').fill('See you at the pier.'); await kept(field('room-r-petra'), /Leave without sending\?/); await field('room-r-petra').fill(''); ok('a line that is not sent');

  // 9 · Invite somebody to the room of the window.
  seen.length = 0; await page.locator('#w-room-r-petra [data-go=invite]').click(); await page.locator('#w-invite [data-item^="person:"]').first().waitFor();
  assert.equal(await page.locator('#w-invite select').inputValue(), 'r-petra'); assert.equal(await page.locator('#w-invite [data-item*=annawells]').count(), 0);
  await page.locator(`#w-invite [data-item="person:${mara.id}"]`).click(); await page.locator('#w-invite button.default').click();
  await until(() => seen.some(([d, i]) => d === 'POST /api/rooms/r-petra/invite' && i.person === mara.id), 'the invitation leaves');
    await until(async () => /sent/.test(await page.locator('#w-invite .status').innerText()), 'the word');
  assert.match(await page.locator(`#w-invite [data-item="person:${mara.id}"]`).innerText(), /Invited/);
  // A private chat with several people. The first answer is lost: the second press is the same act, so the board makes one room.
  const ids = [], hear = (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/rooms') ids.push(r.headers()['x-once']); }; page.on('request', hear);
  seen.length = 0; await page.locator('#w-invite select').selectOption('new'); await wait(150); await page.locator(`#w-invite [data-item="person:${mara.id}"]`).click();
    await page.locator(`#w-invite [data-item="person:${jon.id}"]`).click({ modifiers: ['ControlOrMeta'] });
  next.push([500, { error: 'TRY_AGAIN' }]); await page.locator('#w-invite button.default').click();
    await until(async () => /could not do this/.test(await page.locator('#w-invite .status').innerText().catch(() => '')), 'the answer that is lost');
  await page.locator('#w-invite button.default').click(); await until(() => seen.filter(([d]) => d === 'POST /api/rooms').length === 2, 'the private chat'); page.off('request', hear);
    assert.ok(ids.length === 2 && ids[0] && ids[0] === ids[1], `the ids ${ids}`);
  const made = seen.find(([d]) => d === 'POST /api/rooms')[1]; assert.equal(made.hidden, true); assert.deepEqual([...made.invite].sort(), [jon.id, mara.id].sort());
  await until(async () => (await page.locator('.window.active[data-win=room]').count()) === 1, 'its window'); ok('invite and private chat');
  await page.keyboard.press('Escape');

  // 10 · A new room with the keyboard.
  await until(async () => (await page.locator('.window.active').count()) === 1, 'the front');
    for (const w of ['room-r-petra']) if (await page.locator(`#w-${w}.active`).count()) await page.keyboard.press('Escape');
  await page.locator('#w-chat [data-go=new-room]').click(); await page.keyboard.press('Enter'); await until(async () => (await page.locator('#w-new-room .wrong').count()) === 1,
    'the missing name');
  await page.locator('#w-new-room [name=name]').fill('Harbour lights'); await kept(page.locator('#w-new-room [name=name]'), /Leave without saving\?/);
    await page.locator('#w-new-room [name=hidden]').check(); await page.locator('#w-new-room [name=name]').press('Enter');
  await until(async () => (await page.locator('.window.active[data-win=room] .title').innerText()).includes('Harbour lights'), 'the new room'); ok('new room');
  // It is mine: the question first, then it goes for everybody. Nothing can be sent to it any more, so the words in its field bring no second question.
  await page.locator('.window.active[data-win=room] [name=line]').fill('half a line');
  seen.length = 0; await page.locator('.window.active [data-go=delete]').click(); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Keep');
  await page.locator('[data-choice=yes]').click(); await until(() => seen.some(([d]) => d.startsWith('DELETE /api/rooms/')), 'the removal');
    await until(async () => (await page.locator('[data-win=room]').filter({ hasText: 'Harbour lights' }).count()) === 0, 'its window closes'); assert.equal(await question.count(), 0);
  ok('remove');

  // 11 · Offline closes the field and says why. The connection opens it again.
  await until(async () => (await page.locator('#w-chat.active').count()) === 1, 'the chat at the front');
  await page.context().setOffline(true); await page.evaluate(() => dispatchEvent(new Event('offline')));
  await until(() => field('chat').isDisabled(), 'the closed field', 20_000); assert.match(await page.locator('#w-chat .status').innerText(), /offline/i);
  await page.context().setOffline(false); await page.evaluate(() => dispatchEvent(new Event('online'))); await until(async () => !(await field('chat').isDisabled()), 'the open field',
    40_000); ok('offline and back');
  await focus();

  // 12 · A person without a name yet has no invitation: the board refuses the list until they join, so the page asks for it once the name is there.
  // The page of the step before asks once more when its network is back, so it goes away first.
  const { origin } = new URL(page.url()); await page.goto('about:blank'); await wait(300); board.fresh = true; board.asked = 0;
  await page.goto(`${origin}/`); await page.locator('#stage[data-ready]').waitFor(); await wait(600);
  assert.equal(board.asked, 0, 'a person without a name asks for no invitation');
  board.fresh = false; await page.reload(); await until(() => board.asked > 0, 'the invitations of a member'); ok('no invitation before the name');
  console.log(`page: ${done.length} of ${done.length} hold\n${done.map((d) => `  ${d}`).join('\n')}`);
  void rooms;
};
