// follows: proof
// « Public Chat » beside the scene of the model: node tools/stage.mjs chat --open chat --look <look> --do test/chat-page/model.mjs, with the picture of the scene in
// test/chat-page/model-<look>.png. That picture is made by tools/pixel.mjs and never kept.
import { existsSync, readFileSync } from 'node:fs';
import { readPng } from '../../tools/pixel/png.mjs';
import { shoot } from '../../tools/pixel/browser.mjs';
import { board, rooms } from './answers.mjs';

/** Each part of the window [left, top, width, height] and what it says about itself. */
const PARTS = { 'the frame and the title': [156, 155, 662, 26], 'the button Invite': [706, 192, 94, 40], 'the border of the talk': [180, 234, 614, 8], 'the field and Send': [176, 470,
  626, 60], 'the bottom': [156, 530, 662, 28] };
export default async ({ page }) => {
  const look = await page.evaluate(() => ['stripes', 'office', 'early'].find((l) => document.querySelector(`.${l}`))), path = `test/chat-page/model-${look}.png`;
  Object.assign(rooms['r-public'], { here: [{ id: 'p_alexgrant0000000000000000000000000', name: 'Alex Grant' }, ...rooms['r-public'].here.slice(1)] });
  board.alone = true;
  await page.reload(); await page.locator('#w-chat .chatlog .line').first().waitFor();
  await page.evaluate(() => document.activeElement.blur()); await page.mouse.move(5, 600); await page.waitForTimeout(400);
  if (!existsSync(path)) { console.log(`no picture of the model at ${path}`); return; }
  const a = readPng(readFileSync(path)), b = readPng(await shoot(page));
  for (const [name, [x, y, w, h]] of Object.entries(PARTS)) {
    let off = 0, box = [9999, 9999, 0, 0];
    for (let i = y; i < y + h; i++) for (let j = x; j < x + w; j++) {
      const at = (i * a.width + j) * 4, far = Math.max(...[0, 1, 2].map((c) => Math.abs((a.data ?? a.pixels)[at + c] - (b.data ?? b.pixels)[at + c])));
      if (far > 24) { off++; box = [Math.min(box[0], j), Math.min(box[1], i), Math.max(box[2], j), Math.max(box[3], i)]; }
    }
    console.log(`${name}: ${off} of ${w * h} pixels differ${off ? ` in ${box}` : ''}`);
  }
};
