// follows: proof
// 66 · Media of one's own computer: they show, and nothing leaves.
// Red when: app/files/viewer.ts sends a local file to the board before it shows it, or app/files/library.ts refuses another type without a word.
// The hidden browser gives no body for a file that the page sends whole. So the page may only read here: a request that sends something is a fault, whatever it carries.
import { HERE } from '#hub-core/page/closing';
import { INVENTED, field, png, until, wait, word, zip } from './kit.mjs';
import { film, player, wav } from './media.mjs';
export const line = 66, place = 'live', needs = ['b'], letters = {}, after = [3], minutes = 0.7;
/** What an open window sends by itself: its place, and what was read. */
const BY_ITSELF = ['/api/desk/layout', '/api/desk/marks'];
export async function run(t) {
  const [b] = await t.people('b'),
    own = { picture: [`${word('mine')}.png`, await png()], movie: [`${word('mine')}.mp4`, await film(b, 3)], sound: [`${word('mine')}.wav`, wav(3)] }, sent = [], said = [];
  b.page.raw.on('websocket', (line) => line.on('framesent', ({ payload }) => said.push(String(payload)))); await b.reload(); await b.tidy(); // the line of the page opens again, and is heard
  await b.open('desk:files', { shows: 'files' }); b.page.raw.on('request', (r) => sent.push({ method: r.method(), url: r.url(), body: r.postDataBuffer() }));
  const pick = (path) => b.page.files(`#w-files ${field(INVENTED.localMedia)}`, [path]);
  for (const [kind, [name, bytes]] of Object.entries(own)) {
    await pick(t.keep(name, bytes)); const { text } = await b.window(kind, { ms: b.long }); t.must(text.includes(name), `the ${kind} opens in the same viewer, with its name`);
    t.must(/only (on|in) this (device|computer|browser)|this device only/i.test(text), 'which says that it is open on this device only');
    const p = await until('the media', async () => { const m = await player(b, kind); return m && (m.kind === 'IMG' ? m.width > 0 : m.ready >= 1) && m; }, b.long);
    t.same(p.from, 'blob', `the ${kind} comes from the browser itself`); await t.picture(b, kind);
  }
  await wait(1500); const open = (await b.open_()).sort(); await pick(t.keep('own.zip', zip(400)));
  const no = await b.see('[role=alert], [role=status], #say', { text: 'cannot', every: true }).catch(() => b.see('[role=alert]', { win: 'files' }));
  t.must(no.text.length > 8, `another type is refused in words: « ${no.text.slice(0, 80)} »`); t.same((await b.open_()).sort(), open, 'and the open windows stay as they were');
  await t.picture(b, 'refused');
  const ours = sent.filter((r) => !/^(blob|data):/.test(r.url)), names = [...Object.values(own).map(([n]) => n), 'own.zip'];
  t.same(ours.filter((r) => r.method !== 'GET' && !BY_ITSELF.includes(new URL(r.url).pathname)).map((r) => `${r.method} ${new URL(r.url).pathname}`), [],
    'from the first file to the last, the page only reads from the board. It sends the places of its windows and its marks');
  t.same(said.filter((one) => one !== HERE).map((one) => one.slice(0, 60)), [], 'its line says that the page is here, and carries nothing of a file');
  t.same(ours.filter((r) => names.some((n) => decodeURIComponent(r.url).includes(n) || r.body?.includes(Buffer.from(n)))).map((r) => r.url), [], 'no request carries the name');
  t.same(ours.filter((r) => Object.values(own).some(([, x]) => r.body?.includes(x.subarray(0, 64)))).length, 0, `nor the file, in ${ours.length} requests`);
  return `three files opened from the computer, ${ours.length} requests read, none with a file or a name`;
}
