// follows: release, undo, proof
// What publish.mjs does, step by step. It asks everything of `Computer`, so a test plays the vendor, the network and the log.
import { restOf, orderOf } from '#hub-core/release/order';
import { back as goBack, storesOf, type Return, type Row, type Undo } from '#hub-core/release/back';
import { classChanges, type Line, type Settings } from '#hub-core/release/classes';
import { disagreement, settingsProblems, takenDomains, undoOf, type vendorOf } from '#hub-core/release/gate';
import { askBefore, liveCheck, type Live, type Net, type Verdict } from '#hub-core/release/live';
import type { Config } from '#hub-core/release/practice';

export type Where = 'live' | 'next';
export type Vendor = ReturnType<typeof vendorOf>;
type End = Pick<Row, 'state' | 'version' | 'why'>;
export type Kept = Row & { file: string };
/** One Worker of this release, with the settings of this place as the deploy tool reads them. */
export interface Ours { readonly name: string; readonly folder: string; readonly config: Config; /** What was read of its settings already. */ readonly problems: readonly string[];
  readonly lines: readonly Line[] }
export interface Changed { readonly [file: string]: { was: string; now: string } }

export interface Computer extends Net {
  readonly where: Where; readonly host: string; /** This computer, by a number of its own. */ readonly on: string;
  readonly vendor: Vendor; readonly workers: readonly Ours[];
  readonly log: { rows(worker: string, place: string): Kept[]; open(row: Row): (end: End) => Row; close(row: Kept): (end: End) => Row };
  readonly commit: { readonly id: string; readonly message: string; unsaved(): Promise<string[]>; past(id: string): Promise<boolean> };
  /** What differs from an earlier commit in the folder of a Worker and in the library, and the settings of that commit in this place. */
  since(id: string, worker: Ours): Promise<{ changed: Changed; before: Config | null }>;
  /** The one check of the project, on the commit. It gives the last lines of what failed. */
  check(): Promise<string[]>;
  /** Builds the page. `without`: why this release keeps no earlier file. */
  pages(how: { from: string } | { without: string }): Promise<string>;
  /** Builds the Worker as the deploy will, and sends nothing. It gives what the code exports. */
  dry(worker: Ours): Promise<string[]>;
  /** The one act that people see. */
  deploy(worker: Ours, strict: boolean): Promise<{ version: string; said: string[] }>;
  /** Our own copy of the settings that ship, by its name. */
  keep(worker: Ours): string;
  triggers(row: Row, worker: Ours): Promise<string[]>;
  /** Does a public name server know this address? This computer is not asked: it would remember a « no » for a quarter of an hour. */
  named(host: string): Promise<boolean>;
  say(line: string): void; /** Reaches a person. */ call(text: string): void;
}

/** A secret that the board can do without: with no list of invited people, nobody but the operators is invited. */
const FREE: readonly string[] = ['INVITED'];
const TAG = 12, PASSED: readonly string[] = ['live', 'older'], BOARD = 'bbs', STAND_IN = 'stand-in';
const landed = (rows: readonly Kept[]): Kept[] => rows.filter((r) => r.version && r.state !== 'nothing' && r.state !== 'shipping');
const passed = (r: Row | undefined): boolean => r !== undefined && PASSED.includes(r.state);
const short = (id: string): string => id.slice(0, 8);

// ── The questions ──

