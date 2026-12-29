// follows: proof
// Every line of every menu in one window: each line that is not shown as unavailable is pressed, and what it changed is written.
// It works in the page itself, as the press of somebody who uses no mouse, because a run presses some two thousand lines. Script 72 presses with the mouse and with the keyboard.
// What the board only says (« … is not available here ») is no act, a call that the server refuses is none either, and the places of the windows are kept a moment later by themselves.
// Three commands walk from one message to the next. At the end of their way, the act is the sentence that says so, and `ends` holds it. Scripts 10, 11 and 41 walk the way itself.
// The focus goes back to its place after each command, so a change of the focus alone is no act. « Go to the Menus » is the one command that moves it, and it is read by itself.

/** Runs before the page opens: what leaves the page without a change on the screen. The clipboard, the printer, a file and each call to the server. */
export const listen = () => {
  const acts = window.acts = [], call = window.fetch, press = HTMLElement.prototype.click;
  window.calls = 0; window.fetch = async (to, how) => { window.calls += 1; try { const r = await call(to, how);
    acts.push([how?.method ?? to.method ?? 'GET', new URL(to.url ?? to, location.href).pathname, r.status]); return r; } finally { window.calls -= 1; } };
  HTMLElement.prototype.click = function click() { const kind = this.matches('input[type=file]') ? 'choose a file' : this.matches('a[download]') ? 'download' : null;
    if (kind) acts.push([kind, this.download ?? '', 200]); else press.call(this); };
  window.print = () => { acts.push(['print', '', 200]); };
  if (navigator.clipboard) navigator.clipboard.writeText = async (text) => { acts.push(['clipboard', text.slice(0, 40), text ? 200 : 400]); };
};

/** Runs in the page. It ends when every line is done, or when the window must be opened again: a command took it, or changed what it shows. */
const inPage = async ({ kind, own, hash, chosen, done, last, opens, ends, also, skip, only, most }) => {
  const pause = (ms) => new Promise((go) => { setTimeout(go, ms); }), all = (css, from = document) => [...from.querySelectorAll(css)];
  // The windows that were open come back on a new page: of two conferences, ours is the one that was asked.
  const ours = () => document.getElementById(own) ?? document.getElementById(`w-${kind}`);
  const front = () => document.querySelector('dialog[open] .window') ?? document.querySelector('.window.active');
  const key = (name) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const words = (w) => all('[role=alert]', w).reduce((text, no) => text.replace(no.innerText, ''), [...w.children].filter((e) => !e.matches('.status')).map((e) => e.innerText).join('\n')).replace(/\d+:\d\d(:\d\d)?/g, '#').replace(/\d+ (min|s)\b/g, '#');
  const who = (e) => (!e || e === document.body ? '' : [e.tagName, e.id, e.name, e.dataset.go, e.dataset.item, e.dataset.menu].join(' ')), field = (e) => (e && 'selectionStart' in e ?
    [e.selectionStart, e.selectionEnd] : null);
  /** All that a person could see change, but the sentences of the board: the places, the words, the states, the focus, the chosen text, what the device keeps. */
  const sight = () => ({ windows: all('.window').map((w) => [w.id, w.className, w.style.cssText]), words: all('.window').map(words),
    states: all('[data-state], [aria-checked], [aria-pressed], [aria-selected], .selected, input, select, textarea').map((e) =>
      [e.dataset.state, e.ariaChecked, e.ariaPressed, e.ariaSelected, e.className, e.value, e.checked]),
    focus: who(document.activeElement), chosen: [getSelection().toString(), field(document.activeElement)], kept: JSON.stringify(localStorage) });
  const changed = (was, now) => Object.keys(was).filter((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k]));
  /** Nothing moves, and the board has answered: a letter that the last command asked for would come over the next one. */
  const calm = async () => { let was = JSON.stringify(sight());
    for (let i = 0, still = 0; i < 80 && still < 2; i++) { await pause(30);
      const now = JSON.stringify(sight()); still = now === was && !window.calls && !document.querySelector('[aria-busy=true]') ? still + 1 : 0; was = now; } };
  /** Our window is whole and at the front, beside the Desktop alone, with its row chosen. */
  const home = async () => {
    if (document.querySelector('.window:is(.moving, .sizing)')) key('Escape'); // a window that the arrows move goes back
    for (let i = 0; i < 20; i++, await pause(25)) {
      const question = document.querySelector('dialog[open]'), over = all('#stage .window:not(dialog .window)').filter((w) => !['w-desktop', 'w-splash'].includes(w.id) && w !== ours());
      if (question) { const keep = question.querySelector('[data-go=keep]'); if (keep) keep.click(); else question.dispatchEvent(new Event('cancel', { cancelable: true })); continue; }
      if (over.length) { over.at(-1).querySelector('.title [data-go=close]')?.click(); continue; }
      const w = ours(), back = w?.matches('.shaded') ? 'shade' : w?.matches('.zoomed') ? 'zoom' : null; if (back) { w.querySelector(`.title [data-go=${back}]`).click(); continue; }
      if (!w || !w.matches('.active')) { if (!hash) return false; location.hash = hash; await pause(75); continue; }
      const row = chosen === true ? w.querySelector('.content [data-item]') : chosen ? w.querySelector(`[data-item="${chosen}"]`) : null;
      if (chosen && !row) { if (w.matches('[aria-busy]')) continue; return false; }
      if (row && !row.matches('.selected, [aria-selected=true]')) row.dispatchEvent(new CustomEvent('choose', { bubbles: true }));
      return true;
    }
    return false;
  };
  const lines = () => {
    const got = all('[data-menu]').flatMap((head) => { head.click();
      const rows = all('#menu .cmd').map((l) => ({ menu: head.dataset.menu, go: l.dataset.go, name: l.innerText.trim(), off: l.ariaDisabled === 'true' })); key('Escape'); return rows; });
    if (document.activeElement?.dataset.menu) key('Escape'); // the focus goes back where it was
    return got; };
  const press = (line) => { document.querySelector(`[data-menu="${line.menu}"]`).click(); document.querySelector(`#menu .cmd[data-go="${line.go}"]`).click(); };
  /** What must be true before, for a command that would find its work already done. */
  const ready = { today: () => ours().querySelector('[data-go=prev]').click(), 'restore-positions': () => press({ menu: all('[data-menu=Window]').length ? 'Window' : 'View', go: 'stack' }),
    undo: () => ours().querySelector('textarea').focus() };
  /** The commands whose act is known exactly. No other change stands for it. */
  const exact = { menus: () => !!document.activeElement?.dataset.menu }, aloud = document.getElementById('say');
  const told = () => ours()?.querySelector('.status')?.textContent ?? '';
  /** The commands whose window has another name than theirs. */
  const named = { 'make-home': 'home-new', 'open-home': 'home', 'edit-home': 'home-edit', 'edit-this-home': 'home-edit', 'edit-board': 'board-edit' };
  let late = 0; const report = [], end = (again, none = false) => ({ report, done, again, none, lines: again ? [] : lines(), refused: window.acts.filter((a) => a[2] >= 400),
    wrote: window.acts.filter(([how, path]) => /^(POST|PUT|PATCH|DELETE)$/.test(how) && !['/api/desk/layout', '/api/desk/marks'].includes(path)) });
  if (chosen === true) { await calm(); if (ours() && !ours().querySelector('.content [data-item]')) return end(false, true); } // a window with no row gives nothing to choose
  for (;;) {
    if (!(await home())) return end(true);
    if (kind === 'compose' && !done.includes('undo')) { ours().querySelector('textarea').focus(); document.execCommand('insertText', false, ' more'); }
    await calm(); if (front() !== ours() && late++ < 20) continue; // an invitation can come in front meanwhile
    const open = lines().filter((l) => !l.off && !done.includes(l.go) && !skip.includes(l.go) && (!only || only.includes(l.go))),
      line = open.sort((x, y) => last.indexOf(x.go) - last.indexOf(y.go))[0];
    if (!line) return end(false);
    if (ready[line.go]) { ready[line.go](); await calm(); }
    const was = sight(), from = window.acts.length, right = [line.go, named[line.go], ...also], before = told(); // MailBox in MailBox is right
    // A window that stood at the front before the press is an answer only when the board says that it is open. `ends`: a sentence that the command says when nothing is left to do.
    const stood = front(), came = () => right.includes(front()?.dataset.win) && (front() !== stood || /is open\.$/.test(aloud.textContent)); aloud.textContent = '';
    const says = () => ends[line.go]?.some((one) => (told() === one && told() !== before) || aloud.textContent.includes(one));
    sessionStorage.setItem('pressed', line.go); press(line); let now = [], sent = [], good = false;
    for (const late = performance.now() + most; !good && performance.now() < late;) {
      await pause(20); now = changed(was, sight()); sent = window.acts.slice(from).filter((a) => a[0] !== 'GET' && a[1] !== '/api/desk/layout');
      good = exact[line.go] ? exact[line.go]() : says() || came() || (!opens.includes(line.go) && (now.some((what) => what !== 'focus') || sent.some((a) => a[2] < 400)));
    }
    report.push({ ...line, good, changed: now, sent, front: front()?.dataset.win ?? null, said: document.querySelector('#say')?.textContent ?? '' }); done.push(line.go);
    if (last.includes(line.go)) return end(true);
  }
};

