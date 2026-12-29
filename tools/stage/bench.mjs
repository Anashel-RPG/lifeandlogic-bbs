// follows: simple, proof
// Tries every control of the kit as a person does: with the keyboard, the pointer, a cut of the network and a reload. Gives the list of what fails.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { world } from './world.mjs';

// 40 KB at first. 42,000 since the lines come back one after the other when a release cuts them all.
// 42,400 since a page that opens in « Work Offline » asks once whether the session is over.
// 43,000 since the word of a lobby names the conferences that moved: an open page writes them in its tree, and no longer downloads the whole tree at each post.
// 44,000 since each question gives the version that its line heard, the lines that fall together ask once whether the board answers, and the open page keeps the reason of a suspension.
// 46,000 since a sign-out counts what has not left the device, a window asks before typed words are lost, and the page starts again at the end of a session.
// 48,000 since the icons of the Desktop stand where a person puts them, and the board remembers their places for each size of screen.
const MOST = 48_000;
export async function built(root) {
  const app = join(root, 'workers/bbs/app'), how = { bundle: true, format: 'esm', target: ['es2022', 'chrome111', 'firefox115', 'safari16.4'], minify: true, write: false, tsconfig: join(app,
    'tsconfig.json'), logLevel: 'silent', absWorkingDir: root };
  const page = await build({ ...how, entryPoints: [join(root, 'tools/stage/bench-page.js')] });
  const names = ['ask', 'api', 'controls', 'dom', 'icons', 'lines', 'offline', 'port', 'store', 'text', 'words'];
  const kit = await build({ ...how, stdin: { contents: names.map((n, i) => `export * as k${i} from './workers/bbs/app/kit/${n}';`).join('\n'), resolveDir: root, loader: 'ts' }, metafile: true,
    outfile: 'kit.js' });
  // The library's part of it is weighed by the library.
  const parts = Object.entries(Object.values(kit.metafile.outputs)[0].inputs), sum = (ours) => parts.filter(([name]) => name.startsWith('hub-core/') !== ours).reduce((n, [,
    { bytesInOutput }]) => n + bytesInOutput, 0), weight = sum(true);
  const html = readFileSync(join(root, 'workers/bbs/public/index.html'), 'utf8').replace(/(<script type="module" src=")[^"]+/, '$1/bench.js'), drafts = [], marks = [], boards = [], hellos = [],
    known = world({ look: 'stripes' }), state = { refuse: '', who: '', name: '' };
  console.log(`the kit weighs ${(weight / 1024).toFixed(1)} KB minified, and ${(sum(false) / 1024).toFixed(1)} KB of the library come with it`);
  return {
    file(path) {
      if (path === '/bench.html') return { status: 200, body: html, type: 'text/html; charset=utf-8' };
      if (path === '/bench.js') return { status: 200, body: Buffer.from(page.outputFiles[0].contents), type: 'text/javascript; charset=utf-8' };
      return undefined;
    },
    answer(method, path, input) {
      if (path === '/api/hello') hellos.push(path);
      if (state.who === 'none' && path !== '/api/hello') return { status: 401, body: { error: 'SIGN_IN' } };
      if (state.name && path === '/api/hello') { const all = known(method, path); return { ...all, me: { ...all.me, name: state.name } }; }
      if (state.who && path === '/api/hello') { const all = known(method, path); return { ...all, me: state.who === 'none' ? null : { ...all.me, standing: state.who } }; }
      if (path === '/api/desk/board') boards.push(input);
      if (path === '/api/desk/marks') { marks.push(input); return { ok: true }; }
      const draft = /^\/api\/drafts\/([^/]+)(\/send)?$/.exec(path);
      if (!draft) return undefined;
      if (method === 'PUT') return { rev: input.rev + 1 };
      if (state.refuse === draft[1]) return { status: 403, body: { error: 'CLOSED', why: 'reader' } };
      drafts.push(draft[1]);
      return { id: `l-${draft[1]}`, at: 1, posts: [], held: false };
    },
    check: (tools) => check({ ...tools, weight, drafts, marks, boards, hellos, state }),
  };
}

