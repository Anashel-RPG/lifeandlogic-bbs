// follows: proof
// Walks through the calendar as a person does, with the pointer and with the keyboard, in the hidden browser. It throws at the end with the list of what fails.
//   CALENDAR=full node tools/stage.mjs dates --open calendar --look office --size 960x680 --do test/dates-page/walk.mjs
// SHOTS=<folder> keeps a picture of each step.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PEOPLE } from '../../tools/stage/world.mjs';
import { board, invited } from './answers.mjs';

// An event that the board refuses, and a network that is cut.
export const expected = [/^403: .*\/api\/dates\/[0-9a-f-]+$/, /net::ERR_INTERNET_DISCONNECTED$/];
export default async function walk({ page, line }) {
  if (process.env.CALENDAR !== 'full') throw new Error('this walk needs the full calendar: put CALENDAR=full before the command');
  const faults = [], look = await page.evaluate(() => document.querySelector('#stage').className), phone = page.viewportSize().width < 700, shots = process.env.SHOTS;
  const is = (what, got, wanted) => { if (JSON.stringify(got) !== JSON.stringify(wanted)) faults.push(`${what}: ${JSON.stringify(got)}, and ${JSON.stringify(wanted)} is right`); };
  const has = (what, text, ...words) => { for (const word of words) if (!String(text).includes(word)) faults.push(`${what}: « ${word} » is not in ${JSON.stringify(text)}`); };
  const shot = async (name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.waitForTimeout(120);
    await page.screenshot({ path: join(shots, `${look.split(' ')[0]}${phone ? '-phone' : ''}-${name}.png`) }); };
  const cal = page.locator('#w-calendar'), item = (id) => cal.locator(`[data-item="date:${id}"]`), go = (name, box = cal) => box.locator(`[data-go="${name}"]:visible`).first(),
    details = cal.locator('[data-details]');
  const form = page.locator('#w-date'), named = (name) => form.locator(`[name="${name}"]`),
    focused = () => page.evaluate(() => document.activeElement?.dataset.item ?? document.activeElement?.dataset.go ?? document.activeElement?.name ?? '');
  const act = (l) => (phone ? l.tap() : l.click()), dayOf = (id) => item(id).evaluate((n) => n.closest('[data-day]').dataset.day),
    until = async (what, fn, tries = 40) => { for (let i = 0; i < tries; i++) { if (await fn()) return; await page.waitForTimeout(100); } faults.push(`${what}: did not happen`); };
  /** The answers of these doors wait until what this gives is called. */
  const hold = async (doors) => { let go; const late = new Promise((ok) => { go = ok; }); await page.route(doors, async (r) => { await late; await r.fallback(); }); return go; };
  const labels = () => form.locator('.name').evaluateAll((all) => all.map((n) => [n.textContent, n.dataset.state ?? 'invited'])), status = () => form.locator('.status').innerText().catch(() => '');
  /** The hours that begin behind the rows that stay in view, and those whose name the last line of the week cuts in two. */
  const cut2 = () => cal.locator('.week').evaluate((w) => {
    const rows = [...w.querySelectorAll('tr')], stay = w.querySelector('td[data-day]:not([data-hour])') ? 2 : 1, top = w.getBoundingClientRect().top + w.clientTop;
    const from = top + rows.slice(0, stay).reduce((sum, tr) => sum + tr.offsetHeight, 0), to = top + w.clientHeight, on = (y, b) => b.top < y - 1 && b.bottom > y + 1;
    const name = (tr) => { const r = document.createRange(); r.selectNodeContents(tr.firstElementChild); return r.getBoundingClientRect(); };
    return rows.slice(stay).filter((tr) => on(from, tr.getBoundingClientRect()) || on(to, name(tr))).map((tr) => tr.firstElementChild.textContent);
  });
  /** The last buttons of a form that nobody can press before a scroll. */
  const unseen = (box) => box.evaluate((w) => [...w.querySelectorAll('.form>.bar:last-child button')].filter((b) => {
    const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(at === b || b.contains(at)); }).map((b) => b.textContent));
  await item('d-mail').waitFor();

  if (phone) {
    is('the week of a phone is a list', [await cal.locator('.agenda').count(), await cal.locator('.week').count()], [1, 0]);
    await shot('week');
    await act(item('d-mail')); await form.waitFor(); await shot('event'); await act(page.locator('#menubar .back')); await cal.waitFor();
    await act(go('month')); await cal.locator('.month').waitFor(); await shot('month');
    await act(cal.locator('[data-day="2026-12-17"] .date')); await cal.locator('.week.day').waitFor(); await item('d-long').waitFor(); await shot('day');
      is('the day of a phone opens at its first event', await item('d-long').evaluate((n) => { const b = n.getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight; }), true);
      is('and cuts no hour', await cut2(), []);
    await act(go('new-date')); await form.waitFor(); await shot('form'); is('the buttons of the form are in sight', await unseen(form), []);
    if (faults.length) throw new Error(`\n${faults.join('\n')}`);
    return;
  }
  // ── The week ──
  await shot('week');
  is('the days show when something is on Saturday', await cal.locator('.week th').count(), 8);
  is('a late event stands on its own day', await dayOf('d-late'), '2026-12-16');
  is('and goes on after midnight', await cal.locator('[data-day="2026-12-17"] [data-date="d-late"]').count(), 1);
  is('two events at the same time share a cell', await cal.locator('td:has([data-item="date:d-long"]) .event').count(), 2);
  is('an event of three and a half hours covers its rows', await cal.locator('td:has([data-item="date:d-long"])').getAttribute('rowspan'), '4');
  is('no hour is cut when the week opens', await cut2(), []);
  const top = await cal.locator('.week').evaluate((w) => w.scrollTop); await cal.locator('.week').hover();
  for (const by of [130, -75]) { await page.mouse.wheel(0, by); await page.waitForTimeout(500); is(`nor after a turn of ${by}`, await cut2(), []); }
  await cal.locator('.week').evaluate((w, to) => { w.scrollTop = to; }, top);
  is('two whole days', await cal.locator('[data-date="d-fair"]').evaluateAll((all) => all.map((n) => n.closest('[data-day]').dataset.day)), ['2026-12-18', '2026-12-19']);

  // ── The details ──
  await item('d-beacon').click(); has('the details', await details.innerText(), 'Beacon test', '12:00 PM', 'The clubhouse', 'Jon Bell', 'Listen for the beacon', '9:00 AM', 'Los Angeles time');
    await shot('details');
  const under = await page.evaluate(() => [document.querySelector('#w-calendar .week').getBoundingClientRect().bottom,
    document.querySelector('#w-calendar [data-details]').getBoundingClientRect().top, document.querySelector('#w-calendar .content').getBoundingClientRect().bottom]);
  is('the details are under the week, and in view', [under[1] >= under[0] - 2, under[1] < under[2] - 20], [true, true]);
  await item('d-radio').click(); is('one event at a time', [await details.count(), await cal.locator('.event[aria-pressed=true]').count()], [1, 1]);
    has('the author sees each answer', await details.innerText(), 'Mara Chen: declined', 'Lea Klein: no answer yet');
  await item('d-radio').click(); is('the third press closes them', await details.count(), 0);
  await item('d-mail').focus(); await page.keyboard.press('Enter'); has('Enter', await details.innerText(), 'Mail call'); is('the focus stays on the event', await focused(), 'date:d-mail');
  is('they are read aloud', await details.evaluate((n) => n.closest('[aria-live]').getAttribute('aria-live')), 'polite');
  line('/api/line', { say: 'dates' }); await page.waitForTimeout(400); is('a word from the board moves neither the focus nor the choice', [await focused(), await details.count()], ['date:d-mail', 1]);
  await page.keyboard.press('Enter'); is('and closes them', await details.count(), 0);

  // The lowest event in view: its details come after the double click, and it stays in view above them.
  const low = await cal.evaluate((w) => { const box = w.querySelector('.week').getBoundingClientRect();
    return [...w.querySelectorAll('[data-item]')].filter((n) => { const b = n.getBoundingClientRect(); return b.top > box.top + 90 && b.bottom < box.bottom; }).sort((a, b) =>
    b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0].dataset.item; }), lowest = cal.locator(`[data-item="${low}"]`);
  await lowest.click(); await page.waitForTimeout(700); is('the chosen event stays in view',
    await lowest.evaluate((n) => n.getBoundingClientRect().bottom <= n.closest('.week').getBoundingClientRect().bottom + 1), true); await lowest.click(); is('and it closes', await details.count(), 0);

  // ── The scales ──
  await go('month').click(); await cal.locator('.month').waitFor(); await item('d-late').waitFor();
    is('the month', [await dayOf('d-late'), await cal.locator('.month [aria-current=date]').getAttribute('data-day')], ['2026-12-16', '2026-12-16']);
    is('its last week is whole at once', await cal.locator('.content').evaluate((c) => c.scrollHeight - c.clientHeight), 0); await shot('month');
  is('a name that holds code is text', [await item('d-code').innerText(), await cal.locator('img[src="x"]').count()], ['3 PM <img src=x onerror=alert(1)>', 0]);
  await cal.locator('[data-day="2026-12-17"] .date').click(); await cal.locator('.week.day').waitFor(); await item('d-long').waitFor();
    is('a day opens from the month', await cal.locator('.week td[data-day]').first().getAttribute('data-day'), '2026-12-17'); await shot('day');
  await go('next').click(); is('the next day', await cal.locator('.week td[data-day]').first().getAttribute('data-day'), '2026-12-18');
  await go('today').click(); is('today', await cal.locator('.week td[data-day]').first().getAttribute('data-day'), '2026-12-16');
  await go('week').click(); await go('prev').click(); is('a week with nothing on Saturday has five days', await cal.locator('.week th').count(), 6); await go('next').click();
    await item('d-mail').waitFor();

  // ── A new event ──
  await go('new-date').click(); await form.waitFor(); is('the focus is on the title', await focused(), 'title');
  await go('save-date', form).click(); is('a title is asked', [await named('title').getAttribute('aria-invalid'), board.sent.length], ['true', 0]);
  await page.keyboard.type('Concert'); await named('starts').fill('23:30');
    is('the end follows the start, past midnight', [await named('ends').inputValue(), await named('lastday').inputValue(), await named('day').inputValue()], ['00:30', '2026-12-17', '2026-12-16']);
  await named('starts').fill('22:00'); await named('ends').fill('01:00'); is('an end before the start is the next morning', await named('lastday').inputValue(), '2026-12-17');
    await named('starts').fill('23:30'); await named('ends').fill('00:30');
  await named('invite').click(); await page.keyboard.type('Mara'); await form.locator('.suggest li').first().waitFor(); is('two people are proposed', await form.locator('.suggest li').count(), 2);
    await shot('form');
  is('no line is lit before an arrow key', await form.locator('.suggest [aria-selected=true]').count(), 0);
  await page.keyboard.press('Escape'); is('Escape closes the list and not the window', [await form.count(), await form.locator('.suggest:visible').count()], [1, 0]);
  await page.keyboard.press('Enter'); await until('the sentence for two people', async () => (await status()) === 'Choose the person for “Mara” in the list.');
    is('a name that two people begin with is not guessed', [await labels(), await form.locator('.suggest li:visible').count(), board.sent.length], [[['Mara', 'several']], 2, 0]);
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); is('Enter in the open list invites nobody either', [await labels(), board.sent.length], [[['Mara', 'several']], 0]);
  await page.keyboard.press('Backspace'); is('the letters come back to be corrected', [await labels(), await named('invite').inputValue()], [[], 'Mara']);
  await named('invite').fill('Jon'); await go('save-date', form).click(); await until('one person left is a choice too',
    async () => (await status()) === '“Jon” is a part of a name. Write Jon Bell in full, or choose it in the list.'); await shot('guest');
    is('and Save sends nothing', [await form.count(), await labels(), await form.locator('.suggest li:visible').count(), board.sent.length], [1, [['Jon', 'several']], 1, 0]);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); is('the lit line is the person', await labels(), [['Jon Bell', 'invited']]);
    await page.keyboard.press('Backspace'); is('and leaves again', await labels(), []);
  // The board is slow: each name leaves the field at Enter, so the next one never joins it. Save waits for both, and a double press sends one event.
  const names = await hold(/\/api\/address/), written = await hold(/\/api\/dates\/[^/]+$/);
  await page.keyboard.type('mara chen'); await page.keyboard.press('Enter'); await page.keyboard.type('jon bell'); await page.keyboard.press('Enter');
    is('two names typed quickly stay two', [await labels(), await named('invite').inputValue()], [[['mara chen', 'pending'], ['jon bell', 'pending']], '']); await shot('waiting');
  await go('save-date', form).dblclick(); await page.waitForTimeout(200); is('Save waits for the names', [await form.count(), board.sent.length], [1, 0]);
  names(); await until('each name is its person', async () => JSON.stringify(await labels()) === JSON.stringify([['Mara Chen', 'invited'], ['Jon Bell', 'invited']]));
  await until('Save says that it writes', async () => (await status()) === 'Saving…'); written(); await form.waitFor({ state: 'detached' });
    is('one event for a double press', board.sent.length, 1);
    await until('the new event shows', async () => (await cal.locator('[data-item^="date:"]', { hasText: 'Concert' }).count()) === 1);
  const made = board.sent.at(-1); is('what the board receives', [made.method, made.input.starts, made.input.ends, made.input.zone, made.input.day, made.input.invite, made.input.id === made.id],
    ['PUT', Date.UTC(2026, 11, 17, 4, 30), Date.UTC(2026, 11, 17, 5, 30), 'America/Toronto', null, [PEOPLE.mara.id, PEOPLE.jon.id], true]);

  is('the days and the whole days stay in view', await cal.locator('.week').evaluate((w) => { w.scrollTop = 500; const top = w.getBoundingClientRect().top;
    return [...w.querySelectorAll('th')].every((n) => Math.abs(n.getBoundingClientRect().top - top) < 2) && w.querySelector('[data-date=d-fair]').getBoundingClientRect().top < top + 40; }), true);
  // The hours pass under both rows. The place where the two meet keeps the same picture, whatever passes.
  const head = await cal.locator('.week th').first().boundingBox(), meet = { x: Math.round(head.x) + 4, y: Math.round(head.y + head.height) - 3, width: 50, height: 8 }, seen = new Set();
  await cal.locator('.week').evaluate((w) => { w.style.scrollSnapType = 'none'; });
  for (let top = 200; top < 256; top += 4) { await cal.locator('.week').evaluate((w, to) => { w.scrollTop = to; }, top); seen.add((await page.screenshot({ clip: meet })).toString('base64')); }
  is('no hour shows between the days and the whole days', seen.size, 1); await cal.locator('.week').evaluate((w) => { w.style.scrollSnapType = ''; w.scrollTop = 500; });

  // ── Change it, leave it, cancel it ──
  await item(made.id).dblclick(); const mine = form; await mine.waitFor(); await page.waitForTimeout(150); is('the buttons of a long form are in sight', await unseen(mine), []);
    is('and the answers of the guests', await mine.locator('[data-answers]').innerText(), 'Mara Chen: no answer yet · Jon Bell: no answer yet');
  await mine.locator('[name=title]').fill('Refused'); await go('save-date', mine).click();
    await until('a refusal is told in the window', async () => (await mine.locator('.status').innerText().catch(() => '')).includes('This calendar is full'));
  const no = /\/api\/dates\/[^/]+$/, refuse = (r) => r.fulfill({ status: 403, json: { error: 'CLOSED', why: 'who' } }), said = mine.locator('.names ~ .wrong');
    await page.route(no, refuse); await go('save-date', mine).click(); await said.waitFor(); await page.unroute(no, refuse);
    is('a guest whom the board refuses', await said.innerText(), 'One of these people cannot be invited. Check the names.');
    await mine.locator('.name button').last().click(); is('the sentence leaves with the name', [await said.count(), await mine.locator('.name').count()], [0, 1]);
  await go('close', mine).click(); await page.locator('dialog').waitFor(); await shot('question'); await page.keyboard.press('Escape');
    is('Escape keeps the window and its text', await mine.locator('[name=title]').inputValue(), 'Refused');
  await mine.locator('[name=whole]').check(); is('a whole day has no hours', await mine.locator('[name=starts]:visible').count(), 0); await mine.locator('[name=title]').fill('Concert day');
    await go('save-date', mine).click(); await mine.waitFor({ state: 'detached' });
  is('the same event, as a whole day', [board.sent.at(-1).id, board.sent.at(-1).input.day], [made.id, '2026-12-16']);
  await until('it moved to the row of whole days', async () => (await item(made.id).evaluate((n) => n.closest('tr').firstElementChild.textContent).catch(() => '')) === 'All day');
  await item(made.id).dblclick(); await mine.waitFor(); const before = board.sent.length, cancelled = await hold(/\/api\/dates\/[^/]+$/);
    await go('delete', mine).click(); await page.locator('dialog [data-choice=cancel]').click(); await page.locator('dialog').waitFor({ state: 'detached' });
    await go('delete', mine).click(); await page.waitForTimeout(200); is('the question is asked once', await page.locator('dialog[open]').count(), 0);
    cancelled(); await mine.waitFor({ state: 'detached' });
    await until('a cancelled event leaves the week', async () => (await item(made.id).count()) === 0); is('one deletion', board.sent.slice(before).map((s) => s.method), ['DELETE']);

  // ── An invitation ──
  is('an invitation is in no calendar before the yes', await item(invited).count(), 0);
  await page.evaluate((id) => { location.hash = ''; const a = document.createElement('a'); a.href = `/#open=date&id=${id}`; a.id = 'way'; a.textContent = 'x';
    document.querySelector('#w-calendar .content').append(a); }, invited); await page.locator('#way').click(); await page.evaluate(() => document.querySelector('#way').remove());
  const guest = page.locator('.window[data-win=date]'); await go('accept', guest).waitFor();
    has('the invitation', await guest.locator('.content').innerText(), 'Lamp night', '6:00 PM', 'Seoul time', 'Jon Bell'); await shot('invitation');
  await go('accept', guest).click(); await until('the yes', async () => (await go('accept', guest).getAttribute('aria-pressed')) === 'true'); await go('close', guest).click();
    await until('it enters the calendar', async () => (await item(invited).count()) === 1);
  await item(invited).click(); await go('decline').click(); await until('a no takes it away', async () => (await item(invited).count()) === 0);
    is('the answers', board.sent.slice(-2).map((s) => s.input.answer), ['yes', 'no']);

  // ── No connection ──
  const cut = async (off) => { await page.context().setOffline(off); await page.evaluate((word) => { dispatchEvent(new Event(word)); }, off ? 'offline' : 'online'); };
  for (const [id, there] of [['d-beacon', 'Listen for the beacon'], ['d-radio', 'Radio net']]) {
    await cut(true); await item(id).dblclick(); await go('retry', guest).waitFor(); has('why it does not open', await guest.locator('.fault').innerText(), 'You are offline'); await shot('offline');
    is('it is not called a new event', await page.getByRole('region', { name: 'Event', exact: true }).count(), 1);
    await go('retry', guest).click(); await page.waitForTimeout(300); is('« Try Again » says the same while nothing answers', await guest.locator('.fault').count(), 1);
    await cut(false); await until(`${id} comes by itself`, async () => !(await guest.locator('.fault').count()) && (await guest.locator('.content').innerText()).includes(there), 400);
    await shot(`back-${id}`); if (id === 'd-beacon') await go('close', guest).click();
  }
  await named('title').fill('Radio net, later'); await page.keyboard.press('Escape'); await page.locator('dialog').waitFor(); await page.locator('dialog [data-choice=stay]').click();
    is('a form that came late asks too', await named('title').inputValue(), 'Radio net, later');
  await page.keyboard.press('Escape'); await page.locator('dialog [data-choice=leave]').click(); await form.waitFor({ state: 'detached' });
  if (faults.length) throw new Error(`\n${faults.join('\n')}`);
  console.log(`every step of the calendar did what it says, ${look}`);
}
