// follows: simple, proof
//   SHOTS=<folder> node tools/stage.mjs files --look office --size 375x812 --do test/files-page/page/pictures.mjs
// One picture of each state of the files, in the folder SHOTS, with what is too wide or too small in each one.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { settled, shoot } from '../../../tools/pixel/browser.mjs';
import { measured } from '../../../tools/stage/look.mjs';
import { at, bytes, rows } from '../answers.mjs';
import { film, png, wav, zip } from '../media.mjs';

const OUT = process.env.SHOTS;
export default async function pictures({ page }) {
  if (!OUT) throw new Error('say where: SHOTS=<folder>');
  mkdirSync(OUT, { recursive: true });
  const base = new URL(page.url()).origin, look = await page.evaluate(() => document.querySelector('#stage').className), wide = await page.evaluate(() => innerWidth);
  bytes.set('f-scope', await film(page.context()));
  const take = async (name, still = true) => {
    if (still) await settled(page); else await new Promise((done) => { setTimeout(done, 500); });
    writeFileSync(join(OUT, `${look}-${wide}-${name}.png`), await shoot(page));
    const { over, small, nameless, refused } = await page.evaluate(measured), said = [...over, ...small, ...nameless, ...refused];
    if (said.length) console.log(`${name}\n  ${said.join('\n  ')}`);
  };
  const library = async () => { await page.goto('about:blank'); await page.goto(`${base}/#open=files`); await page.locator('#w-files tbody tr, #w-files .empty:not([hidden])').first().waitFor(); };
  const view = (id) => page.locator(`#w-files [data-item="file:${id}"] [data-go=view]`).click();
  await library(); await take('files');
  for (const [name, id] of [['picture', 'f-harbour'], ['movie', 'f-scope'], ['sound', 'f-beacon'], ['text', 'f-notes']]) {
    await library(); await view(id); await page.locator(`[data-win=${name}] .media-actions`).waitFor(); await take(name);
  }
  await library(); bytes.set('f-beacon', Buffer.from('RIFF is all it holds')); await view('f-beacon');
  await page.locator('.media-error:not([hidden])').waitFor(); await take('sound-cannot'); bytes.set('f-beacon', wav());
  await library(); await page.locator('#w-files [name=media]').setInputFiles({ name: 'own-light.png', mimeType: 'image/png', buffer: png(300, 500) });
  await page.locator('[data-win=picture] .viewer-image').waitFor(); await take('local');
  await library(); await page.locator('#w-files [name=media]').setInputFiles({ name: 'own.zip', mimeType: 'application/zip', buffer: zip() });
  await take('local-refused');
  await library(); await page.locator('[data-item="file:f-harbour"] td').nth(1).click();
  at.part = 1024 * 1024; at.hold = (n) => (n > 1 ? new Promise(() => {}) : undefined);
  const pack = Buffer.concat([zip(), Buffer.alloc(3_000_000)]);
  await page.locator('#w-files [name=file]').setInputFiles({ name: 'A long pack of charts from the west coast.zip', mimeType: 'application/zip', buffer: pack });
  await take('adding', false);
  await page.locator('#w-files [data-go=add]').click(); await take('adding-wrong', false);
  await page.fill('#w-files [name=about]', 'Charts for the club'); await page.keyboard.press('Enter'); await take('adding-soon', false);
  at.hold = null; await library();
  const input = page.locator('#w-files [name=file]');
  await input.setInputFiles({ name: 'dressed.png', mimeType: 'image/png', buffer: Buffer.from('<p>a page</p>') });
  await page.locator('[data-state=refused]').waitFor(); await take('refused');
  const all = rows.splice(0); await library(); await take('empty');
  // The four files of the model's library, to lay beside its picture.
  const of = (id, by, about) => ({ ...all.find((r) => r.file.id === id), by, about, downloads: 0 });
  rows.push(of('f-harbour', 'Night Desk', ''), of('f-scope', 'Jon Bell', 'Silent'), of('f-beacon', 'Mara Chen', 'Radio test'), of('f-logs', 'Night Desk', '2 files'));
  await library(); await library(); await take('scene'); rows.splice(0, 4, ...all);
}
