// follows: place, proof, undo
// The practice place runs Workers from the selected working copy on Cloudflare's runtime over HTTPS on localhost.
// Nothing of it is in the product: the clock, the hand and the networks are added around the built Workers, in a folder outside the repository.
//
//   const place = await startPlace({ from, clock, vars, secrets, without, port, log })
//     from      the root of a copy of the repository. Without it, this one, with its files as they are now
//     clock     a date: the clock is held there from the first moment. Without it, the real time
//     vars      { HOSTS: … } settings that differ. OPENING is « open », as after the opening day, so any address may ask a link    · secrets  { OPERATORS: 'a@example.test' }, the
// others are invented. INVITED is the people of samples.mjs
//     without   ['SESSION_SECRET_1'] secrets that are missing, those of the vault too
//     outside   (request) => Response: files of this computer that the stand-in may read, by an address. What it does not answer stays closed
//   place.url                              https://localhost:<port>, with the same cookies and links as live
//   await place.fetch(path, init)          a request from the usual network. A redirect is never followed
//   place.as({ ip, country, score, asn, cf })  -> { fetch, line, set, name }. One network. Give it to openBrowser({ as }) too
//   await place.line(path, { headers })    a WebSocket: { ws, said, next(test), send, close, closed }
//   await place.letters(address, { since })  the letters of the stand-in, the oldest first · place.calls() every call to the mail service
//   await place.portal({ way, samples, fresh })     how the portal answers, and what it shows
//   await place.mail({ mode, seconds, times, address, quota })   ok · down · busy · full · refused · slow · silent · lost
//   place.clock.hold(date) · move(ms) · release() · quiet(yes) · now()    see clock.mjs, and « How the clock works » in place-clock.mjs
//   place.hand.call(Class, name, method, ...args)   any method of any object, the seal's and the stand-in's too
//   place.hand.alarm(Class, name)          moves the clock to the alarm of that object and rings it
//   place.hand.alarms() · objects() · births()      what waits, what exists, and how many times each object was born
//   place.hand.bound(BINDING, method, ...args)      a method of a neighbour, as the board calls it
//   place.hand.bucket(BINDING)             list, get, put, delete, on the board's own bucket
//   place.hand.secret(NAME, value)         null takes it away. It starts the place again, with the same stores
//   place.hand.scheduled(cron)             runs the scheduled job of the board
//   await place.dump()                     every table and entry of every object, and every file. place.find(text or regex) says where it is
//   await place.sample()                   the invented members and messages of samples.mjs
//   await place.scenes({ folder })         three more places with the samples, one for each look, and the clock stopped on 16 December 1999.
//                                          Gives an address with {look} and {scene} in it, which signs a new browser in. `folder`: the folder of the four sample files
//   await place.restart({ from, commit, edits, without, vars })   cuts everything at once, as a computer that falls. With `from` or `edits`, another build takes the same stores
//                                          `commit`: what the board says of itself, when the copy in `from` is not a repository
//   place.commit · place.lines (what the Workers logged) · place.took (milliseconds) · place.programs
//   await place.stop()                     ends every program and removes the folder
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { convertV4MiniflareOptions, Log, LogLevel, Miniflare } from 'miniflare';
import { Agent, fetch } from 'undici';
import WebSocket from 'ws';
import { buildHand, buildPlace, commitOf } from './build.mjs';
import { endFolder, freePort, newFolder, owned, programs } from './own.mjs';
import { placeClock } from './place-clock.mjs';
import { fill, INVITED } from './samples.mjs';
import { plantScenes } from './scenes.mjs';
import { search } from './search.mjs';
import { pack, unpack } from './wire.mjs';

const ROOT = resolve(import.meta.dirname, '../..'), secretOf = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
/** For localhost only: its certificate is made by the runtime, and nobody signed it. */
const local = new Agent({ connect: { rejectUnauthorized: false }, connections: 200, headersTimeout: 120_000, bodyTimeout: 120_000 });
/** If startup fails, startPlace tries to stop the temporary board before reporting the original error. */
export async function startPlace(how = {}) {
  const folder = newFolder(), place = new Place(folder, how);
  try { await place.open(how); return place; } catch (e) { await place.stop().catch(() => undefined); throw e; }
}

