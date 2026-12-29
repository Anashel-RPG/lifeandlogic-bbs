// follows: simple, proof
// Draws every control that version 1 adds, in the three looks, on a wide screen, on a phone and on a tablet, and measures what a person needs: contrast, targets, nothing cut.
//   node tools/pixel/sampler.mjs --private <folder> [--look office] [--out <folder>]     without --out, the pictures are written in <folder>/pixel/sampler
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hidden, profile, settled, shoot } from './browser.mjs';
import { DATES, MENU, QUESTION, WINDOWS, glyph, suggest } from './controls.mjs';
import { measure } from './measure.mjs';
import { LOOKS, serve } from './model.mjs';
import { sheets } from './sheets.mjs';

const ROOT = join(import.meta.dirname, '../..'), args = process.argv.slice(2), say = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args[i + 1]; };
const own = say('private') ?? process.env.BBS_PRIVATE; if (!own) throw new Error('say --private <folder>');
const out = say('out') ?? join(own, 'pixel/sampler'), place = mkdtempSync(join(tmpdir(), 'sampler-')), pages = new Map(), looks = say('look')?.split(',') ?? LOOKS;
const art = join(ROOT, 'workers/bbs/art'), model = join(own, 'model');
const weight = await sheets(ROOT, join(place, 'made'), { font: say('font') });

const boxes = { stripes: [['close'], ['zoom', 'shade']], office: [[], ['min', 'zoom', 'close']], early: [['sys'], ['min', 'zoom']] }, signs = { sys: '−', min: { office: '_', early: '▼' },
  zoom: { office: '□', early: '▲' }, close: { office: '×' } };
const control = (look) => (go) => `<button class="titlebutton" data-go="${go}" aria-label="${go}">${(typeof signs[go] === 'string' ? signs[go] : signs[go]?.[look]) ?? ''}</button>`;
const frame = (w, look, z) => `${w.before}<section class="window ${w.active ? 'active' : ''}" data-win="${w.kind}" data-box="${w.box.join(' ')} ${z}" aria-label="${w.title}" tabindex="-1">
<div class="title">${boxes[look][0].map(control(look)).join('')}<b>${look === 'stripes' ? glyph(w.icon) : ''}<span>${w.title}</span></b>${boxes[look][1].map(control(look)).join('')}
  </div>${w.bar}${w.summary && `<div class="summary">${w.summary}</div>`}
<div class="content">${w.content}</div>${w.status && `<div class="status" role="status">${w.status}</div>`}<div class="bottom"><span>${w.bottom}</span><i></i></div></section>`;
const question = `<dialog class="question" aria-label="${QUESTION.title}"><section class="window active" data-win="question"><div class="title"><b><span>${QUESTION.title}</span></b></div>
  <div class="content">${QUESTION.content}</div></section></dialog>`;
const names = ['File', 'Edit', 'Message', 'Conference', 'Service', 'View', 'Window', 'Help'];
const stage = (look, inside, { phone = '', extra = '' } = {}) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"><title>Controls</title>
<link rel="stylesheet" href="/made/app.css"><script src="/code/tools/pixel/place.js" defer></script></head><body>
<div id="stage" class="${look}" data-flag="/icons/flag.png"><div id="menubar" role="menubar">
  ${phone ? `<button class="back">Back</button><b>${phone}</b><button class="more" aria-haspopup="menu">Menu</button>`
  : `${names.map((n) => `<button class="bare" role="menuitem" aria-haspopup="menu" aria-expanded="${n === 'Message' &&
    !!extra}">${n}</button>`).join('')}<small>Life and Logic BBS</small>`}</div><div id="windows">${inside}</div>${extra}</div></body></html>`;

const { base, close } = await serve({ '/made/': join(place, 'made'), '/code/': ROOT, '/icons/': join(art, 'icons/workshop'), '/splash/': existsSync(join(art, 'splash')) ? join(art,
  'splash') : model }, pages), browser = await hidden();
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const found = [];
async function draw(name, html, more, act) {
  pages.set(`/shot/${name}`, { html, strict: true });
  const one = await profile(browser, more);
  try {
    await one.page.goto(`${base}/shot/${name}`); await settled(one.page); if (act) await act(one.page);
    writeFileSync(join(out, `${name}.png`), await shoot(one.page));
    for (const l of [...await one.page.evaluate(measure, { finger: !!more.hasTouch }), ...one.said]) found.push(`${name}: ${l}`);
  } finally { await one.close(); }
}
const WIDE = { viewport: { width: 1440, height: 1020 } }, PHONE = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }, TABLET = { viewport: { width: 1024, height: 768 },
  hasTouch: true, isMobile: true };
const withPeople = (w) => (w.kind === 'settings' ? { ...w, content: w.content.replace('value="jo"></div>', `value="jo">${suggest}</div>`) } : w);
try {
  for (const look of looks) {
    await draw(`${look}-controls`, stage(look, WINDOWS.map((w, i) => frame(w, look, i + 1)).join('')), WIDE);
    await draw(`${look}-dates`, stage(look, DATES.map((w, i) => frame(w, look, i + 1)).join('')), WIDE);
    await draw(`${look}-question`, stage(look, `${frame({ ...WINDOWS[3], box: [40, 60, 480, 480] }, look, 1)}${question}`,
      { extra: `<div id="menu" role="menu" class="at-message">${MENU}</div>` }), WIDE,
      async (page) => { await page.evaluate(() => { document.querySelector('dialog').showModal(); const m = document.querySelector('#menu'); m.style.left = '560px'; m.style.top = '28px';
        m.querySelector('h2').remove(); }); await page.keyboard.press('Tab'); await page.locator('dialog .default').focus(); await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab'); });
    await draw(`${look}-tablet`, stage(look, frame({ ...WINDOWS[0], active: true, box: [30, 80, 760, 560] }, look, 1)), TABLET);
    for (const [i, w] of [...WINDOWS, ...DATES.slice(1)].entries()) {
      const mark = `${look}-phone-${i}-${w.title.replaceAll(/\W+/g, '-')}`;
      await draw(mark, stage(look, frame({ ...withPeople(w), active: true }, look, 1), { phone: `${glyph(w.icon)}<span>${w.title}</span>` }), PHONE);
    }
    await draw(`${look}-phone-question`, stage(look, `${frame({ ...WINDOWS[4], active: true }, look, 1)}${question}`, { phone: `${glyph('compose')}<span>New Message</span>` }), PHONE,
      (page) => page.evaluate(() => document.querySelector('dialog').showModal()));
    await draw(`${look}-phone-menu`, stage(look, frame({ ...WINDOWS[0], active: true }, look, 1), { phone: `${glyph('mail')}<span>MailBox</span>`,
      extra: `<div id="menu" class="sheet" role="menu">${MENU}</div>` }), PHONE);
  }
} finally { await browser.close(); close(); rmSync(place, { recursive: true, force: true }); }
writeFileSync(join(out, 'found.txt'), `${found.join('\n')}\n`);
console.log(`${[...new Set(found)].join('\n') || 'nothing to repair'}\n\nThe style sheets: ${weight.plain} bytes, ${weight.small} after gzip. Pictures: ${out}`);