/** The vendor's own word on a Worker, for the ones that have no address. The live check reads it as it reads /health. */
const OFFICE = 'https://vendor.invalid';
export function netOf(c: Pick<Computer, 'vendor' | 'fetch' | 'wait' | 'now'>): Net {
  const answer = async (url: string): Promise<Response> => {
    const [, worker = '', what] = new URL(url).pathname.split('/');
    if (!worker) { await c.vendor.domains(); return Response.json({}); }
    if (what) return new Response(null, { status: (await c.vendor.domains()).some((d) => d.service === worker) ? 200 : 404 });
    const live = await c.vendor.serving(worker);
    return live ? Response.json({ version: live.id, tag: live.tag }) : new Response(null, { status: 404 });
  };
  return { wait: (ms) => c.wait(ms), now: () => c.now(), fetch: (url, init) => (url === OFFICE || url.startsWith(`${OFFICE}/`) ? answer(url) : c.fetch(url, init)) };
}
const field = (text: string, name: string): unknown => (JSON.parse(text) as Record<string, unknown>)[name];
/** What is asked of a version before it is called live. `tag`: the commit that it must say, empty when only the version is known. */
export function questionsOf(worker: Ours, host: string, tag: string, boardServes: boolean): Live {
  const site = `https://${host}`, says = (text: string): boolean => !tag || field(text, 'tag') === tag.slice(0, TAG);
  if (worker.folder !== BOARD) {
    const at = `${OFFICE}/${worker.name}`;
    return {
      health: { url: at }, other: OFFICE, real: { what: 'the vendor names the commit', url: at, status: 200, says }, refused: { what: 'it has no address', url: `${at}/address`, status: 404 },
      more: boardServes ? [{ what: 'the board still answers', url: `${site}/health`, status: 200 }] : [],
    };
  }
  return {
    health: { url: `${site}/health` }, other: OFFICE,
    real: { what: 'the board reads its conferences', url: `${site}/api/desk/board`, status: 200, says: (text) => Array.isArray(field(text, 'conferences')) },
    refused: { what: 'a mail box with no session', url: `${site}/api/mail`, status: 401 },
    more: [
      { what: 'the commit', url: `${site}/health?commit`, status: 200, says }, { what: 'the page', url: `${site}/`, status: 200, says: (text) => text.includes('/first.js') },
      { what: 'the list of the page files', url: `${site}/release.json`, status: 200, says: (text) => field(text, 'v') === 1 },
    ],
  };
}

// ── What is read before anything ships ──

/** Does the log of the practice place show this commit, there now, and its way back walked? */
export function rehearsed(rows: readonly Kept[], commit: string): string | null {
  const all = landed(rows), last = all.at(-1), ours = new Set(all.filter((r) => r.commit === commit).map((r) => r.version));
  if (!last || last.commit !== commit || !passed(last)) return 'this commit does not serve the practice place: ship it there first';
  // Without an earlier commit that passed, there is nothing to go back to.
  if (!all.some((r) => r.commit !== commit && passed(r)) || all.some((r) => r.commit === commit && (r.undo === 'C' || r.undo === 'D'))) return null;
  return all.some((r) => r.left && ours.has(r.left) && r.commit !== commit && passed(r)) ? null : 'nobody walked the way back of this commit in the practice place';
}

export interface Order { /** Why this release keeps no page file of an earlier one. It also accepts a Worker that the log does not know yet. */ readonly first?: string; readonly go: boolean }
export interface Card { readonly state: 'shipped' | 'refused' | 'returned' | 'stopped'; readonly why: readonly string[]; readonly live: readonly { worker: string; version: string; was: string }[] }
interface Step { worker: Ours; was: Kept | null; serving: string; undo: Undo; names: string[] }
const stays = (message: string): string => /^Stays: (.+)$/m.exec(message)?.[1]?.trim() ?? '';

/** An act that was cut has an open row. The vendor says what happened, and the row is closed. */
async function settle(c: Computer): Promise<string[]> {
  const out: string[] = [];
  for (const worker of c.workers) for (const row of c.log.rows(worker.name, c.where).filter((r) => r.state === 'shipping')) {
    if (row.on !== c.on && c.now() - Date.parse(row.at) < 3_600_000) { out.push(`${worker.name}: another computer is shipping it now`); continue; }
    const live = await c.vendor.serving(worker.name), close = c.log.close(row), ours = live && (row.left ? live.id === row.version : live.id !== row.was && live.tag === row.commit.slice(0, TAG));
    const end: End = !live || (live.id === row.was && !ours) ? { state: 'nothing', version: '', why: ['it was cut before it reached anybody'] }
      : !ours ? { state: 'unsure', version: live.id, why: ['another version is live: somebody shipped by another road'] } : await verdict(c, worker, live.id, live.tag, row);
    close(end);
    out.push(`${worker.name}: the last act was cut. Its row is closed as « ${end.state} »`);
  }
  return out;
}
const boardOf = (c: Computer): Ours | undefined => c.workers.find((w) => w.folder === BOARD);
const boardServes = (c: Computer): boolean => { const board = boardOf(c); return board !== undefined && passed(landed(c.log.rows(board.name, c.where)).at(-1)); };
async function verdict(c: Computer, worker: Ours, version: string, tag: string, { was, wrong }: Pick<Row, 'was' | 'wrong'>): Promise<Verdict & End> {
  return { ...await liveCheck(questionsOf(worker, c.host, tag, boardServes(c)), version, { was, wrong }, netOf(c)), version };
}

