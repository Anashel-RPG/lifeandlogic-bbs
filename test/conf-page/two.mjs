// follows: proof, need
//   node test/conf-page/two.mjs      SHOTS=<folder> keeps the pictures
// Three members and one long discussion, with the real page and the real board: each answer is written to the one before it. The newest three show first, and a reply is written beside the list.
import { strict as assert } from 'node:assert';
import { openBrowser } from '../../tools/practice/browser.mjs';
import { startPlace } from '../../tools/practice/index.mjs';
import { INVITED, PEOPLE, send, signIn } from '../../tools/practice/samples.mjs';

const place = await startPlace({ secrets: { INVITED } }), browsers = [], TITLE = 'What did you play this year?', MANY = 24, { clock } = place;
const until = async (what, said, ms = 20_000) => { for (const end = Date.now() + ms; ;) { const got = await what(); if (got) return got; if (Date.now() > end) throw new Error(`waited in vain: ${said}`); await new Promise((go) => { setTimeout(go, 100); }); } };
/** A browser of a member who is in, at one conference. */
async function window(person, id, view = { width: 1280, height: 860 }) {
  const browser = await openBrowser({ place, as: { ip: person.ip }, ...view }), WIN = `#w-conf-${id}`; browsers.push(browser);
  await browser.context.addCookies(person.cookie.split('; ').map((one) => { const at = one.indexOf('='); return { name: one.slice(0, at), value: one.slice(at + 1), url: place.url, secure: true, httpOnly: true, sameSite: 'Lax' }; }));
  const page = await browser.page(`/#open=conf&id=${id}`); await page.see(WIN, { seconds: 25 }); const at = page.raw.locator(WIN);
  return {
    page, at, side: at.locator('.reading'), row: (n) => at.locator(`[data-item="post:${id}:${n}"]`), numbers: () => at.locator('[data-item^="post:"]').evaluateAll((all) => all.map((e) => Number(e.dataset.item.split(':')[2]))),
    shot: async (name) => { if (process.env.SHOTS) await page.shot(`${process.env.SHOTS}/talk-${name}.png`); },
  };
}
const tried = (what) => console.log(`ok   ${what}`);
try {
  const [alex, mara, jon] = await Promise.all(['Alex Grant', 'Mara Chen', 'Jon Bell'].map(async (name) => { const p = PEOPLE.find((one) => one.name === name); return Object.assign(await signIn(place, { ...p, clock }), { ip: p.ip }); }));
  const room = await until(async () => (await alex.ask('GET /api/desk/board')).conferences.find((c) => c.kind === 'talk'), 'a conference to talk in', 60_000), { id } = room, to = [{ kind: 'conference', id, name: room.name }];
  const rows = async () => (await alex.ask('GET /api/conferences/:id/posts', { id })).rows, post = async (by, subject, body, parent = null) => { const had = Math.max(0, ...(await rows()).map((r) => r.n));
    await send(by, to, subject, body, { clock, parent: parent && { kind: 'post', conference: id, n: parent } }); return (await until(async () => (await rows()).find((r) => r.n > had), subject)).n; };
  const first = await post(alex, TITLE, 'Mine is a game about a lighthouse.'), all = []; for (let i = 0; i < MANY; i++) all.push(await post([mara, jon, alex][i % 3], `Re: ${TITLE}`, `Answer ${i + 1}. The lamp still turns.`, all.at(-1) ?? first));
  const alone = await post(jon, 'One more player for tonight', 'We begin at eight.'), down = [...all].reverse();

  const m = await window(mara, id), a = await window(alex, id); await m.row(first).waitFor({ timeout: 20_000 }); await m.shot('list');
  assert.deepEqual((await m.numbers()).slice(0, 5), [alone, first, ...down.slice(0, 3)]); const older = m.at.locator(`[data-item="more:${first}"] .older-line`); assert.match(await older.innerText(), new RegExp(`view entire history \\(${MANY}\\)`, 'i'));
  tried(`a discussion with ${MANY} answers, each one to the one before, shows its three newest`);
  await older.click(); await until(async () => (await m.numbers()).includes(all[2]), 'twenty more'); await older.click(); await until(async () => (await m.numbers()).includes(all[0]), 'the first answer'); assert.deepEqual((await m.numbers()).slice(0, MANY + 2), [alone, first, ...down]);
  assert.equal(await older.count(), 0); tried('the history opens down to the first answer, in the order in which they came');

  const body = m.side.locator('.letter'); await m.row(all[9]).click(); await body.getByText('Answer 10.').waitFor({ timeout: 10_000 }); assert.deepEqual(await m.side.locator('.remark').evaluateAll((list) => list.map((e) => Number(e.dataset.n))), [all[8], all[7], all[6]]);
  await m.shot('beside'); tried('one press shows the message beside the list, with the messages that it answers');
  await m.side.locator('.envelope .reply-here').click(); await m.side.locator('textarea').fill('Is there a map of the coast?'); await m.shot('reply'); await m.side.locator('[data-go=send-answer]').click(); await m.side.locator('.answer-here').waitFor({ state: 'detached', timeout: 15_000 });
  const mine = await until(async () => (await rows()).find((r) => r.from.id === mara.me.id && r.n > alone), 'the reply on the board'); assert.deepEqual([mine.parent, mine.thread, mine.subject], [all[9], first, `Re(2): ${TITLE}`]);
  await until(async () => (await m.numbers())[1] === mine.n, 'the reply at the top of its discussion'); assert.equal((await rows()).filter((r) => r.n > alone).length, 1); tried('a reply written there answers that message, and stands at the top of its discussion');
  await until(async () => (await a.numbers()).slice(0, 2).join() === [first, mine.n].join(), 'the reply in the window of Alex'); assert.match(await a.at.locator(`[data-item="more:${first}"]`).innerText(), new RegExp(`\\(${MANY + 1}\\)`)); tried('Alex sees it come with no reload');

  await a.row(mine.n).click(); await a.side.getByText('Is there a map of the coast?').waitFor({ timeout: 10_000 }); await until(async () => !/unread/.test(await a.row(mine.n).getAttribute('data-state') ?? ''), 'read');
  await until(async () => (await alex.ask('GET /api/desk')).marks.some((one) => one.conference === id && (one.upto >= mine.n || one.read.includes(mine.n))), 'the board knows that it is read'); tried('what shows beside the list is read, on the board too');
  await a.at.locator('[data-go=oldest]').click(); await until(async () => (await a.numbers()).at(0) !== first, 'the oldest first'); await a.at.locator('[name=thread]').uncheck(); await until(async () => (await a.numbers())[0] === mine.n, 'one list by date'); await a.shot('by-date'); tried('the oldest first, and one list by date');
  // The operator announces something. The band of the others opens, and what they read stays read.
  const operator = await signIn(place, PEOPLE.find((one) => one.name === 'Night Desk')); await operator.ask('POST /api/conferences/:id/announcements', { id }, { subject: 'The lamp is out tonight', body: 'Bring your own light.' }); const told = m.at.locator('.notice-line');
  await told.waitFor({ timeout: 15_000 }); assert.equal(await m.at.locator('.notice-strip').getAttribute('aria-expanded'), 'true'); assert.equal(await told.getAttribute('data-state'), 'unread'); await told.click(); await m.side.getByText('Bring your own light.').waitFor();
  await until(async () => (await mara.ask('GET /api/conferences/:id/announcements', { id })).rows.every((one) => !one.unread), 'the board knows that Mara read it'); assert.equal((await jon.ask('GET /api/conferences/:id/announcements', { id })).rows[0].unread, true);
  await a.at.locator('.notice-line[data-state=unread]').waitFor({ timeout: 15_000 }); assert.equal(await m.at.locator('.notice-strip small').isVisible(), false); await m.shot('announced'); tried('an announcement opens the band of the others, and what they read stays read');
  // Without the network, the window opens again with what was read. A message read beside the list opens in its own window too.
  const { raw } = m.page; await m.row(first).click(); await m.side.getByText('Mine is a game about a lighthouse.').waitFor({ timeout: 10_000 }); await raw.context().setOffline(true); await m.at.locator('[data-go=close]').first().click(); await m.at.waitFor({ state: 'detached' });
  await raw.locator('#w-desktop [data-item="desk:board"]').dblclick(); await raw.locator(`#w-board [data-item="conf:${id}"]`).first().dblclick(); await m.row(first).waitFor({ timeout: 15_000 }); await m.row(first).click(); await m.side.getByText('Mine is a game about a lighthouse.').waitFor({ timeout: 10_000 });
  await m.row(first).dblclick(); await raw.locator('#w-post').getByText('Mine is a game about a lighthouse.').waitFor({ timeout: 10_000 }); await m.shot('no-network'); await raw.context().setOffline(false); tried('without the network, the window and what was read are still there');
  // On a tablet each control of the strip and of the message has the size of a finger. A ::before that is laid over a word makes it larger.
  const j = await window(jon, id, { device: 'tablet', width: 1180, height: 820 }); await j.row(mine.n).waitFor({ timeout: 20_000 }); await j.row(mine.n).tap(); await j.side.getByText('Is there a map of the coast?').waitFor({ timeout: 10_000 }); await j.shot('tablet');
  const small = await j.at.locator('.order :is(button, label), .older-line, .bulletins button, .reading :is(.goto, .reply-here)').evaluateAll((all) => all.filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(), over = getComputedStyle(e, '::before'), more = over.position === 'absolute' ? -2 * parseFloat(over.top) || 0 : 0; return [e.textContent.trim() || e.ariaLabel, Math.round(r.height + more)]; }).filter(([, tall]) => tall < 44));
  assert.deepEqual(small, []); tried('on a tablet a finger reaches each control');
  await a.page.raw.setViewportSize({ width: 375, height: 812 }); await a.page.raw.goto(new URL(`/#open=conf&id=${id}`, place.url).href); await a.page.raw.reload(); await a.row(first).waitFor({ timeout: 25_000 }); await a.shot('phone'); await a.row(mine.n).dblclick(); await a.page.raw.locator('#w-post').getByText('Is there a map of the coast?').waitFor({ timeout: 10_000 }); tried('on a phone the message opens in the whole screen');
  console.log('\nall true');
} catch (e) { console.error(e); for (const [i, one] of browsers.entries()) if (process.env.SHOTS) await one.context.pages()[0]?.screenshot({ path: `${process.env.SHOTS}/talk-lost-${i}.png` }).catch(() => {}); process.exitCode = 1; } finally { for (const one of browsers) await one.close({ check: false }); await place.stop(); }
