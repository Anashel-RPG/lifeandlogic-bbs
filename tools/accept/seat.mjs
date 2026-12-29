// follows: simple, proof
// One person at one device: what they see, press and type, in the words of names.mjs. The browser itself is opened by kit.mjs.
import { ask, wait } from './ask.mjs';
import { INVENTED, MAIN, field, go, item } from './names.mjs';

export class Fault extends Error {}
/** How long a step waits when the script gives no time. ACCEPT.md names neither of the two: a time that it names is written in the script of its line. */
const SHORT = 8000, LONG = 15_000;
/** The windows of a person who is not in yet. */
const OUTSIDE = '#w-splash, #w-login, #w-sent, #w-join';

/** Runs in the page. It finds what a person can see, and the point where a finger or a mouse would reach it. */
/** « ground » in the place of a window is the background behind them all, where the shortcuts stand. */
const inPage = ({ css, win, text, exact, every, top }) => {
  const several = [...document.querySelectorAll(`.window[data-win="${win}"]`)]; // compose-<draft>: the front one, or the last
  const root = win === 'ground' ? document.getElementById('ground') : win ? document.getElementById(`w-${win}`) ?? several.find((w) => w.classList.contains('active')) ?? several.at(-1) : document.documentElement;
  if (!root) return { missing: `the window « ${win} »`, hits: [] };
  const flat = (s) => (s ?? '').replace(/\s+/g, ' ').trim(), words = (e) => flat(typeof e.value === 'string' && e.tagName !== 'BUTTON' ? e.value : e.innerText);
  const shown = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  const fits = (e) => !text || (exact ? words(e) === text : words(e).toLowerCase().includes(text.toLowerCase()));
  const found = (css ? [...root.querySelectorAll(css)] : [root]).filter((e) => (every || shown(e)) && fits(e));
  // The same tool stands in several windows. A person presses the one of the window at the front.
  if (top) found.sort((a, b) => Number(!a.closest('.window.active')) - Number(!b.closest('.window.active')));
  // One thing can stand twice in a window, as an icon and as a row. The first one comes into view, and nothing scrolls after it is measured.
  if (!every) (found.find((e) => !e.disabled) ?? found[0])?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // Where a person presses to bring a covered window to the front: the middle of its title, or an edge of it that still shows.
  const fronts = new Map(), frontOf = (box) => {
    if (!box || fronts.has(box)) return fronts.get(box) ?? null;
    const t = box.querySelector('.title b, .title')?.getBoundingClientRect(), r = box.getBoundingClientRect(), along = Array.from({ length: 24 }, (_, i) => (i + 0.5) / 24);
    const bare = ([x, y]) => { const at = document.elementFromPoint(x, y); return !!at && at.closest('.window') === box && !at.closest('button, a, input, select, textarea, [data-item]'); };
    const spot = [...(t ? [[t.left + t.width / 2, t.top + t.height / 2]] : []), ...along.flatMap((k) => [[r.left + 2, r.top + r.height * k], [r.right - 2, r.top + r.height * k],
      [r.left + r.width * k, r.top + 2], [r.left + r.width * k, r.bottom - 2]])].find(bare) ?? null;
    fronts.set(box, spot); return spot;
  };
  return { hits: found.map((e) => {
    const r = e.getBoundingClientRect(),
      own = (x, y) => { const at = document.elementFromPoint(x, y); return at && (at === e || e.contains(at) || at.contains(e) && at.tagName === 'LABEL'); };
    const spots = [[0.5, 0.5], [0.5, 0.2], [0.2, 0.5], [0.8, 0.5], [0.1, 0.1], [0.9, 0.9]].map(([a, b]) => [r.left + r.width * a, r.top + r.height * b]);
    const box = e.closest('.window'), spot = spots.find(([x, y]) => own(x, y)) ?? null, over = spot ? null : document.elementFromPoint(...spots[0]);
    return { text: words(e), state: (e.dataset.state ?? '').split(' ').filter(Boolean), item: e.dataset.item ?? null,
      disabled: !!e.disabled || e.getAttribute('aria-disabled') === 'true', checked: !!e.checked || e.getAttribute('aria-checked') === 'true',
      label: e.getAttribute('aria-label') ?? '', tag: e.tagName, win: box ? box.id.slice(2).replace(/^(compose|picture|movie|sound|text)-.*/, '$1') : null,
        box: [r.left, r.top, r.width, r.height], active: !!box?.classList.contains('active'),
        spot, front: spot ? null : frontOf(box), over: spot ? null : (over?.closest('[id]')?.id ?? 'the edge of the screen') };
  }) };
};
/** A Seat acts for one person on one device and uses that device's page to check what the person can see and press. */
export class Seat {
  /** `at`: { site, page, browser, touch, who, device, email, name, letters, lang } */
  constructor(at) { Object.assign(this, at); this.heard = []; this.called = `${at.who.toUpperCase()} (${at.device})`; }
  /** The practice place shares its computer with other work, so its steps get more time: `pace` is in kit.mjs. */
  get short() { return SHORT * this.place.pace; }
  get long() { return LONG * this.place.pace; }

