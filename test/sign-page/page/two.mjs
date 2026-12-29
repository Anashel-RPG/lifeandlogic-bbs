// follows: proof, access
//   node test/sign-page/page/two.mjs
// Two accounts on the practice board, with its real links: Alex is signed in and opens the link of Mara. Alex stays, then chooses the other account.
import { strict as assert } from 'node:assert';
import { openBrowser } from '../../../tools/practice/browser.mjs';
import { startPlace } from '../../../tools/practice/index.mjs';
import { INVITED, linkIn, PEOPLE, signIn } from '../../../tools/practice/samples.mjs';

const [alex, mara] = ['Alex Grant', 'Mara Chen'].map((name) => PEOPLE.find((p) => p.name === name)), place = await startPlace({ secrets: { INVITED } });
let browser = null;
const letter = async (person, ask) => {
  const before = (await place.letters(person.email)).length;
  await ask();
  for (let i = 0; i < 200; i++) { const all = await place.letters(person.email); if (all[before]) return linkIn(all[before]); await new Promise((go) => { setTimeout(go, 150); }); }
  throw new Error(`no letter to ${person.email}`);
};
try {
  // Mara came in a moment ago. Her link still opens for some minutes, and the board makes nobody ask twice in a row.
  await signIn(place, mara);
  const other = linkIn((await place.letters(mara.email))[0]);
  browser = await openBrowser({ place, as: { ip: alex.ip }, width: 960, height: 680 });
  const page = await browser.page('/'), go = (win, name) => `#w-${win} .content [data-go="${name}"]`, sent = [];
  page.raw.on('request', (r) => { if (r.method() === 'POST' && /^\/(sign-in|api\/sign-out)$/.test(new URL(r.url()).pathname)) sent.push(new URL(r.url()).pathname); });
  const who = () => page.eval(async () => (await (await fetch('/api/hello')).json()).me?.name ?? null), path = () => page.eval(() => location.pathname + location.hash);
  const open = async (link) => { await page.goto('about:blank'); await page.goto(`${place.url}/sign-in#${link}`); }, inside = () => page.see('#w-desktop', { seconds: 30 });

  const connect = go('splash', 'login'); await page.see(connect); await page.click('#w-splash [data-look=office]'); await page.see('#stage.office'); await page.click(connect); await page.type('#w-login [name=email]', alex.email);
  const own = await letter(alex, () => page.click(go('login', 'send-link')));
  await open(own); await page.see('#w-join', { seconds: 30 }); await page.type('#w-join [name=name]', alex.name);
  for (const box of ['sixteen', 'rules']) await page.click(`#w-join [name=${box}]`);
  await page.click(go('join', 'enter')); await inside(); await page.see('#w-join', { gone: true, seconds: 30 }); assert.equal(await who(), 'Alex Grant'); console.log('ok   Alex is in');
  // The account itself has the theme that Alex chose as a guest, so another computer shows it too.
  assert.equal(await page.eval(async () => (await (await fetch('/api/hello')).json()).me.look), 'office'); await page.see('#stage.office'); console.log('ok   the theme of the guest is in the account');

  sent.length = 0;
  await open(other); await page.see(go('login', 'stay'), { seconds: 30 });
  assert.match(await page.text('#w-login'), /You are signed in as Alex Grant\. This link opens another account\./);
  if (process.env.SHOTS) await page.shot(`${process.env.SHOTS}/two-question.png`);
  // The first key of the page: nothing was touched before it. The Desktop that fills behind the window never takes the focus.
  await new Promise((go) => { setTimeout(go, 2_000); }); assert.equal(await page.eval(() => document.activeElement.closest('[data-win]')?.dataset.win), 'login');
  await page.key('Enter'); await page.see('#w-login', { gone: true });
  assert.equal(await path(), '/'); assert.equal(await who(), 'Alex Grant'); assert.deepEqual(sent, []); console.log('ok   Alex stays, and nothing was sent');
  await page.goto('/'); await inside(); assert.equal(await who(), 'Alex Grant'); assert.equal(await page.raw.locator('#w-login').count(), 0); console.log('ok   the link is forgotten');

  await open(own); await page.see('#w-login', { gone: true, seconds: 30 }); await inside(); assert.equal(await who(), 'Alex Grant'); assert.deepEqual(sent, ['/sign-in']);
  console.log('ok   the link of Alex opens with no question');

  await open(other); await page.see(go('login', 'open-other'), { seconds: 30 }); await page.click(go('login', 'open-other'));
  await page.see('#w-login', { gone: true, seconds: 30 }); await inside(); assert.equal(await who(), 'Mara Chen'); assert.equal(await path(), '/');
  assert.deepEqual(sent, ['/sign-in', '/sign-in']); console.log('ok   the other account opens after a yes');
  await browser.close(); browser = null;
  console.log('\nall true');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await browser?.close({ check: false }); await place.stop(); }
