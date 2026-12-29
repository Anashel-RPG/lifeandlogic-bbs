// follows: proof
// One picture for the eye:   node test/shell/page/shot.mjs <look> <width>x<height> <file.png> [kinds to open…]
import { member, stage, world } from './stage.mjs';

const [look = 'stripes', size = '1280x800', out = 'shot.png', ...kinds] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const all = await stage();
try {
  const { page, faults } = await all.visit(kinds[0] === 'visitor' ? world(null) : world(member(), { look }), { width, height, touch: width < 960 });
  for (const kind of kinds) if (kind.startsWith('.') || kind.startsWith('#')) await page.click(kind);
    else if (kind !== 'visitor') { await page.evaluate((k) => { probe.open(k, k === 'read' ? { id: '1' } : {}); }, kind); await page.waitForTimeout(150); }
  await page.waitForTimeout(400);
  await page.screenshot({ path: out });
  console.log(faults.join('\n') || 'no fault');
} finally { await all.end(); }