  // ---- what is seen
  async look(css, { win, text, exact, every, top } = {}) { return (await this.page.eval(inPage, { css, win, text, exact, every, top })) ?? { hits: [] }; }
  /** Waits until it is there, and gives it back. */
  async see(css, { ms = this.short, ...how } = {}) {
    let last;
    for (const end = Date.now() + ms; ;) {
      last = await this.look(css, how).catch((error) => ({ hits: [], missing: String(error.message).split('\n')[0] }));
      if (last.hits.length) return last.hits[0];
      if (Date.now() > end) throw new Fault(`${this.called} does not see ${this.#say(css, how)} after ${ms / 1000} s${last.missing ? ` (${last.missing})` : ''}`);
      await wait(100);
    }
  }
  #say(css, { win, text }) { return `${css || 'the window'}${text ? ` with « ${text} »` : ''}${win ? ` in « ${win} »` : ''}`; }
  /** Waits until it is gone. */
  async gone(css, { ms = this.short, ...how } = {}) {
    for (const end = Date.now() + ms; ;) {
      if (!(await this.look(css, how)).hits.length) return;
      if (Date.now() > end) throw new Fault(`${this.called} still sees ${this.#say(css, how)} after ${ms / 1000} s`);
      await wait(100);
    }
  }
  /** It is not there now, nor a moment later. */
  async never(css, { for: time = 1500, ...how } = {}) {
    for (const end = Date.now() + time * this.place.pace; Date.now() < end; await wait(150))
      if ((await this.look(css, how)).hits.length) throw new Fault(`${this.called} sees ${this.#say(css, how)}, and must not`);
  }
  async all(css, how) { return (await this.look(css, how)).hits; }
  window(key, how) { return this.see('', { ...how, win: key }); }
  shut(key, how) { return this.gone('', { ...how, win: key }); }
  async open_() { return (await this.all('.window')).map((w) => w.win); }
  async text(key) { return (await this.window(key)).text; }
  async state(id, how) { return (await this.see(item(id), how)).state; }
  async unread(id, yes, { ms = this.short, ...how } = {}) {
    for (const end = Date.now() + ms; ;) {
      if ((await this.state(id, how)).includes('unread') === yes) return;
      if (Date.now() > end) throw new Fault(`${this.called}: ${id} is ${yes ? 'not unread' : 'still unread'} after ${ms / 1000} s`);
      await wait(100);
    }
  }
  async said(text, how) { return this.see('#say', { every: true, text, ...how }); }

