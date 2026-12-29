// follows: proof
// What a finger needs of a form: its last button in sight on a tablet, and the words of a file button in the middle of it on a phone. check.mjs runs these with the others.
import { strict as assert } from 'node:assert';
import { as, boxOf, open } from './hands.mjs';

export function fingerChecks({ each, all }) {
  for (const [touch, where] of [[true, 'for a finger'], [false, 'for a mouse']]) each(`a form opens with its last button in sight, ${where}`, async (look) => {
    const { page, end } = await all.visit(as(look), { width: 820, height: 1180, touch });
    await open(page, 'tall-form'); await page.waitForTimeout(300);
    const under = () => page.evaluate(() => { const [body, last] = ['.content', '.bar:last-child button'].map((css) => document.querySelector(`#w-tall-form ${css}`).getBoundingClientRect());
      return last.bottom - body.bottom; }), size = async () => (await boxOf(page, 'tall-form')).slice(2);
    assert.ok(await under() <= 0, `${Math.round(await under())} pixels of the button are out of sight`);
    if (!touch) assert.deepEqual(await size(), [420, 300], 'the size of the model');
    // A sentence that comes later makes the form longer.
    await page.evaluate(() => { document.querySelector('#w-tall-form p').hidden = false; }); await page.waitForTimeout(100);
    if (touch) assert.ok(await under() <= 0, `${Math.round(await under())} pixels of the button are out of sight once a sentence came`);
    else assert.deepEqual(await size(), [420, 300], 'still the size of the model');
    // A name that is refused, in two lines, under its field.
    await page.evaluate(() => { const form = document.querySelector('#w-tall-form'); form.querySelector('p').hidden = true;
      form.querySelector('input').after(Object.assign(document.createElement('span'), { className: 'wrong', textContent: 'Somebody already has this name. '.repeat(4) })); });
    await page.waitForTimeout(100);
    assert.ok(await under() <= 0, `${Math.round(await under())} pixels of the button are out of sight once a name was refused`);
    await end();
  });
  each('on a phone, the words of a file button stand in the middle of it', async (look) => {
    const { page, end } = await all.visit(as(look), { width: 375, height: 812, touch: true });
    await open(page, 'tall-form');
    const off = await page.evaluate(() => { const button = document.querySelector('#w-tall-form .file-action'), words = document.createRange();
      words.selectNodeContents(button.firstChild);
      const [a, b] = [button, words].map((one) => one.getBoundingClientRect()); return (a.top + a.bottom - b.top - b.bottom) / 2; });
    assert.ok(Math.abs(off) <= 2, `${off} pixels from the middle`);
    await end();
  });
}