class Place {
  #folder; #how; #mf = null; #built = []; #handText = ''; #token = secretOf(); #names = {}; #births = {}; #people = {}; #secrets = {}; #builds = 0; #lines = new Set();
    #commit = ''; #stopped = false; #scenes = null; #more = [];
  lines = [];
  constructor(folder, how) {
    this.#folder = folder;
    this.#how = { secrets: {}, without: [], ...how, vars: { OPENING: 'open', ...how.vars }, from: resolve(how.from ?? ROOT) };
    this.clock = placeClock(this, this.#how.clock);
    this.hand = {
      call: async (className, name, method, ...args) => this.ask(this.#holds(className), 'call', className, { name }, method, args),
      alarm: (className, name, more) => this.clock.ring(this.#holds(className), className, name, more),
      alarms: () => this.alarms(), objects: () => this.objects(),
      births: async () => { await this.#learn(); return this.#births; },
      bound: (binding, method, ...args) => this.ask(this.#board.name, 'bound', binding, method, args),
      bucket: (binding) => this.#mf.getR2Bucket(binding, this.#board.name),
      secret: (name, value) => {
        if (value) this.#secrets[name] = value;
        return this.restart({ without: value ? this.#how.without.filter((n) => n !== name) : [...new Set([...this.#how.without, name])] });
      },
      scheduled: (cron = '') => this.ask(this.#board.name, 'scheduled', cron),
    };
  }
  get #board() { return this.#built.find((w) => w.kind === 'board'); }
  get #stand() { return this.#built.find((w) => w.kind === 'stand-in'); }
  get workers() { return this.#built.map((w) => w.name); }
  get programs() { return [...programs(this.#folder), ...this.#more.flatMap((p) => p.programs)]; }
  get commit() { return this.#commit; }
  #holds(className) {
    const worker = this.#built.find((w) => w.classes.includes(className));
    if (!worker) throw new ReferenceError(`no class « ${className} »: ${this.#built.flatMap((w) => w.classes).join(', ')}`);
    return worker.name;
  }

  // ── start, restart, stop ──
  async open() {
    this.#how.port ??= await freePort();
    this.url = `https://localhost:${this.#how.port}`;
    const t0 = Date.now();
    [this.#built, this.#handText] = await Promise.all([this.#build(), buildHand()]);
    const t1 = Date.now();
    await this.#run();
    this.took = { build: t1 - t0, start: Date.now() - t1 };
  }
  async #build(earlier) {
    const { from, edits = [], vars } = this.#how;
    this.#commit = (this.#how.commit ?? commitOf(from)) + (edits.length ? '~' : '');
    return buildPlace({ from, to: join(this.#folder, `build-${++this.#builds}`), edits, host: `localhost:${this.#how.port}`, vars, earlier });
  }

  #optionsOf(worker) {
    const { options, name, kind, required, version } = worker, stand = this.#stand.name, given = kind === 'board' ? { INVITED, ...this.#how.secrets } : {}, secrets = {};
    for (const key of new Set([...required, ...Object.keys(given)])) if (!this.#how.without.includes(key))
      secrets[key] = this.#secrets[key] ??= given[key] ?? (key === 'OPERATORS' ? 'operator@example.test' : key === 'INVITED' ? INVITED : secretOf());
    const before = `globalThis.practiceClock=${JSON.stringify(this.clock.state)};globalThis.practiceNames=${JSON.stringify(this.#names)};\n`;
    const { versionMetadata: _, zone: __, routeHostname: ___, modulesRules: ____, routes: _____, serviceBindings = {}, ...rest } = options;
    return {
      ...rest, name, modules: [{ type: 'ESModule', path: `${name}.mjs`, contents: before + worker.text }], unsafeEvalBinding: undefined, stripCfConnectingIp: false,
      // A key of the vault is a call to the stand-in here, and it can be missing like the others.
      serviceBindings: Object.fromEntries(Object.entries(serviceBindings).filter(([key]) => !this.#how.without.includes(key))),
      bindings: { ...options.bindings, ...secrets, ...(version ? { [version]: { id: this.#version(), tag: this.#commit.slice(0, 13), timestamp: new Date().toISOString() } } : {}) },
      // A call to the outside reaches the stand-in, whatever the code does, and never the network of this computer.
      ...(kind === 'stand-in' ? { outboundService: async (request) => await this.#how.outside?.(request) ?? new Response('nothing leaves the practice place', { status: 599 }) } : { outboundService: { name: stand } }),
    };
  }
  #version() { return `practice-${this.#builds}`; }

  async #run() {
    const hand = {
      name: 'hand', modules: [{ type: 'ESModule', path: 'hand.mjs', contents: this.#handText }], compatibilityDate: this.#board.options.compatibilityDate, bindings: { TOKEN: this.#token },
      outboundService: () => new Response(null, { status: 599 }),
      serviceBindings: { BOARD: { name: this.#board.name }, LETTERS: { name: this.#stand.name, entrypoint: 'Letters', props: { caller: 'hand' } },
        ...Object.fromEntries(this.#built.map((w) => [w.name, { name: w.name, entrypoint: 'PracticeHand' }])) },
    };
    const options = convertV4MiniflareOptions({
      host: 'localhost', port: this.#how.port, https: true, cf: false, telemetry: { enabled: false }, logRequests: false, log: new Log(LogLevel.NONE),
        resourcePersistencePath: join(this.#folder, 'stores'),
      handleStructuredLogs: ({ level, message, timestamp }) => { this.lines.push({ level, message, at: timestamp });
        if (this.lines.length > 20_000) this.lines.splice(0, 5_000); this.#how.log?.({ level, message }); },
      workers: [hand, ...this.#built.map((w) => this.#optionsOf(w))],
    });
    await owned(this.#folder, async () => { this.#mf = new Miniflare(options); await this.#mf.ready; });
    await this.#say('people', this.#people);
    if (this.#scenes) await this.#say('scenes', this.#scenes);
    this.clock.started();
  }

  async restart({ from, commit, edits, vars, without } = {}) {
    const newer = from !== undefined || edits !== undefined || vars !== undefined;
    if (from) Object.assign(this.#how, { from: resolve(from), commit });
    if (edits || from) this.#how.edits = edits ?? [];
    if (vars) this.#how.vars = { ...this.#how.vars, ...vars };
    if (without) this.#how.without = without;
    const built = newer ? await this.#build(existsSync(join(this.#folder, `build-${this.#builds}`, 'workers/bbs/public/release.json')) ? this.url : undefined) : this.#built;
    await this.#cut();
    this.#built = built;
    await this.#run();
  }
  /** Everything stops at once: the runtime is killed, as a computer that falls. */
  async #cut() {
    if (!this.#mf) return;
    await this.clock.stopping();
    await this.#learn();
    const mf = this.#mf;
    this.#mf = null;
    await mf.dispose();
  }
  async stop() {
    if (this.#stopped) return;
    this.#stopped = true;
    for (const ws of this.#lines) ws.terminate();
    const others = await Promise.allSettled(this.#more.map((p) => p.stop()));
    const mf = this.#mf;
    this.#mf = null;
    try { await this.clock.stopping(); await mf?.dispose(); } finally { await endFolder(this.#folder); }
    for (const { reason } of others) if (reason) throw reason;
  }

  // ── the hand ──
  async #say(...act) {
    const r = await fetch(`${this.url}/`, { method: 'POST', headers: { 'x-practice-hand': this.#token }, body: pack(act), dispatcher: local }), text = await r.text();
    if (r.status !== 200) throw new Error(`the hand answers ${r.status}: ${text.slice(0, 300)}`);
    const { ok, no } = unpack(text);
    if (no) throw Object.assign(new Error(no.message), { name: no.name });
    return ok;
  }
  /** A question to the inside of one Worker. */
  ask(worker, method, ...args) { return this.#say('ask', worker, method, args); }
  async #learn() {
    for (const w of this.#built) if (w.classes.length) {
      const { names, births } = await this.ask(w.name, 'names');
      Object.assign(this.#names, names);
      this.#births = { ...this.#births, ...births };
    }
  }
  get stores() { return join(this.#folder, 'stores'); }

  /** Every object that has a store: { worker, class, id, name }. */
  async objects() {
    await this.#learn();
    const out = [];
    for (const w of this.#built) for (const className of w.classes) for (const id of await this.#mf.listDurableObjectIds(className,
      w.name)) out.push({ worker: w.name, class: className, id, name: this.#names[`${className}/${id}`] ?? null });
    return out;
  }
  nameOf(className, id) { return this.#names[`${className}/${id}`] ?? null; }
  alarms() { return this.clock.waiting(); }
  classes() { return this.#built.flatMap((w) => w.classes.map((className) => ({ worker: w.name, class: className }))); }

  /** { objects: [{ worker, class, name, id, tables, entries, alarm }], files: [{ bucket, key, size, type, about, bytes }] } */
  async dump({ bytes = true } = {}) {
    const objects = [], files = [];
    for (const o of await this.objects()) objects.push({ ...o, ...await this.ask(o.worker, 'call', o.class, { id: o.id, name: o.name ?? undefined }, 'practiceDump', []) });
    for (const w of this.#built) for (const binding of w.buckets) {
      const bucket = await this.#mf.getR2Bucket(binding, w.name);
      for (let cursor, more = true; more;) {
        const page = await bucket.list({ cursor, include: ['httpMetadata', 'customMetadata'] });
        for (const o of page.objects) files.push({ worker: w.name, bucket: binding, key: o.key, size: o.size, type: o.httpMetadata?.contentType, about: o.customMetadata,
          bytes: bytes ? new Uint8Array(await (await bucket.get(o.key)).arrayBuffer()) : null });
        more = page.truncated;
        cursor = page.cursor;
      }
    }
    return { objects, files };
  }
  /** Where a text is, in every store: names, tables, entries, files. `[]` when it is nowhere. */
  async find(what, dump) { return search(dump ?? await this.dump(), what); }

  // ── the outside ──
  letters(address = '', { since = 0 } = {}) { return this.#mail('read', { address, since: Number(since) }); }
  calls({ since = 0 } = {}) { return this.#mail('calls', { since: Number(since) }); }
  mail(manner = {}) { return this.#mail('behave', manner); }
  /** How the portal answers, and what it shows: `way`, `samples` as text, `fresh`. */
  portal(asked = {}) { return this.#mail('portal', asked); }
  async #mail(method, asked) {
    const said = await this.ask('LETTERS', method, asked);
    if (said?.refused) throw new Error(`the stand-in refuses: ${said.refused} ${said.why ?? ''}`);
    return said;
  }

  /** One network, one country, one bot score. Two of them are two places in the world. */
  as(who = {}) {
    const name = `n${Object.keys(this.#people).length + 1}`;
    this.#people[name] = { ...who };
    let told = this.#say('people', { [name]: this.#people[name] });
    told.catch(() => undefined);
    return {
      name, ready: () => told,
      set: (more) => { Object.assign(this.#people[name], more); told = this.#say('people', { [name]: this.#people[name] }); return told; },
      fetch: async (path, init) => { await told; return this.#fetch(name, path, init); },
      line: async (path, init) => { await told; return this.#line(name, path, init); },
    };
  }
  fetch(path, init) { return this.#fetch('default', path, init); }
  line(path, init) { return this.#line('default', path, init); }
  #fetch(name, path, init = {}) {
    const headers = new Headers(init.headers);
    headers.set('x-practice-as', name);
    return fetch(new URL(path, this.url), { redirect: 'manual', ...init, headers, dispatcher: local });
  }
  #line(name, path, { headers = {}, seconds = 10 } = {}) {
    const ws = new WebSocket(new URL(path, this.url).href.replace('https:', 'wss:'), { rejectUnauthorized: false, headers: { origin: this.url, ...headers, 'x-practice-as': name } }), said = [],
      waits = new Set();
    this.#lines.add(ws);
    ws.on('message', (data, binary) => {
      const text = binary ? data : String(data);
      let one = text;
      try { one = JSON.parse(text); } catch { /* a plain word */ }
      said.push(one);
      for (const w of waits) w(one);
    });
    const line = {
      ws, said, closed: null, send: (what) => ws.send(typeof what === 'string' ? what : JSON.stringify(what)), close: (code = 1000, why = '') => ws.close(code, why), cut: () => ws.terminate(),
      /** The first message that passes the test, those that already came included. */
      next: (test = () => true, most = seconds) => new Promise((done, no) => {
        const had = said.find(test);
        if (had !== undefined) { done(had); return; }
        const w = (one) => { if (test(one)) { stop(); done(one); } },
          clock = setTimeout(() => { stop(); no(new Error(`${path}: no such message in ${most} s, after ${said.length} others`)); }, most * 1000);
        const stop = () => { clearTimeout(clock); waits.delete(w); };
        waits.add(w);
      }),
    };
    ws.on('close', (code, why) => { line.closed = { code, why: String(why) }; this.#lines.delete(ws); });
    return new Promise((done, no) => {
      ws.on('open', () => done(line));
      ws.on('error', (e) => { this.#lines.delete(ws); no(e); });
      ws.on('unexpected-response', (_, r) => { this.#lines.delete(ws); r.resume(); no(Object.assign(new Error(`${path} answers ${r.statusCode}`), { status: r.statusCode })); });
    });
  }
  sample(how) { return fill(this, how); }

  /** For scenes.mjs. */
  async tellScenes(scenes) { this.#scenes = scenes; await this.#say('scenes', scenes); }
  scenes(how) {
    const { from, edits = [] } = this.#how;
    return plantScenes(this, async (more) => { const place = await startPlace({ from, ...more, edits: [...edits, ...more.edits] }); this.#more.push(place); return place; }, how);
  }
}
