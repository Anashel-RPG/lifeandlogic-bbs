// follows: proof, need
//   node test/looks/phone.mjs [stripes|office|early]      SHOTS=<folder> keeps the pictures
// The windows of a phone, with the real page and the real board, on a screen that has a bar of the phone at its top and at its bottom: each page goes down to the edge, the buttons of a window have one row,
// the menus come from the right, and the arrow of a discussion has the place of its letter.
import { strict as assert } from 'node:assert';
import { openBrowser } from '../../tools/practice/browser.mjs';
import { startPlace } from '../../tools/practice/index.mjs';
import { INVITED } from '../../tools/practice/samples.mjs';

const LOOKS = process.argv.slice(2).length ? process.argv.slice(2) : ['stripes', 'office', 'early'], TOP = 47, LOW = 34, KINDS = ['desktop', 'board', 'chat', 'files', 'calendar', 'offline', 'session', 'help', 'directory', 'search', 'mail', 'settings', 'profile', 'compose'];
const place = await startPlace({ secrets: { INVITED } }), browsers = [], tried = (what) => console.log(`ok   ${what}`);
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** Runs in the page: how low the front window goes, what shows at the edge, and the last button over the bar of the phone. */
const edge = (low) => {
  const w = document.querySelector('.window.active'), inside = w.querySelector(':scope > .content'), at = document.elementFromPoint(innerWidth / 2, innerHeight - 3), last = [...w.querySelectorAll('.form>.bar:last-child button,.filefoot :is(button,.file-action)')].filter((n) => n.getClientRects().length);
  const paint = (n) => { for (let one = n; one; one = one.parentElement) { const c = getComputedStyle(one).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return c; } return 'none'; };
  const foot = w.querySelector('.form>.bar:last-child') ?? w.querySelector('.content>.filefoot'), empty = [...w.children].filter((n) => n.matches('.bottom') && n.getClientRects().length && !n.textContent.trim());
  return { window: Math.round(innerHeight - w.getBoundingClientRect().bottom), content: Math.round(innerHeight - inside.getBoundingClientRect().bottom), inside: inside.contains(at), empty: empty.length, sideways: document.documentElement.scrollWidth - innerWidth,
    under: last.filter((n) => n.getBoundingClientRect().bottom > innerHeight - low + 1).map((n) => n.textContent.trim()), foot: !foot || !foot.getClientRects().length || inside.scrollHeight > inside.clientHeight + 1 || (Math.round(innerHeight - foot.getBoundingClientRect().bottom) === 0 && paint(foot) !== 'none') };
};
/** Runs in the page: the rows on which some controls stand. */
const rowsOf = (sel) => { const all = [...document.querySelectorAll(sel)].filter((n) => n.getClientRects().length).map((n) => n.getBoundingClientRect()).map((b) => b.top + b.height / 2); return { count: all.length, rows: new Set(all.map((y) => Math.round(y / 6))).size }; };
/** Runs in the page: the controls whose words leave them, or that leave the screen. */
const cutOf = (sel) => [...document.querySelectorAll(sel)].filter((n) => { if (!n.getClientRects().length) return false; const b = n.getBoundingClientRect(), words = [...n.childNodes].filter((one) => one.nodeType === 3 && one.data.trim());
  return b.right > innerWidth || words.some((one) => { const r = document.createRange(); r.selectNodeContents(one); const w = r.getBoundingClientRect(); return w.left < b.left || w.right > b.right; }); }).map((n) => n.textContent.trim());