async function check({ page, line, open, weight, drafts, marks, boards, hellos, state }) {
  const faults = [], context = page.context(), is = (what, got,
    wanted) => { if (JSON.stringify(got) !== JSON.stringify(wanted)) faults.push(`${what}: ${JSON.stringify(got)}, and ${JSON.stringify(wanted)} is right`); };
  const run = (fn, arg) => page.evaluate(fn, arg), ready = () => page.locator('html[data-ready]').waitFor(),
    focused = () => run(() => document.activeElement?.dataset.item ?? document.activeElement?.dataset.go ?? document.activeElement?.name ?? document.activeElement?.tagName);
  const chosen = (name) => run((n) => window.bench[n].chosen(), name), done = () => run(() => window.bench.done.splice(0)),
    press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  const row = (id) => page.locator(`[data-item="${id}"]`), until = (what, fn, arg) => page.waitForFunction(fn, arg,
    { timeout: 12_000 }).catch(() => faults.push(`${what}: did not happen in 12 seconds`));
  const ids = [];
  page.on('request', (r) => { if (/api.drafts/.test(r.url())) ids.push(`${r.method()} ${r.headers()['x-once']}`); });
  await ready();
  if (weight > MOST) faults.push(`the kit weighs ${weight} bytes, and ${MOST} is the most`);

  // ── The grid of icons ──
  await row('folder:0').click();
  is('one click chooses and does not open', [await chosen('grid'), await done()], [['folder:0'], []]);
  await press('ArrowRight', 'ArrowRight');
  is('the arrows move the choice and the focus', [await chosen('grid'), await focused()], [['folder:2'], 'folder:2']);
  await press('End'); is('End', await focused(), 'folder:5');
  await press('Home'); is('Home', await focused(), 'folder:0');
  await press('e'); is('a letter finds a name, accents or not', await focused(), 'folder:2');
  await press('Enter'); is('Enter opens', await done(), ['run open']);
  await row('folder:3').dblclick(); is('two clicks open', [await done(), await chosen('grid')], [['run open'], ['folder:3']]);
  is('one stop for Tab', await run(() => document.querySelectorAll('.grid [tabindex="0"]').length), 1);
  is('unread is a word', await row('folder:1').getAttribute('aria-label'), 'Unread, Beta');

  // ── The list ──
  await row('letter:2').click(); await row('letter:5').click({ modifiers: ['Shift'] }); await row('letter:3').click({ modifiers: ['Control'] });
  is('Shift takes a range and Ctrl takes one away', await chosen('list'), ['letter:2', 'letter:4', 'letter:5']);
  await row('letter:6').click(); await press('Shift+ArrowDown', 'Shift+ArrowDown');
  is('Shift and an arrow widen the choice', await chosen('list'), ['letter:6', 'letter:7', 'letter:8']);
  await run(() => { const it = document.querySelector('[data-item="letter:8"]'); it.same = 'yes'; window.top_ = window.bench.body.scrollTop;
  window.bench.list.draw([{ id: 'letter:new', icon: 'message', unread: true, cells: ['New', '1K', 'New', 'Dec 16'] }, ...window.bench.rows(30)]); });
  is('a new drawing keeps the node, the focus and the choice', [await run(() => document.querySelector('[data-item="letter:8"]')?.same), await focused(), await chosen('list')], ['yes', 'letter:8',
    ['letter:6', 'letter:7', 'letter:8']]);
  await run(() => window.bench.list.draw(window.bench.rows(30).filter((r) => r.id !== 'letter:7')));
  is('a row that left is chosen no more', await chosen('list'), ['letter:6', 'letter:8']);
  await page.locator('.cols button', { hasText: 'Subject' }).click(); const first = await run(() => window.bench.sorted);
  await page.locator('.cols button', { hasText: 'Subject' }).click();
  is('a heading sorts, then turns over', [first, await run(() => window.bench.sorted), await page.locator('[aria-sort]').getAttribute('aria-sort')], [{ by: 'subject', down: false },
    { by: 'subject', down: true }, 'descending']);
  await row('letter:20').scrollIntoViewIfNeeded(); await row('letter:29').scrollIntoViewIfNeeded(); await until('the end of the list asks for more', () => window.bench.more > 0);
  await run(() => document.querySelector('[data-item="letter:9"]').dispatchEvent(new CustomEvent('choose', { bubbles: true })));
  is('the right button chooses without opening', [await chosen('list'), await done()], [['letter:9'], []]);

  // ── The tree ──
  await row('conf:a').locator('.leaf').first().click(); await press('ArrowRight'); is('right goes inside', await focused(), 'conf:b');
  is('a branch is open at first when its row says nothing', await row('conf:b').getAttribute('aria-expanded'), 'true');
  is('a branch that is closed at first hides its rows', [await row('conf:c').getAttribute('aria-expanded'), await row('conf:e').count()], ['false', 0]);
  await press('ArrowLeft'); is('left closes', [await row('conf:b').getAttribute('aria-expanded'), await focused()], ['false', 'conf:b']);
  await press('ArrowLeft'); is('left again goes up', await focused(), 'conf:a');
  await run(() => window.bench.tree.draw(window.bench.branches));
  is('the tree keeps the focus and what is open', [await focused(), await row('conf:b').getAttribute('aria-expanded')], ['conf:a', 'false']);
  is('the tally is a word', await row('conf:a').locator('.tally').first().textContent(), '3 unread');
  await done();

  // ── Tabs, form, question ──
  await page.locator('[role=tab]').first().click(); await press('ArrowRight');
  is('an arrow shows the next tab', [await page.locator('#panel').textContent(), await page.locator('[aria-selected=true][role=tab]').textContent()], ['conferences', 'Conferences']);
  is('the values of a form', await run(() => window.bench.controls.values(window.bench.form)), { name: 'Anna', zone: 'b', who: 'all', listed: true });
  await run(() => window.bench.controls.wrong(window.bench.form, 'name', 'Somebody already has this name.'));
  await page.waitForTimeout(300);
  is('a field in error says it and takes the focus', [await focused(), await page.locator('[name=name]').getAttribute('aria-invalid'), await page.locator('#say').textContent()], ['name', 'true',
    'Somebody already has this name.']);
  await run(() => window.bench.controls.wrong(window.bench.form, 'name', ''));
  is('and the sentence goes away, the hint stays', [await page.locator('.wrong').count(), Boolean(await page.locator('[name=name]').getAttribute('aria-describedby'))], [0, true]);
  const touch = page.viewportSize().width < 700, hit = (go) => { const it = page.locator(`[data-go=${go}]`); return touch ? it.tap() : it.click(); };
  await run(() => window.bench.controls.wrong(window.bench.form, 'listed', 'Check this box.'));
  is('the fault of a box stands after its words', await run(() => document.querySelector('[name=listed]').parentElement.textContent), 'List meCheck this box.');
  await run(() => window.bench.controls.wrong(window.bench.form, 'listed', ''));
  await hit('cancel'); await hit('save'); is('`press` is heard by its owner only', await done(), ['cancelled', 'go save']);
  const question = () => run(() => { window.answer = 'none'; void window.bench.ask({ title: 'Close', text: 'Keep this draft?', choices: [['discard', 'Discard'], ['keep', 'Keep']],
    danger: 'discard' }).then((a) => { window.answer = a; }); });
  await page.locator('[data-go=save]').focus(); await question();
  is('the question never starts on what loses something', await run(() => document.activeElement.dataset.choice), 'keep');
  await press('Tab', 'Tab', 'Tab'); is('the focus stays in the question', await run(() => Boolean(document.activeElement.closest('dialog')) || document.activeElement === document.body), true);
  await press('Escape'); is('Escape gives null, and the focus goes back', [await run(() => window.answer), await focused(), await page.locator('dialog').count()], [null, 'save', 0]);
  await question(); await press('Enter'); is('Enter takes the safe choice', await run(() => window.answer), 'keep');

  // ── A text ──
  is('two links, whole and closed to its page', await page.locator('.text a').evaluateAll((all) => all.map((a) => [a.textContent, a.target, a.rel])), [['https://example.com/tides?day=1', '_blank',
    'noopener noreferrer nofollow ugc'], ['https://example.com/x.png', '_blank', 'noopener noreferrer nofollow ugc']]);
  is('nothing of a text loads', await page.locator('.text img').count(), 0);

  // ── Who is here, what is read, the lines ──
  await run(async () => { const { store, offline } = window.bench; offline.startOffline(); await store.askHello(); await Promise.all([store.askDesk(), store.askTree()]); offline.rowOf();
  window.bench.here = store.hello.get(); store.hello.set({ ...window.bench.here, me: { ...window.bench.here.me, name: '', standing: 'new' } });
  window.bench.startLines(); window.bench.follow(['conf:c-harbour', 'mail'], window.bench.life.signal); window.bench.follow(['conf:c-harbour'], window.bench.life.signal); });
  is('the first visit already keeps who is here, for a reload offline', await run(() => new Promise((ok) => {
    const asked = indexedDB.open(`bbs-${window.bench.store.me().id}`);
    asked.onsuccess = () => { const got = asked.result.transaction('copies').objectStore('copies').get('/api/hello'); got.onsuccess = () => { asked.result.close(); ok(got.result?.data.me.name); }; };
  })), 'Anna Wells');
  await page.waitForTimeout(600);
  is('a person without a name opens neither their line nor the lobby', [...open].map((l) => new URL(l.url()).pathname), ['/api/conferences/c-harbour/line']);
  await run(() => window.bench.store.hello.set(window.bench.here));
  await page.waitForTimeout(600);
  is('one line of each, however many windows want it', [...open].map((l) => new URL(l.url()).pathname).sort(), ['/api/conferences/c-harbour/line', '/api/line', '/api/lobby']);
  is('unread, from the mark', await run(() => window.bench.store.unreadOf('c-harbour')), 2);
  line('/api/conferences/c-harbour/line', { say: 'posts', last: 43, v: 9, here: 250 }); line('/api/line', { say: 'mail', unread: 7 });
  await until('a post and a letter show at once', () => window.bench.store.unreadOf('c-harbour') === 4 && window.bench.store.desk.get().mail.unread === 7
    && window.bench.told.includes('conf:c-harbour') && window.bench.told.includes('mail'));
  const hears = () => run(() => window.bench.hereAt('c-harbour') ?? 'few'), many = await hears();
  line('/api/conferences/c-harbour/line', { say: 'changed', n: 1, v: 10 }); await page.waitForTimeout(100);
  is('how many hear a conference is what its last word said', [many, await hears()], [250, 'few']);
  // The longest wait of each page, or nearly: the small board still answers in a second, and the large one is left in peace.
  await page.waitForTimeout(3_200); await run(() => { window.chance = Math.random; Math.random = () => 0.99; });
  boards.length = 0; for (const v of [13, 15, 14]) line('/api/lobby', { say: 'board', v, here: 40 });
  for (let i = 0; i < 10 && !boards.length; i++) await page.waitForTimeout(100);
  await page.waitForTimeout(300); is('three news of the board make one question, with the last version', boards, [{ v: '15' }]);
  state.name = 'Anna Harbour'; line('/api/line', { say: 'desk' }); await until('a name changed in another browser shows here', () => window.bench.store.me()?.name === 'Anna Harbour'); state.name = '';
  hellos.length = 0; line('/api/lobby', { say: 'notice', id: 'n-1', here: 40 }); await page.waitForTimeout(1_000);
  const small = hellos.length; line('/api/lobby', { say: 'notice', id: 'n-2', here: 100_000 }); await page.waitForTimeout(1_500);
  is('a notice is asked for within a second on a small board, and later on a large one', [small, hellos.length], [1, 1]);
  await run(() => { Math.random = window.chance; });
  await run(() => { const { store } = window.bench; store.markRead('c-harbour', 39); store.markRead('c-harbour', 41); store.markUnread('c-harbour', 5); });
  is('a mark shows at once', await run(() => window.bench.store.unreadOf('c-harbour')), 3);
  for (let i = 0; i < 40 && !marks.length; i++) await page.waitForTimeout(100);
  is('three marks leave in one request', marks.map((m) => ({ ...m, read: [...m.read].sort() })), [{ conference: 'c-harbour', read: [39, 41], unread: [5] }]);
  marks.length = 0;
  await run(() => { const { store } = window.bench; store.markAll('c-buoys'); });
  for (let i = 0; i < 40 && !marks.length; i++) await page.waitForTimeout(100);
  await run(() => { const { store } = window.bench; store.markRead('c-buoys', 9); store.markRead('c-buoys', 9); });
  for (let i = 0; i < 40 && marks.length < 2; i++) await page.waitForTimeout(100);
  is('after « Mark All Read », the first opening of a post is still told', marks, [{ conference: 'c-buoys', all: 9 }, { conference: 'c-buoys', read: [9] }]);
  marks.length = 0;
  await run(async () => { const { store } = window.bench; store.markUnread('c-harbour', 7); void store.sendMarks();
    store.markUnread('c-buoys', 3); await store.sendMarks(); await store.sendMarks(); });
  is('before a sign-out, two calls send all that was marked, what was on its way included', marks, [{ conference: 'c-harbour', unread: [7] }, { conference: 'c-buoys', unread: [3] }]);
  line('/api/lobby', { say: 'release', release: 0, here: 40 });
  for (const l of [...open]) await l.close({ code: 1012 });
  await until('a lost line comes back', () => window.bench.told.filter((w) => w === 'conf:c-harbour').length > 1);
  await page.waitForTimeout(4_500);
  is('and never twice', [...open].map((l) => new URL(l.url()).pathname).sort(), ['/api/conferences/c-harbour/line', '/api/line', '/api/lobby']);

  // A large board: the longest wait, or nearly. The lines stay away while nobody acts, and a key brings them all.
  // The library counts a line as steady after ten seconds: before that, its own waits grow.
  const cutAll = async () => { await page.waitForTimeout(11_000); line('/api/lobby', { say: 'release', release: 0, here: 100_000 }); await page.waitForTimeout(100);
    for (const l of [...open]) await l.close({ code: 1012 }); };
  await run(() => { Math.random = () => 0.99; }); await cutAll();
  await page.waitForTimeout(6_000); is('on a large board, the lines wait their turn after a cut', open.size, 0);
  await press('Shift'); await page.waitForTimeout(700); is('and a key brings them back at once', open.size, 3);
  await cutAll(); await page.waitForTimeout(500); await press('Shift');
  await page.waitForTimeout(4_500); is('a key pressed before the wait begins counts too', open.size, 3);
  await cutAll(); await page.waitForTimeout(5_000);
  const away = open.size; await run(() => window.bench.follow(['conf:c-buoys'], window.bench.life.signal)); await page.waitForTimeout(700);
  is('and a window that opens does the same', [away, open.size], [0, 4]);
  await run(() => { Math.random = window.chance; });

  // ── Without the network ──
  const draft = (id) => ({ id, rev: 1, to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: id, body: 'Text', files: [], parent: null, priority: 'normal', at: 1 }),
    send = (id) => run((d) => window.bench.offline.sendDraft(d).then((g) => g.state, (e) => e.code), draft(id));
  is('with the network a message leaves', [await send('d-0'), [...drafts]], ['sent', ['d-0']]);
  await page.waitForTimeout(3_200); await context.setOffline(true);
  is('what a person meets first without a network has its drawing', await run((names) => Promise.all(names.map(async (kind) => {
    const node = window.bench.glyph(kind), img = node.querySelector('img'); window.bench.body.append(node);
    await img.decode().catch(() => undefined); const wide = img.naturalWidth > 0; node.remove(); return wide; })), ['queued', 'failed', 'draft', 'send']), [true, true, true, true]);
  await until('the page sees the cut', () => !window.bench.store.online.get().on);
  is('without it, it waits', [await send('d-1'), await send('d-2'), await send('d-1'), await run(() => window.bench.store.online.get().waiting)], ['waiting', 'waiting', 'waiting', 2]);
  is('what was open can still be read', await run(async () => { await window.bench.store.askTree(); return window.bench.store.tree.get().conferences.length; }), 5);
  is('no line stays open without a network', await run(() => window.bench.store.online.get().on), false);
  await context.setOffline(false);
  await until('they leave when it returns', () => window.bench.store.online.get().waiting === 0);
  is('once each, in their order', [...drafts], ['d-0', 'd-1', 'd-2']);
  state.refuse = 'd-3'; is('a refusal comes back with its reason', [await send('d-3'), await run(() => window.bench.offline.waiting.get().length)], ['CLOSED', 0]);

  state.refuse = ''; ids.length = 0;
  is('the changed text leaves with its own id', [await run((d) => window.bench.offline.sendDraft(d).then((g) => g.state, (e) => e.code), { ...draft('d-3'), rev: 2, at: 2 }), ids], ['sent',
    ['PUT save-d-3-2', 'POST send-d-3-3']]);

  ids.length = 0;
  await run((d) => window.bench.offline.sendDraft(d, { saved: true }), { ...draft('d-6'), rev: 5 });
  is('a text that the board has already leaves with one question', ids, ['POST send-d-6-5']);

  // ── Chosen by the person, then a reload ──
  await run(() => window.bench.offline.workOffline(true)); is('« Work Offline » holds the messages', await send('d-4'), 'waiting');
  await page.waitForTimeout(300); is('and closes the lines', open.size, 0);
  await page.reload(); await ready();
  await run(async () => { const { store, offline } = window.bench; offline.startOffline(); await store.askHello(); await Promise.all([store.askDesk(), store.askTree()]); offline.rowOf(); });
  await until('the choice and the message are there after a reload', () => window.bench.store.online.get().chosen && window.bench.store.online.get().waiting === 1);
  await run(() => window.bench.offline.workOffline(false)); await until('the message leaves', () => window.bench.store.online.get().waiting === 0);
  is('still once each', [...drafts], ['d-0', 'd-1', 'd-2', 'd-3', 'd-6', 'd-4']);
  await run(() => window.bench.offline.workOffline(true)); await send('d-5');
  is('what waits for one member never passes to another', await run(async () => {
    const { store, offline } = window.bench, was = store.hello.get();
    store.hello.set({ ...was, me: { ...was.me, id: 'p_jonbell0000000000000000000000000' } });
    await new Promise((ok) => setTimeout(ok, 200));
    const other = offline.waiting.get().length;
    store.hello.set(was);
    return other;
  }), 0);
  // ── The session ends ──
  /** Somebody is here, a message is being written, and another tab left something of an older member. */
  const enter = async () => { state.who = ''; await run(async () => {
    const { store, offline, keepHeld } = window.bench;
    await store.askHello(); await Promise.all([store.askDesk(), store.askTree()]); offline.rowOf();
    const num = store.me().id; window.late = () => keepHeld(num, { id: 'd-9', at: 1, dirty: true, content: { body: 'Secret' }, attached: [] });
    window.late(); store.markUnread('c-harbour', 8);
    sessionStorage.setItem(`bbs.layout.${num}`, '{}'); localStorage.setItem('bbs.draft.p_jonbell0000000000000000000000000.d-1', 'Secret'); localStorage.setItem('bbs.look', 'stripes');
  }); };
  /** What still holds a number, after an autosave and a mark that come late. */
  const kept = () => run(async () => { window.late?.(); window.bench.store.markUnread('c-harbour', 9); await new Promise((ok) => setTimeout(ok, 300)); window.late?.();
    const bases = (await indexedDB.databases()).map((d) => d.name).filter((n) => n.startsWith('bbs-'));
    return [...[localStorage, sessionStorage].flatMap((box) => Object.keys(box).filter((k) => /p_|Secret/.test(k + box.getItem(k)))), ...bases]; });
  const over = (why, more = {}) => { line('/api/line', { say: 'over', why, ...more }); };
  const gone = (what) => until(what, () => !localStorage.getItem('bbs.me')), start = () => run(() => { window.bench.startLines(); });
  await enter(); is('while somebody is here, their draft stays, and nothing of an older member', (await kept()).map((k) => k.replace(/p_annawells0+/, 'ME')).sort(),
    ['bbs-ME', 'bbs.draft.ME.d-9', 'bbs.draft.p_jonbell0000000000000000000000000.d-1', 'bbs.layout.ME', 'bbs.marks.ME', 'bbs.me']);
  await run(async () => { const going = window.bench.offline.leaveDevice(); await null; window.late(); await going; });
  is('a sign-out leaves nothing on the device, whatever writes meanwhile', await kept(), []);
  is('but the look of this device', await run(() => localStorage.getItem('bbs.look')), 'stripes');
  await enter(); await start(); await page.waitForTimeout(600); over('signed-out'); await gone('a session ended elsewhere is over here');
  is('a session that somebody ended from another device leaves nothing', await kept(), []);
  // Every session is over: the board knows nobody any more, and the word of the line is the only one that holds the reason.
  await enter(); await page.waitForTimeout(600); state.who = 'none'; over('suspended', { suspended: { why: 'Secret', until: 9 } }); await gone('a suspension is heard');
  await until('its reason is there', () => window.bench.store.me()?.standing === 'suspended');
  const reason = () => run(() => { const m = window.bench.store.me(); return m && [m.standing, m.session, m.suspended]; });
  await run(() => window.bench.store.askHello()); is('a board that knows nobody leaves the reason on the page', await reason(), ['suspended', '', { why: 'Secret', until: 9 }]);
  is('a suspension leaves nothing', await kept(), []);
  await run(() => window.bench.offline.leaveDevice()); is('a sign-out lets the reason go', await reason(), null);
  await enter(); state.who = 'none'; await run(() => window.bench.store.askDesk().catch(() => undefined)); await gone('a 401 ends the session');
  is('a 401 of an open page leaves nothing', await kept(), []);
  await enter(); await context.setOffline(true); await until('the page sees the second cut', () => !window.bench.store.online.get().on);
  const cut = await kept(); await context.setOffline(false);
  is('whoever only loses the network keeps everything', cut.some((k) => k.startsWith('bbs.draft.p_annawells')) && cut.includes('bbs.me'), true);
  await enter(); await context.setOffline(true); await until('the page sees the third cut', () => !window.bench.store.online.get().on);
  is('a message waits', await send('d-7'), 'waiting');
  state.who = 'none'; await context.setOffline(false); await gone('the network returns, and the session is over');
  is('nothing stays, and the page knows how many messages were lost', [await kept(), await run(() => window.bench.store.lostWaiting())], [[], 1]);
  await enter(); is('the next session starts from nothing', await run(() => window.bench.store.lostWaiting()), 0);
  state.who = 'none'; await page.reload(); await ready(); await run(async () => { window.bench.offline.startOffline(); await window.bench.store.askHello(); });
  is('a page that opens after the end of the session forgets that member too', await kept(), []);
  // ── « Work Offline », then the page opens again ──
  const asked = [], again = async () => { await page.reload(); await ready(); asked.length = 0; await run(async () => {
    const { store, offline } = window.bench; offline.startOffline(); await store.askHello();
    await Promise.all([store.askDesk(), store.askTree()].map((p) => p.catch(() => undefined))); offline.rowOf(); window.bench.startLines(); }); };
  const here = () => run(() => { const { chosen, waiting } = window.bench.store.online.get(); return [chosen, waiting, localStorage.getItem('bbs.me') !== null]; });
  page.on('request', (r) => { const { pathname } = new URL(r.url()); if (/^.api.|release.json/.test(pathname)) asked.push(`${r.method()} ${pathname}`); });
  await enter(); await run(() => window.bench.offline.workOffline(true)); is('one message waits by choice', await send('d-8'), 'waiting');
  await again(); await page.waitForTimeout(3_000);
  is('a page that opens in « Work Offline » asks who is here once, and nothing else', [asked, open.size], [['GET /api/hello'], 0]);
  is('and keeps the choice, the message and the member', await here(), [true, 1, true]);
  await page.route('**/api/hello', (r) => r.abort()); await again(); await page.waitForTimeout(3_000);
  is('without an answer, nothing changes', [asked, await here()], [['GET /api/hello'], [true, 1, true]]);
  await page.unroute('**/api/hello'); state.who = 'none';
  await page.route('**/api/hello', async (r) => { await new Promise((ok) => setTimeout(ok, 6_000)); await r.continue(); }); await again();
  is('a slow answer does not hold the page', await here(), [true, 1, true]);
  await gone('and it still counts when it comes'); await page.unroute('**/api/hello');
  await enter(); await run(() => window.bench.offline.workOffline(true)); await send('d-8'); state.who = 'none'; await again();
  is('a session that ended meanwhile leaves nothing, in « Work Offline » too', [await kept(), await here()], [[], [false, 0, false]]);
  if (!faults.length) console.log('every control of the kit did what it says');
  return faults;
}
