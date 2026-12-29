// follows: proof
// 43 · Lines 7 to 11 with the keyboard alone, and what a screen reader receives at each step.
// Red when: a row says no more whether it is chosen (`aria-selected` in `mark`, workers/bbs/app/kit/lists.ts), a window that closes forgets where the person came from (`o.from` in `drop`,
// workers/bbs/app/shell/windows.ts), or the page keeps a key that has Ctrl (the first condition of `keyed`, workers/bbs/app/shell/keys.ts).
import { INVENTED, conference, field, go, item, letter, noted, post, room, talk, until, word } from './kit.mjs';
import { postItem } from './play.mjs';
import { announced, stateless, unnamed } from './screens.mjs';
export const line = 43, place = 'live', needs = ['a', 'b'], letters = { a: 1 }, makes = { a: 3, b: 1 }, after = [2, 3, 7, 8, 9, 10, 11], minutes = 1.1;
/** Runs in the page: where the focus stands in the document, and the two arrows that go toward a thing of the same list, tools or tree. From far down a long list, Home comes first. */
const toward = (css) => {
  const from = document.activeElement, group = from?.closest('[role=listbox],[role=grid],[role=tree],[role=toolbar],[role=tablist],[role=menubar],[role=radiogroup]'),
    to = group && [...group.querySelectorAll(css)].find((e) => e.getClientRects().length), at = [...document.querySelectorAll('*')].indexOf(from);
  if (!to) return { at, ways: null };
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), down = b.top - a.top, first = group.querySelector('[data-item]')?.getBoundingClientRect().top;
  if (first !== undefined && b.top < first && a.top > first + 4 * a.height) return { at, ways: ['Home', 'ArrowUp'] };
  return { at, ways: Math.abs(down) > a.height / 2 ? (down > 0 ? ['ArrowDown', 'ArrowRight'] : ['ArrowUp', 'ArrowLeft']) : b.left > a.left ? ['ArrowRight', 'ArrowDown'] : ['ArrowLeft', 'ArrowUp'] };
};
/** Runs in the page: the keys of a browser that the page keeps for itself, pressed where the focus is. The last one is a key of the page in a list, and shows that this can see.
 *  A key with Ctrl closes a menu that is open and stays with the browser. Its heading opens it again, so that each key is pressed in an open menu. */