/** The Workers in their order: each one after those that it calls. */
const inOrder = (workers: readonly Ours[]): Ours[] => orderOf({ workers: workers.map((w) => w.config) }).map((name) => workers.find((w) => w.name === name)!);

async function read(c: Computer, worker: Ours, first: boolean): Promise<{ step: Step; no: string[] }> {
  const was = landed(c.log.rows(worker.name, c.where)).at(-1) ?? null, live = await c.vendor.serving(worker.name), no: string[] = [...worker.problems];
  const known = !was || c.where === 'next' || await c.commit.past(was.commit), odd = !was && live && first ? null : disagreement(was, live?.id ?? null, known);
  if (odd) no.push(odd);
  // A Worker beside the board that nobody ever shipped: no page of an earlier release depends on it.
  if (!was && !first && (live || worker.folder === BOARD || !boardServes(c))) no.push('the log does not know it yet. For a first release, say --first "<why>"');
  const { changed, before } = was ? await c.since(was.commit, worker) : { changed: {}, before: null },
    // A Worker that nobody knows yet holds none, and each one is then said missing.
    held = (await c.vendor.secrets(worker.name).catch((e: unknown) => { if (live) throw e; return []; })).filter((name) => !FREE.includes(name));
  no.push(...settingsProblems({ now: worker.config, before, secrets: held, files: Object.keys(changed) }), ...takenDomains(worker.config, await c.vendor.domains()));
  const asked = ((worker.config.secrets as { required?: string[] } | undefined)?.required ?? []).filter((name) => !held.includes(name));
  no.push(...asked.map((name) => `the secret ${name} is missing. A person gives it: npx wrangler secret put ${name} --name ${worker.name}`));
  // A bucket that is missing throws here, before anything ships.
  for (const [bucket, { rules }] of Object.entries(await c.vendor.rules(worker.config)))
    if (/-copies(-next)?$/.test(bucket) && !rules.some((r) => r.enabled !== false && r.deleteObjectsTransition)) no.push(`the bucket ${bucket} keeps its copies for ever: give it the rule of 30 days`);
  const said = /^Undo: ([ABCD])\b/m.exec(c.commit.message)?.[1] as Undo | undefined;
  return { step: { worker, was, serving: live?.id ?? '', undo: undoOf({ closes: false, changed, before, now: worker.config, said }), names: [] }, no };
}
/** The classes of objects, once the code is built and says what it exports. */
async function classesOf(c: Computer, step: Step): Promise<string[]> {
  const { worker, was } = step, { changed, before } = was ? await c.since(was.commit, worker) : { changed: {}, before: null }, now = worker.config as Settings;
  const removed = Object.entries(now.exports ?? {}).flatMap(([name, e]) => (e.state === 'deleted' ? [name] : []));
  const { closes, problems } = classChanges({
    place: c.where, now: { settings: now, names: step.names }, files: Object.keys(changed), entry: 'src/index.ts', lines: worker.lines,
    live: { release: before && was ? { settings: before as Settings, names: was.names } : null, classes: await c.vendor.classes(worker.name, removed) },
  });
  if (closes && step.undo < 'C') step.undo = 'C';
  if (c.where === 'live' && was && step.undo !== 'A' && !stays(c.commit.message)) problems.push(`class ${step.undo}: write what a return leaves behind in the message of the commit, « Stays: … »`);
  return problems;
}

// ── The acts ──

