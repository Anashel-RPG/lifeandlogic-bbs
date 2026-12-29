// follows: proof
// 16 · A large file goes on from where it stopped, and Send waits for it.
// Red when: an upload that was cut sends every part again (`.filter((n) => !has.has(n))` in workers/bbs/app/files/parts.ts).
import { INVENTED, download, mailOf, print, until, word, zip } from './kit.mjs';
import { compose, kept } from './play.mjs';
export const line = 16, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.6;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), bytes = zip(24 * 1024 * 1024), name = `${word('large')}.zip`, subject = word('Heavy '), body = word('With a file ');
  const parts = []; let id = '';
  a.page.raw.on('request', (r) => { const [, file, n] = /\/api\/files\/([^/]+)\/parts\/(\d+)$/.exec(new URL(r.url()).pathname) ?? []; if (n) { id = file; parts.push(Number(n)); } });
  await compose(a, { to: [b.name], subject, body }); await kept(a, body);
  a.browser.network.cut({ after: 13 * 1024 * 1024 }); await a.file([t.keep(name, bytes)], { win: 'compose' });
  await a.see(INVENTED.progress, { win: 'compose' });
  // 13 MiB leave first, and a slow line needs minutes for them. The time to say so begins at the cut.
  await until('the cut, once 13 MiB have left', () => a.browser.network.mode === 'cut', 300_000); await a.see(INVENTED.offline, { ms: a.long });
  t.must(true, 'the network was cut halfway, and the board says so');
  t.must(id, 'the file left in parts'); const half = await a.ask('GET /api/files/:id', { id });
  t.must(half.state === 'open' && half.have.length > 0 && half.have.length < 5, `${half.have.length} parts of 5 arrived before the cut`);
  await a.press('send', { win: 'compose' }); t.same(await mailOf(b, subject), undefined, 'Send waits: B has nothing yet');
  parts.length = 0; await a.net(true);
  const mail = await until('the letter of B', () => mailOf(b, subject), 300_000); t.must(true, 'the message left by itself after the file');
  t.same(parts.filter((n) => half.have.includes(n)), [], 'no part that had arrived was sent again');
  const [file] = (await b.ask('GET /api/mail/:id', { id: mail.id })).attached, got = await download(b, file.path);
  t.same([got.status, got.bytes.length, print(got.bytes)], [200, bytes.length, print(bytes)], 'the file that B downloads is the same, byte for byte');
  return `${bytes.length} bytes, cut after ${half.have.length} parts, went on and arrived with the print ${print(bytes).slice(0, 12)}`;
}