const stolen = ([own, ...keys]) => {
  const menu = document.getElementById('menu'), heading = menu.hidden ? null : document.querySelector('#menubar [aria-expanded=true]'), out = [];
  const down = (key, more = {}) => !(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
  const press = (key, more) => { if (heading && menu.hidden) { heading.focus(); down('Enter'); } return down(key, more); };
  for (const [how, names] of keys) for (const key of names) if (press(key, Object.fromEntries(how.map((k) => [`${k}Key`, true])))) out.push([...how, key].join(' '));
  return { out, sees: own ? press(own, {}) : true };
};
const BROWSER = [[['ctrl'], [...'tnwrlfdhpsjkuoegacxv0123456789+-=', 'Tab', 'PageUp', 'PageDown', 'F4', 'F5']], [['meta'], [...'tnwrlfdhpsacxv019+-=', 'ArrowLeft', 'ArrowRight']],
  [['ctrl', 'shift'], [...'TNWRIJC', 'Tab', 'Delete']], [['alt'], ['ArrowLeft', 'ArrowRight', 'Home', 'F4', 'd', 'f', 'e']], [[], ['F1', 'F3', 'F5', 'F6', 'F7', 'F11', 'F12']]];
/** One person with no mouse. It moves with Tab, the arrows, Enter and Escape, and it counts what has no name, no role or no state. */
class Keys {
  steps = 0; faults = new Set(); from = {};
  constructor(t, seat) { this.t = t; this.seat = seat; }
  on(css) { return this.seat.page.eval((c) => !!document.activeElement?.matches(c), css); }
  async heard() {
    this.steps += 1; const tree = await this.seat.tree(), { name, tag, win } = await this.seat.focus(), note = (what, all) => all.forEach((l) => this.faults.add(`${what} in ${win}: ${l.slice(0, 90)}`));
    note('no name', unnamed(tree)); note('no state', stateless(tree)); const here = tree.split('\n').findLast((l) => /\[[^\]]*\bfocused\b/.test(l))?.trim() ?? '';
    if (tag !== 'BODY' && !name) note('the focus has no name', [`${win} ${tag}`]);
    if (tag !== 'BODY' && (!here || /^(generic|none|StaticText|image|RootWebArea)\b/.test(here))) note('the focus has no role', [`${win} ${tag} ${here}`]);
  }
  /** Goes to a thing as a person does: Tab from one group to the next, and the arrows inside a list, the tools or a tree. */
  async to(css) {
    await this.seat.see(css); let last = -1, tried = 0;
    for (let i = 0; i < 160; i++) {
      if (await this.on(css)) { await this.heard(); return; }
      const { at, ways } = await this.seat.page.eval(toward, css); tried = at === last ? tried + 1 : 0; last = at;
      if (ways?.[tried]) await this.seat.key(ways[tried]); else { await this.seat.key('Tab'); last = -1; }
    }
    this.t.must(false, `the keyboard reaches ${css}`);
  }
  /** What has the focus, in words that stay the same when the page draws it again. */
  async here() { const { win, item: row, go: act, name } = await this.seat.focus(); return [win, row ?? act ?? name].join(' · '); }
  /** A window that opens takes the focus, and its place is read. */
  async enters(win) {
    await this.seat.window(win); const short = win.replace(/-[0-9a-z]{6,}$/, ''); await until(`the focus in « ${short} »`, async () => (await this.seat.focus()).win === win, this.seat.short);
    this.t.must(true, `the focus enters « ${short} » when it opens`); await this.heard();
  }
  /** Escape closes it, and the focus returns to what opened it. */
  async leaves(win) {
    await this.seat.key('Escape'); await this.seat.shut(win); const short = win.replace(/-[0-9a-z]{6,}$/, '');
    this.t.same(await this.here(), this.from[win], `the focus returns to what opened « ${short} » when it closes`);
  }
  async open(id, win) { await this.to(item(id)); this.from[win] = await this.here(); await this.seat.key('Enter'); if (win) await this.enters(win); }
  /** In a list a letter finds a row, and in a field it is written. The person goes back to a control before a letter that does something. */
  async out() {
    for (let i = 0; i < 12 && await this.on(':is([role=listbox],[role=grid],[role=tree]) *, input, textarea, select'); i++) await this.seat.key('Shift+Tab');
    return this.here();
  }
  /** One letter alone does a command. */
  async letter(key, win) { const from = await this.out(); if (win) this.from[win] = from; await this.seat.key(key); if (win) await this.enters(win); return from; }
  /** A command of a menu: the key A goes to the menus, then the arrows. */
  async menus() { const from = await this.letter('a'); this.t.same(await this.on('[data-menu]'), true, 'the key A goes to the menus'); return from; }
  async command(name, win) {
    const from = await this.menus(); if (win) this.from[win] = from; await this.seat.key('Enter');
    for (let menus = 0; menus < 9; menus++) {
      for (let i = 0; i < 30; i++) {
        if (await this.on(`#menu ${go(name)}`)) { await this.heard(); this.t.same(await this.on('[aria-disabled=true]'), false, `« ${name} » can act`); await this.seat.key('Enter');
          if (win) await this.enters(win); return; }
        await this.seat.key('ArrowDown'); }
      await this.seat.key('ArrowRight'); // in an open menu, this arrow opens the next one
    }
    this.t.must(false, `the keyboard finds « ${name} » in the menus`);
  }
  /** The letter of the sign-in, asked from the card with no mouse. */
  async askLink() {
    const { seat } = this, { since } = await seat.letters.turn(seat.email, async () => {
      if (!(await seat.all('#w-login')).length) { await this.to(`#w-splash ${go('login')}`); await seat.key('Enter'); await seat.window('login'); }
      const heard = seat.hear('/sign-in/ask'); await this.fill('email', seat.email, 'login'); await seat.key('Enter'); await seat.window('sent', { ms: seat.long });
      return (await heard)?.json;
    });
    return seat.letters.receive(seat.email, { since });
  }
  async fill(name, text, win) { await this.to(`#w-${win} ${field(name)}`); await this.seat.key('Control+A'); await this.seat.page.type(null, text); }
  /** Chooses a row or an icon, and opens nothing: the space bar. */
  async choose(id, win) { await this.to(`${win === 'ground' ? '#ground' : `#w-${win}`} ${item(id)}`); await this.seat.key('Space'); }
  /** The keys of the browser stay with the browser. `own`: a key that the page does keep here. */
  async free(where, own = null) {
    const { out, sees } = await this.seat.page.eval(stolen, [own, ...BROWSER]); this.t.same([out, sees], [[], true], `no key of the browser is stolen ${where}`);
  }
  /** The line of the tree for the row of this title, and not the one that answers it. */
  async row(title) { return (await this.seat.tree()).split('\n').find((l) => /^\s*row "/.test(l) && l.includes(title) && !l.includes(`Re: ${title}`))?.trim() ?? ''; }
}
export async function run(t) {
  const [a, b] = await t.people('a', 'b'), k = new Keys(t, a), conf = await conference(b, word('Keys ')), title = word('Bell '), said = ['one ', 'two ', 'three '].map((s) => word(s)),
    rows = [await post(b, conf, title, said[0]), await post(b, conf, word('Rope '), said[1])],
    answer = await post(b, conf, `Re: ${title}`, said[2], { parent: { kind: 'post', conference: conf.id, n: rows[0].n } });
  const win = `conf-${conf.id}`, mark = word(''), mails = ['Mast', 'Zenith', 'Anchor'].map((s) => `${s} ${mark}`); for (const s of mails) await letter(b, [a], s);
  for (const act of ['click', 'dblclick', 'down']) a.page.raw.mouse[act] = () => { throw new Error('the mouse is not allowed in this line'); };
  // 7: a shortcut made, used and removed
  await k.open('desk:board', 'board'); await k.leaves('board'); await k.open('desk:board', 'board'); await k.choose(`conf:${conf.id}`, 'board'); await k.command(INVENTED.shortcut);
  const cut = await until('the shortcut', async () => (await a.ask('GET /api/desk')).shortcuts.find((s) => s.target === conf.id)); await k.open(`shortcut:${cut.id}`, win);
  await k.leaves(win); await k.open(`shortcut:${cut.id}`, win); t.must(true, 'line 7: the shortcut is made and opened'); await t.picture(a, 'shortcut');
  // 9 and 10: the reading clears the flag, and Next in Thread
  await a.see(item(postItem(conf, rows[0])), { win }); t.must(/^row "Unread, /.test(await k.row(title)), 'line 9: a screen reader hears « Unread » first');
  await k.open(postItem(conf, rows[0]), 'post');
  await a.unread(postItem(conf, rows[0]), false, { win }); await a.unread(`shortcut:${cut.id}`, true, { win: 'ground' }); t.must(true, 'line 9: a post is opened, and its flag clears');
  await k.leaves('post'); t.must(/^row "(?!Unread)/.test(await k.row(title)), 'and « Unread » is not said any more'); await k.open(postItem(conf, rows[0]), 'post');
  await k.command('next-thread'); await a.see('', { win: 'post', text: `Re: ${title}` }); await a.unread(postItem(conf, answer), false, { win });
  t.must(true, 'line 10: Next in Thread'); await k.letter('p'); await a.see('', { win: 'post', text: said[0] }); await k.letter('t'); await a.see('', { win: 'post', text: said[2] });
  t.must(true, 'line 10: the letters P and T go back and forward in the thread'); await a.key('Escape'); await a.shut('post');
  t.same((await a.focus()).item?.split(':')[0], 'post', 'the focus comes back to the list when the message closes'); await k.free('in a list', 'ArrowDown');
  await k.to(`#w-desktop ${item('desk:mail')}`); await k.free('among the icons', 'ArrowRight');
  // 11: the flag, Next Unread, History, Mark all read
  await k.choose(postItem(conf, rows[0]), win); t.must(/\[(?!.*not selected).*\bselected\b.*\]/.test(await k.row(title)), 'a screen reader hears that the row is chosen');
  await k.command('flag'); await a.unread(postItem(conf, rows[0]), true, { win });
  const held = await k.menus(); await a.key('Enter'); await k.free('in an open menu', 'ArrowDown'); await a.key('Escape');
  t.same([await k.here(), await a.page.eval(() => document.getElementById('menu').hidden)], [held, true], 'one Escape closes the menu, and the focus is back where A was');
  await k.command('history', 'history'); await a.see('', { win: 'history', text: a.name }); t.must(true, 'line 11: History keeps the first reading'); await k.leaves('history');
  await k.command('next', 'post'); await k.free('in a message'); const flags = (n, what) => until(what, async () => (await a.all('[data-state~="unread"]', { win, every: true })).length === n);
  await flags(1, 'one post still unread'); await k.letter('k'); await flags(2, 'the flag that the letter K gives back'); await k.leaves('post'); await k.letter('u', 'post');
  await flags(1, 'the flag that the letter U takes away'); await a.key('Escape'); await a.shut('post');
  t.must(true, 'line 11: the letter K gives the flag back, and U opens the next unread post'); await k.choose(postItem(conf, rows[0]), win); await k.letter('o', 'post');
  // A message is read once its words are on the screen, so A waits for them before the window closes.
  await a.see('', { win: 'post', text: said[0] }); await a.unread(postItem(conf, rows[0]), false, { win }); await k.leaves('post');
  const from = await k.letter('n'), sheet = await until('a new message', async () => (await a.open_()).find((w) => w.startsWith('compose'))); k.from[sheet] = from; await k.enters(sheet);
  await k.leaves(sheet); t.must(true, 'the letter O opens what is chosen, and N a new message');
  await k.choose(postItem(conf, rows[0]), win); await k.command('flag'); await a.unread(postItem(conf, rows[0]), true, { win }); await k.command('read-all'); await a.gone('[data-state~="unread"]', { win });
  t.must(true, 'line 11: Next Unread opens a post, and Mark all read clears the flags'); await k.choose(`shortcut:${cut.id}`, 'ground'); await k.command(INVENTED.unshortcut);
  await a.gone(item(`shortcut:${cut.id}`)); t.must(true, 'line 7: the shortcut is removed');
  // 8: a conference, a second one inside it, and a private one
  const outer = await make(k, word('Typed ')), inner = await make(k, word('Within '), { inside: outer }), closed = await make(k, word('Private '), { hidden: true });
  t.same(inner.parent, outer.id, 'line 8: a conference is made, and a second one inside it');
  const seen = (await b.ask('GET /api/desk/board')).conferences.map((c) => c.id);
  t.same([outer, inner, closed].map((c) => seen.includes(c.id)), [true, true, false], 'line 8: B sees the first two, and not the private one');
  await k.command('board', 'board'); await k.to(`#w-board ${item(`conf:${outer.id}`)}`); await a.key('Space'); await k.command('about', 'about');
  await a.see('', { win: 'about', text: 'Made with the keyboard.' }); t.must(true, 'line 8: About is read'); await k.leaves('about');
  await windows(t, k, mails);
  // news, without moving the focus
  const still = await a.focus(), subject = word('News '); await letter(b, [a], subject); await until('the news of the letter', async () => announced(await a.tree(), subject), a.short);
  t.same(await a.focus(), still, 'a new letter is announced and the focus stays'); const r = await room(b, word('Heard ')); await k.command('chat', 'chat');
  await k.open(`room:${r.id}`, `room-${r.id}`); await until('the field of the room', async () => (await a.focus()).tag === 'INPUT', a.short); await k.free('in the field of a room');
  const talks = await a.focus(), text = word('good evening '); await talk(b, r.id, text);
  await until('the line of talk', async () => announced(await a.tree(), text), a.short); t.same(await a.focus(), talks, 'a line of talk is announced and the focus stays');
  // the flag of line 11 after a sign-out
  await k.command('board', 'board'); await k.open(`conf:${conf.id}`, win); await k.choose(postItem(conf, rows[1]), win); await k.command('flag');
  await a.unread(postItem(conf, rows[1]), true, { win });
  await k.command('sign-out'); await a.see('#w-login, #w-splash'); t.must(true, 'line 11: A signs out with the keyboard'); const link = await k.askLink();
  await a.goto(link.link); await a.window('desktop', { ms: a.long }); await k.command('board'); await a.window('board'); await k.open(`conf:${conf.id}`, win);
  await a.unread(postItem(conf, rows[1]), true, { win }); t.must(true, 'line 11: A returns with the keyboard, and the flag is back');
  t.same([...k.faults], [], `everything has its name, its role and its state, at each of the ${k.steps} steps`);
  return `${k.steps} steps with the keyboard alone, each one read in the tree of the browser`;
}
/** A window moves, takes another size and sorts its rows, and nothing is dragged. */
async function windows(t, k, mails) {
  const { seat: a } = k, box = async () => (await a.window('mail')).box.map(Math.round), step = async (command, key) => {
    await k.command(command); for (let i = 0; i < 4; i++) await a.key(key); await a.key('Enter'); return box(); };
  await k.command('mail', 'mail'); const was = await box(), left = was[0] > 60, moved = await step('move-window', left ? 'ArrowLeft' : 'ArrowRight'), sized = await step('size-window', 'ArrowUp');
  t.same([Math.abs(moved[0] - was[0]), sized[3] - moved[3]], [40, -40], 'a window moves by 40 points with four arrows, and gets 40 points smaller with four others');
  const order = async () => (await a.all('[data-item^="letter:"]', { win: 'mail', every: true })).map((h) => mails.findIndex((s) => h.label.includes(s))).filter((n) => n >= 0),
    way = () => a.page.eval(() => document.querySelector('#w-mail [data-sort="subject"]')?.getAttribute('aria-sort') ?? null);
  for (const [said, wanted] of [['ascending', [2, 0, 1]], ['descending', [1, 0, 2]]]) {
    await k.to('#w-mail [data-sort="subject"] button'); await a.key('Enter'); await until(`the head says ${said}`, async () => (await way()) === said);
    // A MailBox that is longer than a page gives its next rows to the key End.
    await until(`the ${said} order`, async () => { const now = await order(); if (now.length < wanted.length) { await k.to('#w-mail [data-item]'); await a.key('End'); }
      return String(now) === String(wanted); }, 4 * a.long);
    t.same(await way(), said, `the subjects are in ${said} order, and the head of the column says it`); }
}
/** Makes a conference with the keyboard, at the first level or inside another one. */
async function make(k, name, { inside, hidden } = {}) {
  const { seat } = k, win = 'new-conference'; await k.command('board', 'board'); if (inside) await k.open(`conf:${inside.id}`, `conf-${inside.id}`);
  await k.command(win, win); if (hidden) { await k.leaves(win); await k.command(win, win); await k.free('in a field'); }
  await k.fill('name', name, win); await k.fill('about', 'Made with the keyboard.', win);
  if (hidden) { await k.to(`#w-${win} ${field('hidden')}`); await seat.key('Space'); }
  await k.to(`#w-${win} .default`); await seat.key('Enter'); await seat.shut(win, { ms: seat.long });
  // The tree of the board never names a private one: its place is on the desk of who has it.
  const made = await until(`« ${name} »`, async () => {
    if (!hidden) return (await seat.ask('GET /api/desk/board')).conferences.find((c) => c.name === name);
    const mine = (await seat.ask('GET /api/desk')).seats.find((c) => c.name === name); return mine && { id: mine.conference, parent: mine.parent }; });
  noted(seat, made.id); return made;
}