try {
  const { people } = await place.sample(), mara = people['Mara Chen'], alex = people['Alex Grant'];
  const phone = async (person, look, width = 390, height = 844) => {
    const browser = await openBrowser({ place, device: 'phone', as: { ip: person.ip }, width, height }); browsers.push(browser);
    await browser.context.addCookies(person.cookie.split('; ').map((one) => { const at = one.indexOf('='); return { name: one.slice(0, at), value: one.slice(at + 1), url: place.url, secure: true, httpOnly: true, sameSite: 'Lax' }; }));
    await person.ask('PUT /api/desk/settings', {}, { look });
    const page = await browser.page('/#open=desktop'), { raw } = page, line = await raw.context().newCDPSession(raw);
    await line.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: TOP, topMax: TOP, bottom: LOW, bottomMax: LOW } });
    await raw.locator(`#stage.${look} #w-desktop [data-item="desk:mail"]`).waitFor({ timeout: 25_000 });
    return { raw, open: async (kind) => { await raw.evaluate((to) => { location.hash = `open=${to}`; }, kind); await raw.locator(`.window.active[data-win="${kind}"]`).waitFor({ timeout: 10_000 }); await wait(500); },
      shot: async (name) => { if (process.env.SHOTS) await page.shot(`${process.env.SHOTS}/phone-${look}-${width}-${name}.png`); } };
  };
  // Somebody else is in the room, so that the row of the names has more than one.
  const other = await phone(alex, 'stripes'); await other.open('chat');

  for (const look of LOOKS) {
    const p = await phone(mara, look), { raw } = p, bar = raw.locator('#menubar'), menu = raw.locator('#menu');
    // ── The menus ──
    await raw.locator('.more').tap(); await wait(350); await p.shot('menus');
    const box = await menu.evaluate((n) => { const b = n.getBoundingClientRect(), top = document.querySelector('#menubar').getBoundingClientRect().bottom; return [b.left, b.right - innerWidth, b.top - top, b.bottom - innerHeight].map(Math.round); });
    assert.deepEqual([box, await raw.locator('.more').innerText(), await raw.locator('.more').getAttribute('aria-expanded'), await bar.locator('b').innerText(), await raw.locator('.own').isVisible()], [[0, 0, 0, 0], 'Close', 'true', 'Menus', false], look);
    assert.equal(await menu.evaluate((n) => getComputedStyle(n).animationName), 'drawer');
    await raw.locator('.more').tap(); assert.deepEqual([await menu.isVisible(), await raw.locator('.more').innerText(), await raw.locator('.own').isVisible()], [false, 'Menu', true], look);
    await raw.locator('.more').tap(); await menu.locator('[data-go="make-home"]').waitFor(); await menu.locator('[data-go="directory"]').tap(); await raw.locator('.window.active[data-win="directory"]').waitFor(); assert.equal(await raw.locator('.more').innerText(), 'Menu'); await raw.locator('.back').tap();
    // The line under the bar goes from edge to edge: no button covers it.
    assert.deepEqual(await bar.evaluate((n) => { const low = n.getBoundingClientRect().bottom; return [...n.querySelectorAll('button')].filter((b) => b.checkVisibility({ visibilityProperty: true }) && b.getBoundingClientRect().bottom > low - 5).map((b) => b.textContent); }), [], look);
    tried(`the menus come from the right and take the whole place, and the bar closes them (${look})`);

    // ── The edge of the screen ──
    for (const kind of KINDS) { await p.open(kind); assert.deepEqual({ kind, ...await raw.evaluate(edge, LOW) }, { kind, window: 0, content: 0, inside: true, empty: 0, sideways: 0, under: [], foot: true }, look); await p.shot(kind); }
    await p.open('calendar'); await raw.locator('.window.active [data-go="month"]').tap(); await raw.locator('.window.active .month').waitFor(); await wait(300); await p.shot('month');
    assert.deepEqual(await raw.locator('.month').evaluate((n) => [Math.round(innerHeight - n.getBoundingClientRect().bottom) <= 6, n.closest('.content').scrollHeight - n.closest('.content').clientHeight]), [true, 0], `the month goes down to the edge (${look})`);
    tried(`each window goes down to the edge of the screen, and its buttons stay over the bar of the phone (${look})`);

    // ── One row ──
    for (const width of [390, 375, 320]) {
      const small = width === 390 ? p : await phone(mara, look, width, 700), page = small.raw;
      await small.open('files'); await page.locator('.filefoot .file-action').first().waitFor(); assert.deepEqual([await page.evaluate(rowsOf, '.filefoot .file-action'), await page.evaluate(cutOf, '.filefoot .file-action')], [{ count: 3, rows: 1 }, []], `the library, ${width}, ${look}`); await small.shot('files');
      await small.open('chat'); await page.locator('.window.active [data-everybody]').waitFor({ timeout: 10_000 }).catch(() => undefined); const head = '.window.active .form>.bar:first-child';
      assert.deepEqual([(await page.evaluate(rowsOf, `${head}>b>button,${head}>button`)).rows, await page.evaluate(cutOf, `${head}>button`), await page.locator(head).evaluate((n) => n.offsetHeight <= 46)], [1, [], true], `the chat, ${width}, ${look}`); await small.shot('chat');
    }
    tried(`the buttons of the library, and the names and the buttons of a chat, have one row on three widths (${look})`);
  }

  // ── A discussion ──
  const p = await phone(mara, 'stripes'), { raw } = p, tree = await mara.ask('GET /api/desk/board'), harbour = tree.conferences.find((c) => c.name === 'Harbour Watch');
  await p.open('board'); await raw.locator(`#w-board [data-item="conf:${harbour.id}"]`).tap(); const arrow = raw.locator('.window.active .branch .arrow').first(); await arrow.waitFor();
  const read = () => raw.locator('.window.active .row').evaluateAll((all) => all.map((r) => ({ arrow: Boolean(r.querySelector('.arrow')), letter: Boolean(r.querySelector('.branch .glyph img')?.getClientRects().length), flag: Boolean(r.querySelector('.signal')?.getClientRects().length), unread: /unread/.test(r.dataset.state ?? '') })));
  const lines = await read(); assert.ok(lines.some((l) => l.arrow) && lines.some((l) => !l.arrow)); for (const l of lines) assert.deepEqual([l.letter, l.flag], [!l.arrow, l.unread], JSON.stringify(l));
  assert.deepEqual(await raw.evaluate(edge, LOW), { window: 0, content: 0, inside: true, empty: 0, sideways: 0, under: [], foot: true });
  const had = lines.length; await arrow.tap(); await wait(400); assert.notEqual((await read()).length, had, 'the arrow folds and unfolds'); await p.shot('talks');
  tried('the arrow of a discussion has the place of its letter, and what is unread keeps its pennant');
} finally { await Promise.allSettled(browsers.map((b) => b.close({ check: false }))); await place.stop(); }
