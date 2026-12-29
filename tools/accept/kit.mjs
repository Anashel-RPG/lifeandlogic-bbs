// follows: simple, proof
// What the lines share: the two places, the people and their devices, two people at once, times, evidence. The hidden browser is used here and nowhere else.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ask, wait } from './ask.mjs';
import { until } from './ground.mjs';
import { Letters } from './letters.mjs';
import { Fault, Seat } from './seat.mjs';

export * from './ask.mjs';
export * from './ground.mjs';
export * from './names.mjs';
export * from './thin.mjs';
export { Fault, Seat };

export const ROOT = join(import.meta.dirname, '../..');
/** The invented names of the people. Two share a word on purpose: line 13 needs it. Line 22 types the first one without its accent. */
export const NAMES = { a: 'Zoé Wick', b: 'Ben Wick', c: 'Cleo Marsh' };
const SIZES = { computer: { width: 1280, height: 860 }, second: { width: 1440, height: 900 }, phone: { width: 375, height: 812, touch: true },
  tablet: { width: 820, height: 1180, touch: true }, wide: { width: 2200, height: 1200 } };
const tool = (name) =>
  import(`../practice/${name}.mjs`).catch((error) => { throw new Fault(`the tool tools/practice/${name}.mjs does not open: ${String(error.message).split('\n')[0]}`); });

/** The page of the hidden browser, with the few gestures that a seat needs. */
function hand(page) {
  const { raw } = page; raw.setDefaultNavigationTimeout(90_000);
  return Object.assign(Object.create(page), {
    raw, eval: (act, given) => raw.evaluate(act, given),
    click: ([x, y], { double = false } = {}) => (double ? raw.mouse.dblclick(x, y) : raw.mouse.click(x, y)),
    tap: ([x, y]) => raw.touchscreen.tap(x, y),
    drag: async ([x, y], [p, q]) => { await raw.mouse.move(x, y); await raw.mouse.down(); await raw.mouse.move((x + p) / 2, (y + q) / 2, { steps: 4 });
      await raw.mouse.move(p, q, { steps: 4 }); await raw.mouse.up(); },
    type: (_, text) => raw.keyboard.insertText(text), key: (name) => raw.keyboard.press(name),
    files: (css, paths) => raw.locator(css).first().setInputFiles(paths),
  });
}