/** Presses every line that acts in one window. `open`: brings a new page, with everything back in its place, and gives what the window opens with: { given, chosen }.
 *  `chosen`: a row of it, or true for its first one. With no `given`, `open` brings the window too. `also`: a window that is always a right answer, as the sign-in for a visitor.
 *  `only`: the commands to press, and all of them without it.
 *  It gives a report of each press, what the page wrote on the board, and all the lines of the menus as they were at the end. */
export async function pressAll(seat, { kind, open, done = [], last, opens, ends, also = [], skip, only = null, most }) {
  const report = [], refused = [], wrote = []; let lines = [], stuck = true, none = false;
  for (let i = 0; i < 30; i++) {
    const { given, chosen = null } = await open(), hash = given ? `${new URLSearchParams({ open: kind, ...given })}` : null;
    if (hash) await seat.page.eval((to) => { location.hash = to; }, hash);
    const own = `w-${kind}-${given?.id ?? ''}`.replace(/[^\w-]/g, '_'); await seat.see(`:is(#w-${kind}, #${own}):not([aria-busy])`, { ms: seat.long });
    const got = await seat.page.eval(inPage, { kind, own, hash, chosen, done, last, opens, ends, also, skip, only, most }).catch(async (e) => {
      await new Promise((go) => { setTimeout(go, 3000); }); // a command that starts the page again is named
      throw new Error(`« ${await seat.page.eval(() => sessionStorage.getItem('pressed')).catch(() => '?')} » in « ${kind} » took the page away: ${e.message.split('\n')[0]}`); });
    report.push(...got.report); refused.push(...got.refused); wrote.push(...got.wrote); done = got.done; lines = got.lines; none = got.none; stuck = got.again && !got.report.length;
    if (!got.again || stuck) break;
  }
  return { report, lines, refused, wrote, done, stuck, none };
}
