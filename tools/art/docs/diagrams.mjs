// follows: proof
// The drawings of the documentation, from diagrams.html beside this file. Each figure of that page becomes docs/pictures/<its id>.png.
//   node tools/art/docs/diagrams.mjs [id]              It needs Google Chrome, and the screens of screens.mjs in the same language
//   node tools/art/docs/diagrams.mjs --words           prints every text of the drawings, to translate (docs/translating.md)
//   node tools/art/docs/diagrams.mjs --in fr [id]      draws them with the texts of words/fr.json, into docs/fr/pictures
import { join } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serve } from '../chrome.mjs';

const ROOT = join(import.meta.dirname, '../../..'), APP = join(ROOT, 'workers/bbs'), args = process.argv.slice(2);
const said = args.includes('--words'), at = args.indexOf('--in'), lang = at < 0 ? '' : args[at + 1] ?? '', only = args.find((one, i) => !one.startsWith('--') && (at < 0 || i !== at + 1));
if (at >= 0 && !/^[a-z]{2}(-[A-Z]{2})?$/.test(lang)) throw new Error('say the language after --in, such as fr');
const OUT = join(ROOT, lang ? `docs/${lang}/pictures` : 'docs/pictures'), words = lang ? JSON.parse(readFileSync(join(import.meta.dirname, `words/${lang}.json`), 'utf8')) : null;
const { url, stop } = await serve({ '/i/': join(APP, 'art/icons/workshop'), '/art/': join(APP, 'art'), '/type/': join(APP, 'app/guide/type'), '/guide/': join(APP, 'app/guide/pictures'), '/shot/': OUT,
  '/': () => ({ type: 'text/html; charset=utf-8', body: readFileSync(join(import.meta.dirname, 'diagrams.html')) }) });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
try {
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 900 } });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const absent = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
  if (absent.length) throw new Error(`pictures that did not come: ${absent}`);
  // A text with no letter in it, such as a number, is the same in every language.
  const texts = await page.evaluate(([new_, lang]) => {
    if (lang) document.documentElement.lang = lang;
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = new Set();
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const text = node.data.trim().replace(/\s+/g, ' ');
      if (!/\p{L}/u.test(text) || node.parentElement.closest('style, script')) continue;
      found.add(text);
      if (new_?.[text]) node.data = node.data.replace(/\S[^]*\S|\S/, () => new_[text]);
    }
    return [...found];
  }, [words, lang]);
  if (said) console.log(JSON.stringify(Object.fromEntries(texts.map((one) => [one, ''])), null, 2));
  else {
    const without = words ? texts.filter((one) => !words[one]) : [];
    if (without.length) throw new Error(`texts with no translation in words/${lang}.json: ${without.join(' | ')}`);
    mkdirSync(OUT, { recursive: true });
    for (const id of await page.evaluate(() => [...document.querySelectorAll('figure')].map((f) => f.id))) if (!only || only === id) await page.locator(`#${id}`).screenshot({ path: join(OUT, `${id}.png`) });
  }
} finally { await browser.close(); await stop(); }