  // ---- what is done
  async #touch(hit, times = 1) {
    if (!hit.spot && hit.front) { await this.page.click(hit.front); hit = await this.#again(hit); }
    // Nothing of its window shows. « Next Window » brings it to the front, as a person does.
    for (let i = 0; !hit.spot && hit.win && !hit.active && !this.touch && i < 12; i++) { if (!(await this.#byMenu('cycle'))) break; hit = await this.#again(hit); }
    if (!hit.spot) throw new Fault(`${this.called} cannot reach « ${hit.text || hit.label || hit.item} » in « ${hit.win} »: « ${hit.over} » covers it`);
    if (this.touch) await this.page.tap(hit.spot); else await this.page.click(hit.spot, { double: times === 2 });
  }
  async #again(hit) { await wait(60); const now = await hit.find(); return { ...now, find: hit.find, front: null }; }
  async #find(css, how) { const find = () => this.see(css, how); return { ...await this.#still(await find(), find), find }; }
  /** A person presses what stands still: two looks in a row find it at the same place. A window that has just opened can still grow. */
  async #still(hit, find) {
    for (let i = 0; i < 25; i++) { await wait(50); const now = await find(); if (String(now.box) === String(hit.box)) return now; hit = now; }
    return hit;
  }
  async click(css, how) { await this.#touch(await this.#find(css, how)); }
  /** Selects a row or an icon, and does not open it. */
  async pick(id, how) { await this.#touch(await this.#find(item(id), how)); }
  /** Opens a row or an icon as a person does: twice with a mouse, once with a finger. */
  async open(id, { shows, ...how } = {}) { await this.#touch(await this.#find(item(id), how), 2); if (shows) await this.window(shows); }
  /** Does a command: the button that shows, the one of the window at the front first, or the line of a menu that holds it. */
  async press(command, { win, ms = this.short } = {}) {
    for (const end = Date.now() + ms; ;) {
      const { hits } = await this.look(go(command), { win, top: true }), hit = hits.find((h) => !h.disabled && h.spot) ?? hits.find((h) => !h.disabled);
      const find = () => this.see(go(command), { win, ms: 1000, top: true }), still = hit && hits[0] === hit ? await this.#still(hit, find).catch(() => null) : hit;
      if (still) { await this.#touch({ ...still, find }); return; }
      if (await this.#byMenu(command, win)) return;
      if (Date.now() > end)
        throw new Fault(`${this.called} ${hits.length ? 'sees the command' : 'does not find the command'} « ${command} »${win ? ` in « ${win} »` : ''}${hits.length
          ? ', and it is closed' : ''}`);
      await wait(150);
    }
  }
  /** The menus act on the window at the front. When the named one is gone, or stands behind another, the command would fall on that other one. */
  async #front(win) {
    for (let i = 0; i < 12; i++) {
      const box = (await this.all('.title', { win }))[0] ?? (await this.all('', { win }))[0], at = box?.spot ?? box?.front; if (!box || box.active) return !!box;
      if (at) await this.page.click(at); else if (this.touch || !(await this.#byMenu('cycle'))) return this.touch;
      await wait(60);
    }
    return false;
  }
  async #byMenu(command, win) {
    if (win && !(await this.#front(win))) return false;
    const [more] = this.touch ? await this.all(INVENTED.menu) : [];
    if (more?.spot) {
      // On a phone, one sheet holds every command that acts here. It has no heading to open, and it scrolls.
      await this.page.tap(more.spot); await wait(150);
      const [line] = (await this.all(`#menu ${go(command)}`)).filter((l) => !l.disabled && l.spot);
      if (line) await this.page.tap(line.spot); else if ((await this.all('#menu')).length) await this.page.key('Escape');
      return !!line;
    }
    for (const heading of await this.all('[data-menu]')) {
      if (!heading.spot) continue;
      await (this.touch ? this.page.tap(heading.spot) : this.page.click(heading.spot)); await wait(80);
      const [line] = (await this.all(`#menu ${go(command)}`)).filter((l) => !l.disabled && l.spot);
      if (line) { await (this.touch ? this.page.tap(line.spot) : this.page.click(line.spot)); return true; }
      // Escape closes the menu. Without an open menu it would close the window at the front.
      if ((await this.all('#menu')).length) await this.page.key('Escape');
    }
    return false;
  }
  /** The commands that a person could do now, in the window or in the menus, without doing one. */
  async offers(command, how) { return (await this.all(go(command), { ...how, every: true })).some((h) => !h.disabled); }
  /** The main button of a window. */
  ok(win) { return this.click(MAIN, { win }); }
  async type(name, text, { win, add = false } = {}) {
    await this.click(field(name), { win });
    // The click may fall in the middle of a long text: what is added goes to its end.
    if (add) await this.page.key('Control+End'); else { await this.page.key('Control+A'); await this.page.key('Delete'); }
    await this.page.type(null, text);
  }
  async value(name, how) { return (await this.see(field(name), how)).text; }
  async tick(name, yes = true, how) { const box = await this.#find(field(name), how); if (box.checked !== yes) await this.#touch(box); }
  /** Chooses in a list or among buttons of one name. */
  async choose(name, value, { win } = {}) {
    const done = await this.page.eval(({ name, value, win }) => {
      const root = win === 'ground' ? document.getElementById('ground') : win ? document.getElementById(`w-${win}`) ?? document.querySelector(`.window[data-win="${win}"].active, .window[data-win="${win}"]`) : document,
        all = [...(root?.querySelectorAll(`[name="${name}"]`) ?? [])], one = all.find((e) => e.value === value);
      if (all[0]?.tagName === 'SELECT' || ['date', 'time'].includes(all[0]?.type)) { all[0].value = value; all[0].dispatchEvent(new Event('input', { bubbles: true }));
        all[0].dispatchEvent(new Event('change', { bubbles: true })); return all[0].value === value; }
      if (one) one.click(); return !!one;
    }, { name, value, win });
    if (!done) throw new Fault(`${this.called} cannot choose « ${value} » in the field « ${name} »`);
  }
  /** Opens the small menu of the right button on a thing, and gives its lines. */
  async context(id, how) { const hit = await this.see(item(id), how); if (!hit.spot) throw new Fault(`${this.called} cannot reach ${id}`);
    await this.page.raw.mouse.click(...hit.spot, { button: 'right' }); await this.see('#menu'); return this.all('#menu [data-go]'); }
  key(name, how) { return this.page.key(name, how); }
  async file(paths, { win } = {}) { await this.see(field(INVENTED.fileField), { win, every: true });
    await this.page.files(`${win ? `:is(#w-${win}, [data-win="${win}"]) ` : ''}${field(INVENTED.fileField)}`, paths); }
  async goto(path = '/') { await this.page.goto(new URL(path, this.site).href); }
  async reload() { await this.page.raw.reload(); await this.inside(); }
  /** Waits until this person is in. A phone shows one window alone, and after a return it is the one that was open. */
  inside() { return this.touch ? this.see(`.window:not(${OUTSIDE})`, { ms: this.long }) : this.window('desktop', { ms: this.long }); }

  /** The network of this browser: false cuts every connection, its live lines included. True gives it back. */
  async net(yes) { if (yes) this.browser.network.back(); else this.browser.network.cut(); }

  // ---- the same person, with no page: the doors of the board
  async cookie() { return (await this.page.cookies()).map((c) => `${c.name}=${c.value}`).join('; '); }
  /** One call with this person's session. `path` fills the names of the address, `sent` is the question or the body. */
  async door(name, path = {}, sent, more = {}) {
    const [method, form] = name.split(' '), left = { ...sent };
    let address = form.replace(/:(\w+)/g, (_, key) => encodeURIComponent(path[key]));
    if (method === 'GET' && sent) address += `?${new URLSearchParams(Object.entries(left).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]))}`;
    const headers = { cookie: await this.cookie(), origin: this.site, 'sec-fetch-site': 'same-origin', ...more.headers };
    return ask(this.site + address, { ...more, method, headers, body: method === 'GET' ? undefined : (more.body ?? sent ?? {}) });
  }
  /** The same, for a step that must work: it gives the answer, or stops with the refusal.
   *  A practice place on a full computer can say « try again » to a reading. It is asked again, three times at most, and the run says each one. */
  async ask(name, path, sent, more) {
    for (let tries = 1; ; tries++) {
      const answer = await this.door(name, path, sent, more); if (answer.status < 400) return answer.json;
      const said = `${name} answered ${answer.status} ${answer.json?.error ?? ''} ${answer.json?.why ?? ''} to ${this.called}`;
      if (!(this.place.practice && answer.status === 503 && name.startsWith('GET ') && tries < 3)) throw new Fault(said);
      this.place.say(`${said} after ${(answer.ms / 1000).toFixed(1)} s, and is asked again`);
    }
  }
  /** The same, for a step that must be refused, with that status. */
  async refused(name, path, sent, { status, why, ...more } = {}) {
    const answer = await this.door(name, path, sent, more);
    if (answer.status < 400) throw new Fault(`${name} answered ${answer.status} to ${this.called}, and must refuse`);
    if (status && answer.status !== status || why && answer.json?.why !== why)
      throw new Fault(`${name} answered ${answer.status} ${answer.json?.why ?? ''} to ${this.called}, and ${status ?? ''} ${why ?? ''} was expected`);
    return answer;
  }
  async me() { const { me } = await this.ask('GET /api/hello'); if (!me) throw new Fault(`${this.called} is not signed in`); return me; }

  // ---- the sign-in
  /** Asks a letter from the card of the page, and gives the letter back without opening it. `asked` keeps what the server said to the question.
   *  A practice place that is too slow answers « try again », and the card says so: the person presses again, three times at most. */
  async askLink({ from = '/', want = 'link' } = {}) {
    const { since } = await this.letters.turn(this.email, async () => {
      if (from !== null) { await this.goto(from); await wait(300); }
      if (!(await this.all(field('email'), { win: 'login' })).length) await this.press('login');
      await this.type('email', this.email, { win: 'login' });
      for (let tries = 1; ; tries++) {
        const heard = this.hear('/sign-in/ask'); await this.ok('login'); const answer = await heard;
        if (this.place.practice && answer?.status >= 500 && tries < 3) { await this.gone('[data-state~="waiting"]', { win: 'login' }); continue; }
        await this.window('sent', { ms: this.long }); this.asked = answer; return answer?.json;
      }
    });
    return this.letters.receive(this.email, { since, want });
  }
  /** What the server answers to the next call of the page to that address. It never throws: a step that needs it says so. */
  hear(path, method = 'POST') {
    const fits = (r) => new URL(r.url()).pathname === path && r.request().method() === method;
    const read = async (r) => ({ status: r.status(), headers: await r.allHeaders(), json: await r.json().catch(() => null) });
    return this.page.raw.waitForResponse(fits, { timeout: this.long + 4000 }).then(read, () => null);
  }
  async signIn({ join = true, ...how } = {}) { const letter = await this.askLink(how); await this.goto(letter.link); if (join) await this.join(); return letter; }
  /** Picks a name when the board asks for one, then waits for the Desktop. */
  async join() {
    await this.see(`#w-join, .window:not(${OUTSIDE})`, { ms: this.long });
    if ((await this.all('#w-join')).length) {
      await this.type('name', this.name, { win: 'join' });
      for (const box of ['sixteen', 'rules', 'listed', 'online']) await this.tick(box, true, { win: 'join' });
      for (let tries = 1; ; tries++) {
        const heard = this.hear('/api/join'); await this.ok('join'); const answer = await heard;
        if (!(this.place.practice && answer?.status >= 500 && tries < 3)) break;
        await this.gone('[data-state~="waiting"]', { win: 'join' }); // a full computer: the card says « you can try again »
      }
    }
    await this.inside();
  }
  /** Leaves the Desktop alone on the screen. A draft that asks is kept. Another window that asks is left without saving: a script that needs its words saves them.
   *  A question that is open before gets no answer, because its yes could delete something. */
  async tidy() {
    const lost = `dialog.question[open]:not(:has(${go('keep')})) :is(${go('leave')}, ${go('discard')})`;
    if ((await this.all(lost)).length) { await this.page.key('Escape'); await wait(80); }
    for (let i = 0; i < 40; i++) {
      const open = (await this.all('.window', { top: true })).map((w) => w.win).filter((k) => k && k !== 'desktop'); if (!open.length) return; // the one at the front first
      if ((await this.all(go('keep'))).length) await this.press('keep');
        else if ((await this.all(lost)).length) await this.click(lost);
        else if ((await this.all(INVENTED.back)).length) await this.click(INVENTED.back);
        // A window that is closing is still there for a moment. It is over when it is gone, or when it asks a question.
        else if (await this.press('close', { win: open[0], ms: 2000 }).then(() => true, async (error) => { if ((await this.all('', { win: open[0] })).length) throw error; }))
          for (let k = 0; k < 20 && !(await this.all(`${go('keep')}, ${lost}`)).length && (await this.all('', { win: open[0] })).length; k++) await wait(50);
      await wait(80);
    }
    throw new Fault(`${this.called} cannot close every window`);
  }

  // ---- what a screen reader receives
  async tree() { return this.page.tree(); }
  /** The thing that has the focus: its window, its name, its role, its state. */
  async focus() {
    return this.page.eval(() => { const e = document.activeElement;
      return { win: e?.closest('.window')?.id.slice(2).replace(/^(compose|picture|movie|sound|text)-.*/, '$1') ?? null, item: e?.closest('[data-item]')?.dataset.item ?? null,
        go: e?.dataset?.go ?? null,
        name: e?.getAttribute('aria-label') || e?.innerText?.trim() || e?.labels?.[0]?.innerText || '', tag: e?.tagName ?? null }; });
  }
}