/** One commit, one place: every question first, then one Worker at a time. The first one that is not live stops the list. */
export async function ship(c: Computer, { first = '', go }: Order): Promise<Card> {
  const live: { worker: string; version: string; was: string }[] = [], refuse = (...why: string[]): Card => ({ state: 'refused', why, live });
  if (!go) return refuse('say --go to ship, or --dry-run to build and send nothing');
  const cut = await settle(c);
  if (cut.length) return refuse(...cut, 'read it, then run this again');
  const unsaved = await c.commit.unsaved();
  if (unsaved.length) return refuse('these files are in no commit:', ...unsaved);
  const workers = inOrder(c.workers), no: string[] = [], steps: Step[] = [], net = netOf(c);
  if (first && boardServes(c) && c.where === 'live') return refuse('people hold the pages of an earlier release, so this one is not the first');
  if (c.where === 'live') for (const w of workers) { const why = rehearsed(c.log.rows(`${w.name}-next`, 'next'), c.commit.id); if (why) no.push(`${w.name}: ${why}`); }
  for (const w of workers) { const { step, no: more } = await read(c, w, Boolean(first)); steps.push(step); no.push(...more.map((why) => `${w.name}: ${why}`)); }
  if (no.length) return refuse(...no);

  const failed = await c.check();
  if (failed.length) return refuse('the check fails:', ...failed);
  c.say(await c.pages(first ? { without: first } : { from: `https://${c.host}` }));
  for (const step of steps) { step.names = await c.dry(step.worker); no.push(...(await classesOf(c, step)).map((why) => `${step.worker.name}: ${why}`)); }
  if (no.length) return refuse(...no);

  for (const [i, { worker, was, serving, undo, names }] of steps.entries()) {
    const others = steps.slice(i + 1).map((s) => s.worker);
    // The stand-in changes rarely, and the ones that call it would wait for its object.
    if (worker.folder === STAND_IN && was && passed(was) && !Object.keys((await c.since(was.commit, worker)).changed).length) { c.say(`${worker.name} did not change, and stays as it is`); continue; }
    const ask = questionsOf(worker, c.host, c.commit.id, boardServes(c)), before = was ? await askBefore(ask, net) : { was: serving, wrong: [] };
    if (!before) return { state: live.length ? 'stopped' : 'refused', why: ['our network or the vendor is down: nothing ships now'], live };
    // The questions took minutes. Somebody else may have shipped meanwhile.
    if (((await c.vendor.serving(worker.name))?.id ?? '') !== serving) return { state: live.length ? 'stopped' : 'refused',
      why: [`${worker.name}: another release went live meanwhile: start again from it`], live };
    // Another commit was live before, so « the commit » was wrong before too, and that excuses nothing.
    const wrong = before.wrong.filter((what) => !/ commit$/.test(what));
    const close = c.log.open({
      worker: worker.name, place: c.where, at: new Date(c.now()).toISOString(), on: c.on, commit: c.commit.id, was: serving, undo, stays: stays(c.commit.message), wrong,
      stores: storesOf(worker.config), names, print: '', copy: c.keep(worker), state: 'shipping', version: '', why: [],
    });
    const sent = await c.deploy(worker, Boolean(was) && !was?.left);
    if (!sent.version) { const more = await settle(c); return { state: 'stopped', why: [`${worker.name}: the deploy failed`, ...sent.said, ...more], live }; }
    if (!was && worker.folder === BOARD) await known(c);
    c.say(`${worker.name} is there, and answers its questions now. This can take some minutes.`);
    const seen = await verdict(c, worker, sent.version, c.commit.id, { was: serving, wrong });
    close({ state: seen.state, version: sent.version, why: seen.why });
    c.say(`${worker.name} · ${seen.state} · ${sent.version}${seen.why.length ? ` · ${seen.why.join(' · ')}` : ''}`);
    if (!passed({ state: seen.state } as Row)) return { ...await wrongLive(c, worker, sent.version, undo, seen), live };
    live.push({ worker: worker.name, version: sent.version, was: was?.version ?? '' });
    const rest = others.some((o) => ((o.config.services ?? []) as { service?: string }[]).some((s) => s.service === worker.name)) ? restOf(worker.config) : 0;
    if (rest) { c.say(`its objects may run the older code for ${rest} seconds, and the next Worker waits`); await c.wait(rest * 1000); }
  }
  return { state: 'shipped', why: [], live };
}
/** A new address takes some minutes to be known, and its certificate too. Nobody asks for it by its name before a public name server has it. */
const NEW_ADDRESS = 10 * 60_000;
async function known(c: Computer): Promise<void> {
  c.say(`https://${c.host} is new, and the name servers learn it now`);
  for (const end = c.now() + NEW_ADDRESS; c.now() < end; await c.wait(5000)) {
    if (await c.named(c.host) && await c.fetch(`https://${c.host}/health`, { signal: AbortSignal.timeout(10_000) }).then(() => true, () => false)) return;
  }
}
/** A version that fails its check leaves at once. What went live before it only added, so it stays. */
async function wrongLive(c: Computer, worker: Ours, version: string, undo: Undo, seen: Verdict): Promise<Pick<Card, 'state' | 'why'>> {
  const why = seen.why.map((one) => `${worker.name}: ${one}`);
  if (seen.state === 'unsure') { c.call(`${worker.name}: nobody can say whether ${short(version)} is well. Nothing goes back by itself`); return { state: 'stopped', why }; }
  if (undo === 'C' || undo === 'D') { c.call(`${worker.name} is wrong, and its class is ${undo}: nothing goes back by itself`); return { state: 'stopped', why }; }
  const r = await goBack(roadOf(c, worker), { live: version, why: seen.why.join('. ') || 'the live check failed', yes: true, go: true });
  if (r.state !== 'back') c.call(`${worker.name} is wrong, and the way back says « ${r.state} »`);
  return { state: r.state === 'back' ? 'returned' : 'stopped', why: [...why, `the way back: ${r.state}`, ...r.why, ...r.next] };
}

