// follows: proof
// The copy of an account by the keyboard alone, over the invented answers:
//   node tools/stage.mjs leave --open export --do test/leave/copy.walk.mjs --out copy.png
const must = (yes, what) => { if (!yes) throw new Error(what); console.log(`  yes: ${what}`); };

export default async function walk({ page }) {
  const win = page.locator('#w-export'), at = () => page.evaluate(() => document.activeElement?.dataset.go ?? '');
  await win.locator('[data-go="make-copy"]').waitFor();
  must(await page.evaluate(() => document.activeElement?.id) === 'w-export', 'a window that comes by its address has the focus itself, so its title is read');
  // From here a person is at the keyboard. The window that opens again puts the focus on its main button.
  await page.keyboard.press('Escape');
  await win.waitFor({ state: 'detached' });
  await page.evaluate(() => { location.hash = 'open=export'; });
  await win.locator('[data-go="make-copy"]').waitFor();
  must(await at() === 'make-copy', 'the focus is on Make a Copy');
  await page.keyboard.press('Enter');
  await win.getByText('The board is making your copy.').waitFor();
  must(await at() === 'close', 'the window says that the copy is being made, and can close');
  await win.locator('[data-go="download"]').waitFor({ timeout: 20_000 });
  must(await at() === 'download', 'the copy is ready, and the focus is on the download');
  must((await win.innerText()).includes('Kept until'), 'its last day is written');
}