/** One place where the board runs: the live address, or the practice place on this computer. */
export class Place {
  /** What this run made, to remove at its end. `by`: the conferences, counted by person, because the board allows 40 a day. `of`: who made each one. */
  made = { conferences: [], rooms: [], dates: [], by: {}, of: {} }; #browsers = new Map(); #lives = new Map(); #closed = new Map();
  constructor(at) { Object.assign(this, at); }
  /** How many times longer a step may last here than on the live address, when ACCEPT.md names no time. */
  get pace() { return this.name === 'live' ? 1 : 4; }
  /** Live: the settings of the private folder. Practice: a board started for this line, or the address that somebody gives. */
  static async open(name, { folder, run, say, at, profiles, start = {} }) {
    const own = join(folder, 'accept/live.json'), live = name === 'live';
    if (live && !existsSync(own)) throw new Fault('the settings of the live address are missing in the private folder: accept/live.json');
    const settings = live ? JSON.parse(readFileSync(own, 'utf8'))
      : { people: { a: { email: 'a@example.test' }, b: { email: 'b@example.test' }, c: { email: 'c@example.test' } } };
    const practice = live || at ? null : await (await tool('index')).startPlace({ from: ROOT, ...start, vars: { PATIENCE: 5, ...start.vars },
      secrets: { OPERATORS: settings.people.a.email, ...start.secrets } });
    const site = live ? settings.site : (at ?? practice.url).replace(/\/$/, '');
    return new Place({ name, folder, run, say, site, settings, practice, profiles, letters: new Letters({ folder, run, practice, say }) });
  }
  /** What answers there now: its commit and its version. */
  async health() { const { json } = await ask(`${this.site}/health`); if (!json?.tag || !json.version) throw new Fault('/health does not give its commit and its version');
    return { commit: json.tag, version: json.version }; }
  async commit() { return (await this.health()).commit; }
  call(path, how) { return ask(this.site + path, how); }
  /** The browser of one person at one device. Its folder is kept, so a session is used again. */
  async #browser(who, device, more) {
    const key = `${who}-${device}`;
    if (!this.#browsers.has(key)) this.#browsers.set(key, (async () => {
      const { openBrowser } = await tool('browser'), profile = join(this.profiles, `${key}${this.#lives.get(key) ?? ''}`); mkdirSync(profile, { recursive: true });
      const where = this.practice ? { place: this.practice } : { insecure: this.name !== 'live', base: this.site };
      return openBrowser({ profile, device: device === 'second' ? 'computer' : device, ...(SIZES[device] ?? SIZES.computer), ...where, ...more });
    })().catch((error) => { this.#browsers.delete(key); throw error; }));
    return this.#browsers.get(key);
  }
  async sit(who, device, more = {}) {
    const browser = await this.#browser(who, device, more), page = await browser.page();
    return new Seat({ place: this, site: this.site, browser, page: hand(page), touch: !!SIZES[device]?.touch, who, device, email: this.settings.people[who]?.email,
      name: NAMES[who], letters: this.letters });
  }
  /** A sign-in for a line that needs the person already in. After two failures nobody asks for more letters: each line says why. */
  async enter(who, act) {
    const no = this.#closed.get(who) ?? { times: 0 };
    if (no.times >= 2) throw new Fault(`${who.toUpperCase()} could not sign in, twice: ${no.why}`);
    try { await act(); this.#closed.delete(who); } catch (error) { this.#closed.set(who, { times: no.times + 1, why: error.message }); throw error; }
  }
  /** Closes the browser. The next one of this person at this device opens the same folder, or an empty one when `empty` says so.
   *  What its pages said is in the logs of each line that used them, so a refusal that an earlier line wanted stops nobody here. */
  async shut(who, device = 'computer', { empty = false } = {}) {
    const key = `${who}-${device}`, held = this.#browsers.get(key); this.#browsers.delete(key); await (await held)?.close({ check: false });
    if (empty) this.#lives.set(key, (this.#lives.get(key) ?? 1) + 1);
  }
  async close() { for (const b of this.#browsers.values()) await b.then((it) => it.close()).catch(() => {}); this.#browsers.clear(); await this.practice?.stop(); }
}

/** What one line receives: `run(t)`. A truth that is false stops the line, and each truth is written with its time. */
export class Turn {
  truths = []; seats = []; figures = {}; #places = [];
  constructor(at) { Object.assign(this, at); this.site = this.place?.site; }
  /** A truth of the line. The sentence says what was found true. */
  must(yes, sentence) { if (!yes) throw new Fault(`not true: ${sentence}`); this.truths.push({ at: new Date().toISOString(), true: sentence }); return yes; }
  same(found, wanted, sentence) {
    if (JSON.stringify(found) !== JSON.stringify(wanted))
      throw new Fault(`not true: ${sentence}. Found ${JSON.stringify(found)?.slice(0, 160)}, and not ${JSON.stringify(wanted)?.slice(0, 160)}`);
    return this.must(true, sentence); }
  /** A person at a device, signed in and on their Desktop. `signed: false` gives the browser as it is, `join: false` stops before the choice of a name. */
  async seat(who, device = 'computer', { signed = true, join: chosen = true, place = this.place, ...more } = {}) {
    const seat = await place.sit(who, device, more); this.seats.push(seat);
    if (!signed) return seat;
    await seat.goto('/');
    const { me } = await seat.ask('GET /api/hello');
    if (!me) await place.enter(who, () => seat.signIn({ join: chosen })); else if (me.standing === 'new' && chosen) { await seat.goto('/'); await seat.join(); }
    if (chosen) { await seat.inside(); await this.#alone(seat); await seat.tidy(); await seat.window('desktop'); }
    return seat;
  }
  /** An invitation that another line left waiting opens in front of everything on each new page. Its person refuses it, and the room hears nothing. */
  async #alone(seat) { for (const { id } of (await seat.door('GET /api/invitations')).json?.rows ?? []) await seat.door('POST /api/invitations/:id', { id }, { yes: false }); }
  /** Several people, each at their own computer. */
  async people(...who) { const all = []; for (const w of who) all.push(await this.seat(w)); return all; }
  /** Somebody with no account. */
  visitor(device = 'computer', more) { return this.seat('v', device, { signed: false, ...more }); }
  /** A practice board of its own for this line, whose clock, networks and secrets can be moved. */
  async own(start) {
    if (this.at) throw new Fault('this step needs a practice board that it can start and stop, and --at gives one that already runs');
    const profiles = join(this.out, 'profiles', `${this.line}-${this.#places.length}`),
      place = await Place.open('practice', { folder: this.folder, run: this.run, say: this.say, profiles, start });
    this.#places.push(place); return place;
  }
  /** Another commit takes the place of the one that answers, and the line goes on when /health says so: { commit, version }, both other than before.
   *  « before »: an older commit. « again »: the one of this run. The same commit put live twice is a fault, because it proves nothing.
   *  Live, the run never deploys: it says what it wants and waits. In the practice place, the older one is built from the history. */
  async release(which) {
    const { place, head } = this, was = await place.health(), older = which === 'before'; if (!head) throw new Fault('the history is not in reach: run from a clone, or name it in GIT_DIR');
    if (place.practice) await (older ? this.#older() : place.practice.restart({ from: ROOT, commit: head }));
      else await place.letters.wanted('release', { which, commit: older ? 'the release before' : head, holds: '{ "version": "…" }',
        about: older ? 'put the release before back live' : `put the commit ${head.slice(0, 10)} live again` }, 20 * 60_000);
    const now = await until(older ? 'an older commit at the address' : `the commit ${head.slice(0, 10)} at the address`,
      async () => { const it = await place.health(); return same(it.commit, head) !== older && it; }, 240_000, 1000), [from, to] = [was, now].map((x) => x.commit.slice(0, 10));
    this.must(!same(now.commit, was.commit) && now.version !== was.version, `another commit and another version answer: ${from}, then ${to}`);
    if (older) this.must((await program('git', ['merge-base', '--is-ancestor', now.commit, head])).code === 0, `${to} is an older commit of the same history`);
    return now;
  }
  /** The newest commit that has another page than this one and that builds, on the stores of the place that runs. */
  async #older() {
    const last = await git('log', '-1', '--format=%H', this.head, '--', 'workers/bbs/app'), all = (await git('log', '-8', '--format=%H', `${last}^`)).split('\n'), no = [];
    for (const commit of all) {
      // Outside the private folder: a folder that synchronizes holds each new file for a moment, and the copy could not leave.
      const at = join(realpathSync(tmpdir()), `bbs-older-${process.pid}`, `${this.line}-${commit.slice(0, 10)}`); mkdirSync(at, { recursive: true });
      await git('archive', '--format=tar', '-o', join(at, 'files.tar'), commit);
      const { code, out } = await program('tar', ['-xf', 'files.tar'], { cwd: at }); if (code) throw new Fault(`the files of ${commit.slice(0, 10)} do not open: ${out.trim().split('\n')[0]}`);
      if (!existsSync(join(at, 'node_modules'))) symlinkSync(realpathSync(join(ROOT, 'node_modules')), join(at, 'node_modules'), 'junction');
      try { await this.place.practice.restart({ from: at, commit }); return; } catch (error) { no.push(`${commit.slice(0, 10)}: ${String(error.message).split('\n')[0].slice(0, 80)}`); }
      finally { (await tool('build')).removeCopy(at); }
    }
    throw new Fault(`none of the ${all.length} commits before ${last.slice(0, 10)} runs here: ${no.join(' · ')}`);
  }
  /** A picture of the screen, kept in the private folder and nowhere else. */
  async shot(seat, name) { const at = join(this.out, 'shots'); mkdirSync(at, { recursive: true }); const file = join(at, `${this.line}-${this.where}-${name}.png`);
    await seat.page.shot(file); return file; }
  /** The same, for the person who reads the run: the line goes on when the browser is too slow to give the picture. */
  picture(seat, name) { return this.shot(seat, name).catch(() => null); }
  /** Words of the private list scan/names.txt, « group: word » on each line: `names` (people, clients, suppliers, addresses), `marks` or `endings` (the ends of file names).
   *  A run without it stops. */
  words(kind) {
    const file = join(this.folder, 'scan/names.txt'), groups = { names: ['person', 'client', 'supplier', 'address'], marks: ['word'], endings: ['ending'] }[kind];
    if (!existsSync(file)) throw new Fault('the private list scan/names.txt is missing');
    const list = readFileSync(file, 'utf8').split(/\r?\n/).map((l) => /^\s*(\w+)\s*:\s*(.+?)\s*$/.exec(l)).filter((m) => m && groups.includes(m[1])).map((m) => m[2]);
    if (!list.length) throw new Fault(`the private list has no ${kind}`);
    return list;
  }
  /** A file for an upload field, written in the private folder. */
  keep(name, bytes) { const at = join(this.out, 'files', String(this.line)); mkdirSync(at, { recursive: true }); const file = join(at, name); writeFileSync(file, bytes);
    return file; }
  /** The record that was left just before, for the same commit. The newest one is judged. */
  record(name) {
    const at = join(this.folder, 'records'), files = existsSync(at) ? readdirSync(at).filter((f) => f.startsWith(`${this.line}-${name}`) && f.endsWith('.json')) : [];
    if (!files.length) throw new Fault(`the record records/${this.line}-${name}.json is missing`);
    const all = files.map((f) => ({ file: f, ...JSON.parse(readFileSync(join(at, f), 'utf8')) })).sort((a, b) => String(a.time).localeCompare(String(b.time))), it = all.at(-1);
    if (!it.commit || !same(it.commit, this.head))
      throw new Fault(`the record ${it.file} is for the commit ${String(it.commit).slice(0, 12)}, and this one is ${String(this.head).slice(0, 12)}`);
    const age = Date.now() - Date.parse(it.time);
    if (!(age >= 0 && age < 36 * 3600_000)) throw new Fault(`the record ${it.file} has no time, or it is older than 36 hours`);
    if (!it.proof) throw new Fault(`the record ${it.file} holds no raw proof`);
    this.must(true, `the record ${it.file} is of this commit, at ${it.time}`);
    return it;
  }
  /** What the Workers of the practice places wrote in their log, kept beside the pictures of a failure: logs/<line>-<where>.txt. */
  #log() {
    const all = [this.place, ...this.#places].flatMap((p) => p?.practice?.lines.slice(-500) ?? []); if (!all.length) return;
    const at = join(this.out, 'logs'); mkdirSync(at, { recursive: true });
    writeFileSync(join(at, `${this.line}-${this.where}.txt`), all.map((l) => `${new Date(l.at).toISOString()} ${l.level} ${l.message}`).join('\n'));
  }
  /** What no page may do in any line: an error that nothing caught, a page that fell, a text that the policy refused. A refused request stays a note, because many lines want one.
   *  A page that a line cuts or shuts on purpose says so with `allow`. */
  broken() {
    const never = /^(page|policy): |^console: .*(Content Security Policy|TrustedHTML|TrustedScript)/i;
    return this.seats.flatMap((s) => s.page.faults().filter((f) => never.test(f)).map((f) => `${s.called}: ${f}`)); }
  /** What the pages said that no line expects, in a line that passes too: logs/<line>-<where>-pages.txt. */
  #pages() {
    const said = this.seats.flatMap((s) => s.page.faults().map((f) => `${s.called}: ${f}`)); if (!said.length) return;
    const at = join(this.out, 'logs'); mkdirSync(at, { recursive: true }); writeFileSync(join(at, `${this.line}-${this.where}-pages.txt`), said.join('\n'));
  }
  async end(failed) {
    try { this.#pages(); if (failed) this.#log(); } catch { /* the pictures and the words of the failure are enough */ }
    for (const [i, s] of this.seats.entries()) {
      if (failed) await this.shot(s, `fault-${i}-${s.who}-${s.device}`).catch(() => {});
      await s.net(true).catch(() => {}); await s.page.offline(false).catch(() => {}); await s.page.close().catch(() => {});
    }
    for (const p of this.#places) await p.close().catch(() => {});
  }
}
export const same = (a, b) => !!a && !!b && a.length >= 7 && b.length >= 7 && (a.startsWith(b) || b.startsWith(a));

/** Several people act at the same time. */
export const together = (...acts) => Promise.all(acts.map((act) => act()));
export const timed = async (act) => { const start = performance.now(); await act(); return performance.now() - start; };
/** A program on this computer. It gives its code and what it wrote. No window opens. */
export const program = (name, list, { cwd = ROOT, env, minutes = 30 } = {}) => new Promise((done) => {
  const child = spawn(name, list, { cwd, env: { ...process.env, ...env }, windowsHide: true, shell: process.platform === 'win32' && name === 'npm' }); let out = '';
  const add = (part) => { out += part; }; child.stdout.on('data', add); child.stderr.on('data', add);
  const stop = setTimeout(() => { out += `\nstopped after ${minutes} minutes`; child.kill(); }, minutes * 60_000);
  child.on('error', (error) => { clearTimeout(stop); done({ code: 1, out: String(error.message) }); });
  child.on('close', (code) => { clearTimeout(stop); done({ code: code ?? 1, out }); });
});
export const git = async (...list) => { const r = await program('git', list); if (r.code) throw new Fault(`git ${list[0]}: ${r.out.trim().split('\n')[0]}`);
  return r.out.trim(); };
export { wait };
