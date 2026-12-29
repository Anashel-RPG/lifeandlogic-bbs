// follows: proof, owner
//   node test/shell/page/device.mjs
// One member on two devices of the practice board. A letter is being typed on the computer when the phone presses « End All Others ». Nothing of the member is left in the page of the computer:
// in what it shows, in what the browser keeps, and in its memory.
import { strict as assert } from 'node:assert';
import { openBrowser } from '../../../tools/practice/browser.mjs';
import { startPlace } from '../../../tools/practice/index.mjs';
import { INVITED, PEOPLE, signIn } from '../../../tools/practice/samples.mjs';

const mara = PEOPLE.find((p) => p.name === 'Mara Chen'), WORDS = 'The north aerial hums at dusk', place = await startPlace({ secrets: { INVITED } }), browsers = [];
const nap = (ms) => new Promise((go) => { setTimeout(go, ms); });
/** A device where Mara signed in by a letter of her own. */
async function device(size) {
  const one = await signIn(place, { ...mara, clock: place.clock }), browser = await openBrowser({ place, as: one.net, ...size });
  browsers.push(browser);
  await browser.context.addCookies(one.cookie.split('; ').map((c) => { const at = c.indexOf('='); return { name: c.slice(0, at), value: c.slice(at + 1), url: place.url, secure: true, httpOnly: true,
    sameSite: 'Lax' }; }));
  const page = await browser.page('/');
  await page.see('#w-desktop', { seconds: 30 });
  return { page, me: one.me };
}
/** What stands in the page, in its fields, its title, its address and its history, and in what this browser keeps. */
const shown = (page) => page.eval(async () => {
  const kept = [];
  for (const { name } of await indexedDB.databases()) kept.push(name);
  return JSON.stringify([document.documentElement.outerHTML, [...document.querySelectorAll('input,textarea')].map((n) => n.value), document.title, location.href, history.state, { ...localStorage },
    { ...sessionStorage }, kept]);
});
/** The whole memory of the page, after the browser has thrown away what nothing uses. It is read here, so that the search leaves no word of its own in it. */
async function memory(page) {
  const parts = [];
  page.on('HeapProfiler.addHeapSnapshotChunk', ({ chunk }) => { parts.push(chunk); });
  await page.send('HeapProfiler.enable');
  for (let i = 0; i < 3; i++) { await page.send('HeapProfiler.collectGarbage'); await nap(300); }
  await page.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  await page.send('HeapProfiler.disable');
  return parts.join('');
}

try {
  const computer = await device({ width: 1280, height: 800 });
  await place.clock.move(65_000);
  const phone = await device({ width: 375, height: 812, device: 'phone' }), theirs = [mara.name, computer.me.id, WORDS];
  const { page } = computer, find = (text) => theirs.filter((one) => text.includes(one));
  await page.goto('/#open=compose'); await page.see('#stage textarea', { seconds: 20 }); await page.click('#stage textarea'); await page.type('#stage textarea', WORDS);
  await page.raw.locator('#stage textarea').first().waitFor(); await nap(4_000);
  assert.deepEqual(find(await memory(page)), theirs, 'the search finds what is there'); console.log('ok   the letter is half typed, and the page knows its author');

  await phone.page.goto('/#open=session'); await phone.page.see('#w-session [data-go="end-others"]:enabled', { seconds: 20 });
  assert.equal(await phone.page.raw.locator('#w-session [data-item^="session:"]').count(), 2); if (process.env.SHOTS) await phone.page.shot(`${process.env.SHOTS}/session-phone.png`);
  await phone.page.tap('#w-session [data-go="end-others"]');
  await page.see('#w-splash', { seconds: 20 }); await page.see('#notice'); await nap(1_500);
  assert.equal(await page.text('#notice p'), 'You are signed out on this device. What you had typed is in your drafts.');
  assert.deepEqual(await page.eval(() => [...document.querySelectorAll('#stage .window')].map((w) => w.id)), ['w-splash']);
  if (process.env.SHOTS) await page.shot(`${process.env.SHOTS}/ended-computer.png`);
  assert.deepEqual(find(await shown(page)), []); console.log('ok   nothing of the member on the screen, nor in what the browser keeps');
  assert.deepEqual(find(await memory(page)), []); console.log('ok   nothing of the member in the memory of the page');

  const drafts = await phone.page.eval(async () => JSON.stringify((await (await fetch('/api/drafts')).json()).rows));
  assert.ok(drafts.includes(WORDS)); console.log('ok   the letter is in the drafts of the member, word for word');
  console.log('\nall true');
} catch (e) { console.error(e); process.exitCode = 1; } finally { for (const one of browsers) await one.close({ check: false }); await place.stop(); }