const roadOf = (c: Computer, worker: Ours): Parameters<typeof goBack>[0] => ({
  rows: c.log.rows(worker.name, c.where), on: c.on, now: () => new Date(c.now()).toISOString(),
  // An open line of the board comes back by itself, and a draft is saved as it is written.
  busy: () => Promise.resolve([]), seen: (target) => c.vendor.seen(worker.name, target), open: (row) => c.log.open(row), deploy: (version, message) => c.vendor.deploy(worker.name, version, message),
  triggers: (target) => c.triggers(target, worker), check: async (version, was, wrong) => verdict(c, worker, version, (await c.vendor.serving(worker.name))?.tag ?? '', { was, wrong }),
});

/** Asked before a return: `drill` says that the version that is left is a good one, so somebody may come back to it. */
export interface Asked { readonly why: string; readonly to?: string; readonly only?: string; readonly drill?: boolean; readonly go: boolean }
/** Whether the log holds one commit alone for this Worker. */
const isNew = (c: Computer, worker: Ours): boolean => new Set(landed(c.log.rows(worker.name, c.where)).map((r) => r.commit)).size === 1;
/** The board first and the seal after: the ones that call leave before the ones that answer. Every row and every file stays. */
export async function back(c: Computer, { why, to, only, drill = false, go }: Asked): Promise<{ state: Return['state'] | 'refused'; why: string[] }> {
  const cut = go ? await settle(c) : [];
  if (cut.length) return { state: 'refused', why: [...cut, 'read it, then run this again'] };
  const all = inOrder(c.workers).reverse().filter((w) => w.folder !== STAND_IN && (!only || w.folder === only));
  // It came with this commit, so it stays: what it serves goes back alone.
  const stay = only ? [] : all.filter((w) => w.folder !== BOARD && isNew(c, w)), asked = all.filter((w) => !stay.includes(w));
  const out = stay.map((w) => `${w.name} · stays: there is no earlier commit to go back to`);
  if (!asked.length || (to && asked.length > 1)) return { state: 'refused', why: ['--to names one version of one Worker: say --only bbs, --only seal or --only telemetry with it'] };
  let state: Return['state'] = 'none';
  for (const worker of asked) {
    const live = await c.vendor.serving(worker.name);
    if (!live) return { state: 'none', why: [...out, `${worker.name}: the vendor does not know it`] };
    const r = await goBack(roadOf(c, worker), { live: live.id, why, ...(to ? { to } : {}), drill, go });
    state = r.state;
    out.push(`${worker.name} · ${r.state}${r.to ? ` · ${short(live.id)} → ${short(r.to.version)} of ${r.to.at.slice(0, 16)}, commit ${r.to.commit.slice(0, TAG)}` : ''}`, ...r.why, ...r.next);
    if (r.state === 'plan' || r.state === 'back') { if (worker === asked.at(-1)) out.push(...r.stays.map((one) => `stays: ${one}`)); continue; }
    return { state, why: out };
  }
  return { state, why: out };
}

