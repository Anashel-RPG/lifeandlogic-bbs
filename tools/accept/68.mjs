// follows: proof
// 68 · A picks another drawing for one thing of the Desktop.
// Red when: the page keeps the address of the first set after another set is chosen (`addressOf` in app/kit/icons.ts), or « Use Icon » writes the drawing for everybody.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INVENTED, ROOT, download, item, letter, print, until, word } from './kit.mjs';
export const line = 68, place = 'live', needs = ['a', 'b'], letters = {}, after = [2, 3, 4], minutes = 0.8;
/** The file that MailBox shows on the Desktop, once its picture is there. */
const shows = (seat, id) =>
  seat.page.eval((css) => { const e = document.querySelector(css)?.querySelector('.glyph > img'); return e?.complete && e.naturalWidth > 0 ? new URL(e.src).pathname : null; },
    `#w-desktop ${item(id)}`);
const is = (seat, id, set, key) => until(`the drawing « ${key} » of the set « ${set} »`, async () => (await shows(seat, id)) === `/icons/${set}/${key}.png`, 3000 * seat.place.pace, 40);
/** A rehearsal loads six items at a time. Wait for the drawings in the role list to finish loading so the next click does not wait behind them. */
const calm = (seat) => { const going = new Set(); seat.page.raw.on('request', (r) => going.add(r));
  for (const end of ['requestfinished', 'requestfailed']) seat.page.raw.on(end, (r) => going.delete(r));
  return () => until('the drawings of the pages that were turned', () => !going.size, 30_000 * seat.place.pace); };
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), id = 'desk:mail', { ROLES } = await import('../../workers/bbs/art/roles.ts'),
    published = readFileSync(join(ROOT, 'ART.md'), 'utf8'), old = (await a.ask('GET /api/desk')).settings, set = old.icons, other = set === 'enamel' ? 'commands' : 'enamel',
    his = (await b.ask('GET /api/desk')).settings.icons;
  await letter(b, [a], word('Unread '));
  const open = async () => { await a.press('icons'); await a.window('icons');
      await a.choose(INVENTED.target, 'mail', { win: 'icons' }).catch(() => a.choose(INVENTED.target, id, { win: 'icons' })); },
    shown = async () => (await a.all(INVENTED.drawing, { win: 'icons' })).length,
    all = calm(a), keys = () => a.page.eval((css) => [...document.querySelectorAll(`#w-icons ${css}`)].map((e) => e.dataset.icon), INVENTED.drawing);
  await is(a, id, set, 'mail'); await is(b, id, his, 'mail'); t.must(true, 'MailBox has its own drawing, for A and for B');
  try {
    await open(); const offered = new Set(await keys()), first = [...offered]; t.must(await shown() >= 10, 'a page of drawings shows');
    await t.picture(a, 'drawings');
    await a.press(INVENTED.moreIcons, { win: 'icons' }); await until('the next page', async () => (await keys())[0] !== first[0]); for (const k of await keys()) offered.add(k);
    await a.press(INVENTED.fewerIcons, { win: 'icons' }); await until('the page before', async () => (await keys())[0] === first[0]); t.must(true, 'the pages turn both ways');
    for (let i = 0; i < 40 && await a.offers(INVENTED.moreIcons, { win: 'icons' }); i++) { await a.press(INVENTED.moreIcons, { win: 'icons' });
      for (const k of await keys()) offered.add(k); }
    const known = new Set(ROLES.map((r) => r.key)); t.same([...offered].filter((k) => !known.has(k)), [], `each of the ${offered.size} drawings offered is in our list`);
    t.must(offered.size === known.size && published.includes(String(known.size)), `ART.md says that these ${known.size} may be published`);
    await a.type('q', 'zzqq', { win: 'icons' }); await until('no drawing', async () => (await shown()) === 0);
    t.must(/no |none|nothing/i.test(await a.text('icons')), 'a word that matches nothing says so'); await a.type('q', 'tide', { win: 'icons' });
    await until('the drawings of that word', async () => { const k = await keys(); return k.length > 0 && k.length < 15; }); const [key] = await keys();
    await a.click(`[data-icon="${key}"]`, { win: 'icons' }); await a.press('close', { win: 'icons' }); await a.shut('icons');
    t.same([await shows(a, id), (await a.ask('GET /api/desk')).settings.deskIcons], [`/icons/${set}/mail.png`, old.deskIcons], 'Cancel changes nothing');
    await open(); await a.type('q', 'tide', { win: 'icons' }); await a.click(`[data-icon="${key}"]`, { win: 'icons' });
    t.must(key !== 'mail', `« ${key} » is another drawing`); await all(); await a.press(INVENTED.useIcon, { win: 'icons' }); const pressed = Date.now(); await is(a, id, set, key);
    const took = Date.now() - pressed; await b.reload(); await is(b, id, his, 'mail'); t.must(true, `the drawing changed ${took} ms after « Use Icon », for A only`);
    await t.picture(a, 'changed'); await a.tidy(); await a.unread(id, true, { win: 'desktop' });
    await a.open(id, { win: 'desktop', shows: 'mail' }); t.must(true, 'the item keeps its unread mark and opens the same window');
    await a.reload(); await is(a, id, set, key); const far = await t.seat('a', 'second'); await far.reload(); await is(far, id, set, key);
    t.must(true, 'it is there after a reload and on another computer'); await a.ask('PUT /api/desk/settings', {}, { icons: other }); await a.reload(); await is(a, id, other, key);
    const files = [set, other].map((one) => `icons/${one}/${key}.png`), of = (one) => print(readFileSync(join(ROOT, 'workers/bbs/art', one)));
    t.same(await Promise.all(files.map(async (one) => print((await download(a, `/${one}`)).bytes))), files.map(of), 'and in another set: the same subject, in the manner of that set');
    t.must(of(files[0]) !== of(files[1]), 'which is another picture'); await a.ask('PUT /api/desk/settings', {}, { icons: set }); await a.reload(); await a.tidy();
    await open(); await a.press(INVENTED.firstIcon, { win: 'icons' }); await a.press(INVENTED.useIcon, { win: 'icons' });
    await is(a, id, set, 'mail'); t.must(true, '« Original », then « Use Icon », brings the first one back');
  } finally { await a.ask('PUT /api/desk/settings', {}, { icons: old.icons, deskIcons: old.deskIcons }); }
  return `MailBox took another drawing for A alone, in two sets and on two computers, then its own again`;
}
