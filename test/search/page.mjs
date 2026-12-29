// follows: proof
// The search in the page, over invented answers:
//   node tools/stage.mjs search --open search --look office --size 960x680 --do test/search/page.mjs --out <file.png>
// SEARCH_SHOWS=find, results or read chooses the last window of the picture. Any fault stops the run.
import assert from 'node:assert/strict';
import { NOW, PEOPLE } from '../../tools/stage/world.mjs';

const { mara, jon, anna } = PEOPLE, HOUR = 3_600_000;
const hit = (target, who, subject, place, hours, piece) => ({ target, who: who.name, from: who.id, subject, place, at: NOW - hours * HOUR, piece });
const HITS = [
  hit({ kind: 'letter', id: 'l-beacon' }, mara, 'The Beacon tonight', 'MailBox › Boats', 1, 'Can you look at the beacon before the tide turns?'),
  hit({ kind: 'post', conference: 'c-buoys', n: 2 }, jon, 'Red buoy adrift', 'Conferences › Harbour Watch › Buoys and lights', 5, '… and the béacon on the east pier went dark at nine …'),
  hit({ kind: 'file', file: 'f-chart', in: { conference: 'c-buoys', n: 2 } }, jon, 'beacon-chart.pdf', 'Conferences › Harbour Watch › Buoys and lights', 5, 'Where each beacon stands'),
  hit({ kind: 'post', conference: 'c-news', n: 3 }, anna, 'Beacons of the coast', 'Conferences › News', 30, 'A list of every beacon, from north to south.'),
];
const shows = process.env.SEARCH_SHOWS ?? 'results';

export default async function run({ page }) {
  const asked = [];
  await page.route('**/api/search?*', (route) => {
    const q = new URL(route.request().url()).searchParams;
    asked.push(Object.fromEntries(q));
    return route.fulfill({ json: q.get('q') === 'nothing' ? { q: 'nothing', hits: [], more: false } : { q: q.get('q'), hits: HITS, more: false } });
  });
  const post = (n, from, subject, body) => ({ n, from, subject, body, at: NOW - 5 * HOUR, size: 90, files: 0, state: 'live', thread: n, parent: null, depth: 0, attached: [] });
  const buoy = post(2, jon, 'Red buoy adrift', 'It came loose, and the béacon on the east pier went dark at nine.\n\nWho has the Beacon list?'), coast = post(3, anna, 'Beacons of the coast',
    'A list of every beacon.\n\nThe beacon of the north first.');
  await page.route(/\/api\/conferences\/c-(buoys|news)\/posts/, (route) => {
    const at = new URL(route.request().url()).pathname, one = at.includes('c-buoys') ? buoy : coast;
    return route.fulfill({ json: at.endsWith('/posts') ? { v: 1, last: one.n, rows: [one], more: false } : one });
  });
  const win = (kind) => page.locator(`[data-win="${kind}"]`), front = () => page.evaluate(() => document.querySelector('.window.active')?.dataset.win);
  const until = async (what, yes) => { for (let i = 0; i < 80; i++) { if (await yes()) return; await page.waitForTimeout(50); }
    assert.fail(`${what}. The windows: ${await page.evaluate(() => [...document.querySelectorAll('.window')].map((w) => w.id).join(', '))}`); };
  const visitor = await page.evaluate(() => fetch('/api/hello').then((r) => r.json()).then((h) => !h.me));

  // The window that an address opens waits for the first press. The one that a person opens has the focus on the word at once.
  await win('search').waitFor();
  await page.keyboard.press('Escape');
  await win('search').waitFor({ state: 'detached' });
  await page.locator('[data-go=search]:visible').first().click();
  await until('the focus is on the word', () => page.evaluate(() => document.activeElement?.getAttribute('name') === 'q'));
  await win('search').locator('[data-go=find]').click();
  assert.equal(await win('search').locator('.wrong').innerText(), 'Write a word to search for.');
  assert.equal(asked.length, 0, 'an empty question does not leave');
  assert.equal(await win('search').locator('[name=where]').count(), visitor ? 0 : 1);
  await win('search').locator('[name=q]').fill('beacon');
  if (shows === 'find') return;

  await page.keyboard.press('Enter');
  await until('Enter searches', async () => (await win('results').locator('[data-item]').count()) === HITS.length);
  assert.deepEqual(asked, [{ q: 'beacon', where: 'all' }]);
  const rows = win('results').locator('[data-item]');
  assert.deepEqual(await win('results').locator('.row mark').allInnerTexts(), ['Beacon', 'beacon', 'Beacons']);
  assert.match(await rows.nth(1).getAttribute('aria-label'), /Bulletin Boards › Harbour Watch › Buoys and lights/);
  // The word found has an element of its own in the subject, and the subject still starts where the name does.
  const inset = (n) => rows.first().locator(`:scope > span:nth-child(${n})`).evaluate((cell) => { const text = document.createRange();
    text.selectNodeContents(document.createTreeWalker(cell, NodeFilter.SHOW_TEXT).nextNode()); return Math.round(text.getBoundingClientRect().left - cell.getBoundingClientRect().left); });
  assert.equal(await inset(4), await inset(2), 'the subject starts where the name does');
  const foot = win('results').locator('.filefoot'), says = async (text) => until(`the foot says ${text}`, async () => (await foot.innerText()).includes(text));
  await says('1 of 4 · MailBox › Boats');
  assert.equal(await foot.locator('[data-go=previous-result]').isDisabled(), true);
  await foot.locator('[data-go=next-result]').click();
  await says('2 of 4 · Bulletin Boards › Harbour Watch › Buoys and lights');
  assert.deepEqual(await foot.locator('mark').allInnerTexts(), ['béacon']);
  await rows.nth(1).focus();
  await page.keyboard.press('End');
  await says('4 of 4');
  assert.equal(await foot.locator('[data-go=next-result]').isDisabled(), true);
  await page.keyboard.press('Home');
  await says('1 of 4');
  if (shows === 'results' || visitor) return;

  // From here the window of a post shows the two posts given above.
  await page.keyboard.press('ArrowDown');
  // No window has shown this message yet, and « Next in Thread » still answers.
  await page.locator('[data-menu="Message"]').click();
  await page.locator('#menu [data-go=next-thread]').click();
  await until('the end of the discussion is said', async () => /last message/.test(await win('results').locator('.status').innerText()));
  await rows.nth(1).focus();
  await page.keyboard.press('Enter');
  const reads = (title) => until(`« ${title} » is in front`, async () => (await front()) === 'post' && (await page.locator('.window.active .title').innerText()).includes(title));
  await reads('Red buoy adrift');
  const lit = () => page.evaluate(() => [...(CSS.highlights.get('found') ?? [])].map(String));
  await until('the word is marked in the message', async () => (await lit()).join() === 'béacon,Beacon');
  await page.locator('.window.active [data-go=next]').first().click();
  await reads('Beacons of the coast');
  assert.equal(await win('post').count(), 1, 'the first message gave its place, and the file of the same message was passed');
  await until('the results follow', async () => (await foot.innerText()).includes('4 of 4'));
  await until('the word is marked there too', async () => (await lit()).length === 2);
}
