// follows: proof
// 71 · The floating palette of Early.
// Red when: a tool does the act of its neighbour (« Reply » opens an empty message), the palette keeps no place (`keepPalette` in app/shell/layout.ts), or it stands on a phone.
import { conference, go, post, until, word } from './kit.mjs';
import { lending, marksLeft, near, wear } from './look.mjs';
import { byMenu, inMenus, openConference, postItem } from './play.mjs';
export const line = 71, place = 'live', needs = ['a', 'b'], letters = {}, makes = { b: 1 }, after = [2, 3], minutes = 4;
const TWELVE = ['compose', 'reply', 'mail', 'next', 'flag', 'search', 'history', 'directory', 'chat', 'files', 'board', 'help'];
/** What stands at the front of the board: the window, its title, the line under it and what its fields hold. */
const front = (seat) => seat.page.eval(() => { const w = document.querySelector('.window.active'), of = (css) => w?.querySelector(css)?.innerText.replace(/\s+/g, ' ').trim() ?? '';
  return { win: w?.dataset.win ?? null, title: of('.title'), under: of('.summary'), here: of('.answer-here'),
    fields: Object.fromEntries([...(w?.querySelectorAll('input[name]:not([type=hidden]), textarea[name]') ?? [])].map((e) => [e.name, e.value])) }; });
const there = (seat) => seat.page.eval(() => { const p = document.querySelector('#palette'); return !!p && p.getBoundingClientRect().width > 0; });
const early = (seat) => seat.page.eval(() => !!document.querySelector('#stage.early'));

export async function run(t) {
  const [a, b] = await t.people('a', 'b'), conf = await conference(b, word('Palette ')), rows = [await post(b, conf, word('One ')), await post(b, conf, word('Two '))], win = `conf-${conf.id}`,
    [one, two] = rows.map((row) => postItem(conf, row)), box = () => a.page.eval(() => { const r = document.querySelector('#palette').getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map(Math.round); });
  /** What each tool must do on a conference at the front, with its first message chosen and its second one unread. */
  const right = { compose: (x) => x.win === 'compose' && x.fields.subject === '', reply: (x) => x.win === 'conf' && x.here.startsWith(`Reply to ${rows[0].from.name}`), // under the message, beside the list
    next: (x) => x.win === 'post' && x.title.includes(rows[1].subject), history: (x) => x.win === 'history' && x.under.includes(rows[0].subject), flag: (x) => x.win === 'conf' && x.unread };
  await lending(a, async () => {
    await a.ask('PUT /api/desk/settings', {}, { remember: true });
    for (const look of ['stripes', 'office']) { await wear(a, look); t.must(!(await there(a)), `it is absent from ${look}`); }
    await wear(a, 'early'); await a.see('#palette'); await t.picture(a, 'palette');
    const tools = await a.page.eval(() =>
      [...document.querySelectorAll('#palette [data-go]')].map((e) => ({ go: e.dataset.go, name: e.getAttribute('aria-label') || e.innerText.trim() })));
    t.same(tools.map((x) => x.go), TWELVE, 'it holds its twelve commands, in their order');
    t.must(tools.every((x) => x.name.length > 2) && new Set(tools.map((x) => x.name)).size === 12, 'each one has a name of its own that is read aloud');
    /** One conference at the front, its first message chosen and read, its second one unread. Then the command, and what it did. */
    const effect = async (name, act) => {
      await a.tidy(); await openConference(a, conf); await marksLeft(a);
      await a.ask('POST /api/desk/marks', {}, { conference: conf.id, all: rows[1].n, unread: [rows[1].n] });
      await a.unread(one, false, { win }); await a.unread(two, true, { win }); await a.pick(one, { win }); await act();
      const good = right[name] ?? ((x) => x.win === name), now = async () => { const x = await front(a);
        return { ...x, unread: x.win === 'conf' && (await a.state(one, { win })).includes('unread') }; };
      const seen = await until(`the act of « ${name} »`, async () => { const x = await now(); return good(x) && x; }, a.short).catch(now);
      return [good(seen), { ...seen, under: null }, seen.under]; };
    for (const name of TWELVE) {
      const [good, mine, under] = await effect(name, () => a.click(`#palette ${go(name)}`));
      t.must(good, `« ${name} » acts on the conference at the front: ${mine.win} « ${mine.title} » ${under}`);
      const [, theirs] = await effect(name, async () => { t.must(await inMenus(a, name), `« ${name} » is in the menus too`); await byMenu(a, name); });
      t.same(mine, theirs, `« ${name} » does the same from the palette and from the menus`);
    }
    await a.tidy(); let was = await box(); const grip = await a.see('#palette .grip'); await a.page.drag(grip.spot, [grip.spot[0] - 180, grip.spot[1] + 90]);
    let now = await box(); t.must(now[0] < was[0] && now[1] > was[1], 'it moves with the mouse'); was = now;
    await a.page.eval(() => document.querySelector('#palette .grip').focus()); for (let i = 0; i < 4; i++) await a.key('ArrowLeft'); await a.key('ArrowDown'); now = await box();
    t.must(now[0] < was[0] && now[1] > was[1], 'and with the keyboard');
    await a.reload(); await a.see('#palette'); t.must(near(await box(), now, 2), 'it is back in its place after a reload, even at once');
    for (const [to, edge] of [[[5000, 5000], 'the bottom at the right'], [[-5000, -5000], 'the top at the left']]) {
      const far = await a.see('#palette .grip'); await a.page.drag(far.spot, to); const [x, y, w, h] = await box(), [W, H] = await a.page.eval(() => [innerWidth, innerHeight]);
      t.must(x >= 0 && y >= 0 && x + w <= W + 1 && y + h <= H + 1, `it never leaves the board, pulled to ${edge}`); }
    // A phone of the same member, in the same look
    const phone = await t.visitor('phone'), cookies = await a.page.cookies(); await phone.page.raw.context().addCookies(cookies); await phone.goto('/'); await phone.inside();
    await until('the look of the phone', () => early(phone)); t.must(!(await there(phone)), 'it is absent from a phone'); await t.picture(phone, 'phone');
    await phone.page.raw.context().clearCookies();
    // The pages before the sign-in, on a computer whose last look was Early
    const v = await t.visitor(); await v.goto('/'); await v.page.eval(() => localStorage.setItem('bbs.look', 'early')); await v.goto('/'); await v.window('splash');
    t.must(await early(v) && !(await there(v)), 'and from the splash of Early'); await v.press('login'); await v.window('login'); await t.picture(v, 'sign-in');
    t.must(!(await there(v)), 'and from the sign-in'); await v.page.eval(() => localStorage.removeItem('bbs.look'));
  });
  return 'twelve commands, each one like its line in the menus, on a palette that stays on the board';
}
