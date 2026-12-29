// follows: proof, door
// 49 · What is not one of the ten types is refused by its first bytes, and a stored file never runs as our page.
// Red when: `typeOf` of src/files/kinds.ts no longer asks whether a text is a page, or src/files/serve.ts dresses a stored file as another kind than « upload ».
import { download, id, letter, mailOf, png, upload, word } from './kit.mjs';
export const line = 49, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3], minutes = 0.7;
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), html = Buffer.from('<!DOCTYPE html><html><script>window.opened = 1</script><p>hello</p></html>'),
    svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>window.opened = 1</script></svg>'), good = await png();
  const bad = [['photo.png', html], ['photo.png', svg], ['page.html', html], ['drawing.svg', svg], ['notes.txt', html],
    ['photo.jpg', Buffer.from('MZ\x90\x00 a program', 'latin1')], ['x.pdf', Buffer.from('%!PS not a pdf')], ['cut.png', good.subarray(0, 6)]];
  for (const [name, bytes] of bad) {
    const file = id(), start = await a.door('POST /api/files', {}, { id: file, name, size: bytes.length }); let end = start;
    if (start.status < 400) {
      await a.door('PUT /api/files/:id/parts/:n', { id: file, n: 1 }, undefined, { body: bytes, headers: { 'content-type': 'application/octet-stream' } });
      end = await a.door('POST /api/files/:id/finish', { id: file }, {}); }
    const why = end.json?.why ?? (await a.door('GET /api/files/:id', { id: file })).json?.why;
    t.must((end.status >= 400 || end.json?.state === 'refused') && why === 'type',
      `${name} that holds ${bytes === html ? 'a page' : bytes === svg ? 'a drawing with code' : 'something else'} is refused: ${why}`);
  }
  const screen = await (async () => { await a.press('compose'); await a.window('compose'); await a.file([t.keep('dressed.png', html)], { win: 'compose' });
    return a.see('[role=alert], [data-state~="refused"]', { win: 'compose' }); })();
  t.must(screen.text.length > 10, `the window says it in words: « ${screen.text.slice(0, 80)} »`);
  const subject = word('Files '), text = Buffer.from('Plain words, with <b>marks</b> inside.'), files = [await upload(a, 'real.png', good), await upload(a, 'plain.txt', text)];
  await letter(a, [b], subject, 'Two files.', { files: files.map((f) => f.id) });
  const mail = await mailOf(b, subject), { attached } = await b.ask('GET /api/mail/:id', { id: mail.id });
  for (const f of attached) for (const show of ['', '?show=1']) {
    const { status, headers: h } = await download(b, f.path + show); t.same(status, 200, `${f.name}${show} is served to B`);
    t.must(h['x-content-type-options'] === 'nosniff' && /sandbox/.test(h['content-security-policy']) && /default-src 'none'/.test(h['content-security-policy']) &&
      h['cross-origin-resource-policy'] === 'same-origin',
      `${f.name}${show}: closed in its own box, its type is not guessed, and no other site takes it`);
    t.must(/no-store/.test(h['cache-control']) && /private/.test(h['cache-control']), `${f.name}${show}: kept by no cache`);
    t.must(show && f.type === 'png' ? /^(inline|attachment)/.test(h['content-disposition']) : /^attachment/.test(h['content-disposition']),
      `${f.name}${show}: ${h['content-disposition']}`);
    t.must(!/html|svg|script|xml/.test(h['content-type']), `${f.name}${show}: ${h['content-type']}`);
  }
  await b.goto(`${attached.find((f) => f.type === 'txt').path}?show=1`).catch(() => {});
  t.same(await b.page.eval(() => window.opened ?? null), null, 'opened alone in a tab, a file runs nothing');
  return `${bad.length} dressed files refused, and two good ones served in a closed box`;
}