/** In the practice place, each Worker that can go back does it once and comes again, by the road that a live return takes. The live release asks for it. */
export async function drill(c: Computer): Promise<{ state: 'proved' | 'first' | 'one-way' | 'failed'; why: string[] }> {
  const walk: Ours[] = [], now = new Map<string, Kept>(), out: string[] = [];
  let none: 'first' | 'one-way' = 'first';
  for (const w of inOrder(c.workers).reverse().filter((one) => one.folder !== STAND_IN)) {
    const rows = landed(c.log.rows(w.name, c.where)), last = rows.at(-1);
    if (!last) return { state: 'failed', why: [`${w.name}: nothing is there`] };
    // Every class is new in a first release, so its class is C, and there is nothing to cross.
    if (!rows.some((r) => r.commit !== last.commit && passed(r))) { out.push(`${w.name}: there is no earlier commit to go back to`); continue; }
    if (last.undo === 'C' || last.undo === 'D') { none = 'one-way'; out.push(`${w.name}: class ${last.undo}, and no return crosses it`); continue; }
    now.set(w.name, last); walk.push(w);
  }
  if (!walk.length) return { state: none, why: out };
  const turn = async (list: readonly Ours[], to: (w: Ours) => string, what: string): Promise<boolean> => {
    for (const w of list) {
      const live = await c.vendor.serving(w.name), r = await goBack(roadOf(c, w), { live: live?.id ?? '', to: to(w), why: `drill: ${what}`, drill: true, go: true });
      out.push(`${w.name} · ${what} · ${r.state}`, ...r.why);
      if (r.state !== 'back') return false;
    }
    return true;
  };
  const older = (w: Ours): string => landed(c.log.rows(w.name, c.where)).filter((r) => r.commit !== now.get(w.name)!.commit && passed(r)).at(-1)!.version;
  const well = await turn(walk, older, 'the commit before') && await turn([...walk].reverse(), (w) => now.get(w.name)!.version, 'this commit again');
  return { state: well ? 'proved' : 'failed', why: out };
}

/** A row for a version that went live by another road, such as a secret that took a new value. The same questions are asked of it. */
export async function note(c: Computer, { why, only = '', go }: Pick<Asked, 'why' | 'only' | 'go'>): Promise<{ state: Row['state'] | 'refused'; why: string[] }> {
  const worker = c.workers.find((w) => w.folder === only);
  if (!worker || !why.trim()) return { state: 'refused', why: ['--note "<why>" needs --only bbs, --only seal or --only telemetry'] };
  const cut = await settle(c), live = await c.vendor.serving(worker.name), was = landed(c.log.rows(worker.name, c.where)).at(-1);
  if (cut.length || !live) return { state: 'refused', why: cut.length ? cut : ['the vendor does not know this Worker'] };
  if (!was) return { state: 'refused', why: ['the log has no row before it: ship a first release'] };
  if (was.version === live.id) return { state: was.state, why: ['the log ends on this version already'] };
  if (live.tag && live.tag !== was.commit.slice(0, TAG)) return { state: 'refused', why: [`it holds the commit ${live.tag}, and the log ends on ${was.commit.slice(0, TAG)}: this is another code`] };
  if (!go) return { state: 'shipping', why: [`${worker.name}: ${short(live.id)} would follow ${short(was.version)}, with the same commit`] };
  const { file: _, left: __, bad: ___, ...same } = was, seen = await verdict(c, worker, live.id, '', { was: was.version, wrong: [] });
  c.log.open({ ...same, at: new Date(c.now()).toISOString(), on: c.on, was: was.version, undo: 'A', stays: '', wrong: [], state: 'shipping', version: '', why: [] })({ state: seen.state,
    version: live.id, why: [why, ...seen.why] });
  return { state: seen.state, why: [`${worker.name}: ${short(live.id)} follows ${short(was.version)}`, ...seen.why] };
}
