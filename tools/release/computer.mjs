// follows: release, place, vault
// What road.ts asks of this computer: git, the check, the build, the deploy tool, the log. It holds no rule of its own.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { Resolver } from 'node:dns/promises';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, hostname, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { readersOf, signInOf } from '#hub-core/release/computer';
import { clean, logOf, vendorOf } from '#hub-core/release/gate';
import { shared } from '#hub-core/release/practice';
import { changedToo, knownTo, liveOf, nextOf, ownOf } from './settings.ts';

const ROOT = resolve(import.meta.dirname, '../..'), TOOL = join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), TAG = 12;
/** The files of a place that may stand beside its private file: its User Guide, and the mark of its portal. Without them, the board gives those of the repository. */
const OWN = { BBS_GUIDE: 'Life-and-Logic-BBS-User-Guide.pdf', BBS_PORTAL_MARK: 'portal-site.png' };
/** The one name that a written settings file has. Git never holds it, and it leaves as soon as the tool has read it. */
const WRITTEN = 'wrangler.live.jsonc';
const say = (line) => console.log(line);
const json = (file) => JSON.parse(readFileSync(file, 'utf8')), last = (text) => text.trim().split('\n').slice(-20);

const run = (command, { cwd = ROOT, env }) => new Promise((done) => {
  const [file, ...args] = command, child = spawn(file, args, { cwd, env, windowsHide: true, shell: process.platform === 'win32' && file === 'npm' });
  let out = '', err = '';
  child.stdout.on('data', (b) => { out += b; });
  child.stderr.on('data', (b) => { err += b; });
  child.on('error', (e) => done({ ok: false, out: '', all: e.message }));
  child.on('close', (code) => done({ ok: code === 0, out, all: `${out}${err}` }));
});

/** One release at a time on this computer. A lock whose program is gone is given back. */
export function lock(at = join(tmpdir(), 'll-bbs-release.lock')) {
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  for (let i = 0; i < 2; i++) {
    try { writeFileSync(at, String(process.pid), { flag: 'wx' }); process.on('exit', () => rmSync(at, { force: true })); return; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    const pid = Number(readFileSync(at, 'utf8'));
    if (pid && alive(pid)) throw new Error(`another release runs on this computer, in program ${pid}`);
    rmSync(at, { force: true });
  }
  throw new Error('another release has just started on this computer');
}

/**
 * `place` is the private file, read and checked, and `beside` its folder. `checks` is the command of the one check.
 * A dry run skips sign-in, omits the vendor client and supplies a fetch function that rejects every call.
 */
export async function computerOf({ where, place, beside, checks, dry }) {
  const work = mkdtempSync(join(tmpdir(), 'll-bbs-')), home = join(work, 'home'), read = readersOf(join(ROOT, 'package.json')), written = new Set();
  mkdirSync(home);
  const tidy = () => { for (const file of written) rmSync(file, { force: true }); rmSync(work, { recursive: true, force: true }); };
  process.on('exit', tidy);
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(130));
  const pinned = json(join(ROOT, 'package.json')).devDependencies.wrangler, has = json(join(dirname(TOOL), '../package.json')).version;
  if (pinned !== has) throw new Error(`the deploy tool is ${has}, and this project pins ${pinned}: run npm ci`);

  const env = { ...clean(process.env, home), WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' };
  const git = async (...args) => { const r = await run(['git', '-c', 'core.fsmonitor=false', '-c', 'core.quotepath=false', ...args], { env });
    if (!r.ok) throw new Error(`git ${args[0]}: ${last(r.all).join(' ')}`); return r.out; };
  const signIn = dry ? null : signInOf([TOOL]);
  /** The deploy tool alone receives the sign-in, for one command, and what it prints is read without it. */
  const tool = async (args, more = {}) => {
    const key = signIn ? await signIn() : '', r = await run([process.execPath, TOOL, ...args],
      { env: { ...env, ...more, ...(key ? { CLOUDFLARE_API_TOKEN: key, CLOUDFLARE_ACCOUNT_ID: place.account } : {}) } });
    return { ...r, all: key ? r.all.replaceAll(key, '…') : r.all };
  };

  // ── The settings of this place ──
  /** Writes settings beside the ones of the repository, for as long as `use` reads them. */
  const laid = async (folder, config, use) => {
    const file = join(ROOT, 'workers', folder, WRITTEN);
    written.add(file);
    writeFileSync(file, JSON.stringify(config, null, 2));
    try { return await use(file); } finally { rmSync(file, { force: true }); written.delete(file); }
  };
  /** `raw` and `practice` give the two files of a Worker, as they are here or as an earlier commit held them. */
  const settle = async (folder, raw, practice, use, held = place, listens = existsSync(join(ROOT, 'workers/telemetry/wrangler.jsonc'))) => {
    const file = raw(folder), live = liveOf(folder, file, raw('bbs'), held, where === 'next' || undefined, listens && (where === 'next' || held.telemetry?.live === true));
    if (where === 'live' || folder === 'stand-in') return use(live, async () => { const again = await laid(folder, live, (at) => ({ raw: read.raw(at) })); return changedToo(file, again.raw); });
    const own = ownOf(practice(folder), place), next = nextOf(live, own);
    return use(next, async () => {
      const seen = async (config) => laid(folder, config, (at) => read.seen(at));
      return [...changedToo(file, live), ...shared(await seen(live), await seen(next), own)];
    });
  };
  const here = { raw: (folder) => read.raw(join(ROOT, 'workers', folder, 'wrangler.jsonc')), practice: (folder) => json(join(ROOT, 'workers', folder, 'practice.json')) };
  // The listener goes live by a line of the file of the place, and by nothing else.
  const folders = where === 'next' ? ['stand-in', 'seal', 'telemetry', 'bbs'] : ['seal', ...(place.telemetry?.live === true ? ['telemetry'] : []), 'bbs'], files = new Map(), workers = [];
  for (const folder of folders) workers.push(await settle(folder, here.raw, here.practice, async (config, check) => {
    files.set(folder, config);
    const problems = await check(), seen = await laid(folder, config, (at) => read.seen(at)), lines = join(ROOT, 'workers', folder, 'classes.json');
    if (where === 'next' && !String(config.name).endsWith('-next')) problems.push(`« ${config.name} » does not end in « -next »`);
    return { name: String(config.name), folder, config: seen, problems, lines: existsSync(lines) ? json(lines) : [] };
  }));

  const id = (await git('rev-parse', 'HEAD').catch((e) => { if (dry) return ''; throw e; })).trim(), message = id ? await git('log', '-1', '--format=%B', id) : '', held = new Map();
  const show = (commit, path) => git('show', `${commit}:${path}`).catch(() => '');
  /** The settings of an earlier commit in this place. They are written in our work folder, and nothing ships from there. */
  async function before(commit, folder) {
    const old = join(work, commit.slice(0, TAG)), raws = {}, practices = {};
    for (const name of new Set([folder, 'bbs'])) {
      mkdirSync(join(old, name), { recursive: true });
      const text = await show(commit, `workers/${name}/wrangler.jsonc`), own = await show(commit, `workers/${name}/practice.json`);
      if (!text) return null;
      writeFileSync(join(old, name, 'wrangler.jsonc'), text);
      raws[name] = read.raw(join(old, name, 'wrangler.jsonc'));
      practices[name] = own ? JSON.parse(own) : null;
    }
    return settle(folder, (name) => raws[name], (name) => practices[name], (config) => { const at = join(old, folder, 'place.jsonc'); writeFileSync(at, JSON.stringify(config)); return read.seen(at);
      }, knownTo(raws.bbs, place), Boolean(await show(commit, 'workers/telemetry/wrangler.jsonc')));
  }
  const log = beside ? resolve(beside, place.log ?? 'releases') : join(work, 'log'), copies = join(log, 'copies'), stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
  if (!relative(ROOT, log).startsWith('..') && !/^[A-Za-z]:/.test(relative(ROOT, log))) throw new Error('the log holds the addresses of the place, so its folder stands outside the repository');
  const net = { fetch: (url, init) => fetch(url, init), wait: (ms) => new Promise((go) => setTimeout(go, ms)), now: () => Date.now() };

  return {
    where, host: where === 'live' ? place.host : place.practice, on: createHash('sha256').update(hostname()).digest('hex').slice(0, 8), workers, tidy, ...net,
    ...(dry ? { fetch: () => Promise.reject(new Error('a dry run asks nobody')) } : { vendor: vendorOf({ account: place.account, signIn, fetch: net.fetch }) }),
    log: logOf({ log, now: net.now }),
    named(host) { const ask = new Resolver({ timeout: 5000, tries: 1 }); ask.setServers(['1.1.1.1', '1.0.0.1']); return ask.resolve4(host).then((all) => all.length > 0, () => false); },
    commit: {
      id, message, unsaved: async () => (await git('status', '--porcelain')).split('\n').filter(Boolean),
      past: (commit) => git('merge-base', '--is-ancestor', commit, id).then(() => true, () => false),
    },
    since(commit, { folder }) {
      const name = `${folder} ${commit}`;
      if (!held.has(name)) held.set(name, (async () => {
        const top = `workers/${folder}/`, names = (await git('diff', '-z', '--name-only', '--no-renames', commit, id, '--', top, 'hub-core')).split('\0').filter(Boolean);
        // The page and its drawings run in no object: their names count, and their words are not read.
        const text = async (path) => (/^workers\/bbs\/(app|art|pages)\//.test(path) ? { was: '', now: '' } : { was: await show(commit, path), now: await show(id, path) });
        const changed = {};
        for (const path of names) changed[path.startsWith(top) ? path.slice(top.length) : path] = await text(path);
        return { changed, before: await before(commit, folder) };
      })());
      return held.get(name);
    },
    async check() {
      // The check reads one commit, and a commit never changes, so the live place takes the word that the practice place got. It is asked again after half a day.
      const file = join(log, 'checked', `${id}.json`), was = existsSync(file) ? json(file) : null, ago = was ? net.now() - was.at : 0;
      if (was?.node === process.version && ago >= 0 && ago < 43_200_000) { say(`The check of commit ${id.slice(0, TAG)} passed ${Math.round(ago / 60_000)} minutes ago.`); return []; }
      say(`The check of commit ${id.slice(0, TAG)} begins. It can take a quarter of an hour.`);
      const r = await run([...checks, '--', '--commit', id], { env: { ...env, NPM_CONFIG_CACHE: process.env.NPM_CONFIG_CACHE ?? join(homedir(), '.npm') } });
      if (r.ok) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify({ at: net.now(), node: process.version })); }
      return r.ok ? [] : last(r.all);
    },
    // The build writes the address of the board in its pages, and reads it in the settings that are laid here.
    pages: (how) => laid('bbs', files.get('bbs'), async () => {
      say('from' in how ? 'The page is being built, with the files of the version that is live.' : 'The page is being built.');
      const own = Object.fromEntries(Object.entries(OWN).filter(([, name]) => beside && existsSync(join(beside, name))).map(([key, name]) => [key, resolve(beside, name)]));
      const r = await run([process.execPath, 'workers/bbs/build.mjs', ...('from' in how ? ['--from', how.from] : ['--without', how.without])], { env: { ...env, ...own } });
      if (!r.ok) throw new Error(`the page was not built\n${last(r.all).join('\n')}`);
      return r.out.trim();
    }),
    dry: ({ folder, name }) => laid(folder, files.get(folder), async (file) => {
      say(`${name} is being built.`);
      const out = join(work, 'dry', folder), meta = join(work, `${folder}.meta.json`);
      const r = await run([process.execPath, TOOL, 'deploy', '--dry-run', '--config', file, '--outdir', out, '--metafile', meta], { env });
      if (!r.ok) throw new Error(`workers/${folder} was not built\n${last(r.all).join('\n')}`);
      return Object.values(json(meta).outputs).find((o) => o.entryPoint)?.exports ?? [];
    }),
    deploy: ({ folder, name }, strict) => laid(folder, files.get(folder), async (file) => {
      say(`${name} is being sent.`);
      const told = join(work, `${folder}.told.json`), args = ['deploy', '--config', file, ...(strict ? ['--strict'] : []), '--tag', id.slice(0, TAG), '--message', `commit ${id}`];
      rmSync(told, { force: true });
      const r = await tool(args, { WRANGLER_OUTPUT_FILE_PATH: told });
      const line = existsSync(told) ? readFileSync(told, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((l) => l.type === 'deploy') : null;
      return { version: r.ok ? line?.version_id ?? '' : '', said: last(r.all) };
    }),
    keep({ folder, name }) {
      const file = `${name}.${stamp()}-${id.slice(0, TAG)}.json`;
      mkdirSync(copies, { recursive: true });
      writeFileSync(join(copies, file), JSON.stringify(files.get(folder), null, 2));
      return file;
    },
    async triggers({ copy }, { folder }) {
      const file = join(copies, basename(copy)), part = (c) => JSON.stringify([c.routes, c.triggers]);
      if (!copy || !existsSync(file)) return ['our own copy of its settings is not here, so its addresses and its schedules stayed as they were'];
      const old = json(file);
      if (part(old) === part(files.get(folder))) return [];
      const r = await laid(folder, old, (at) => tool(['triggers', 'deploy', '--config', at]));
      return r.ok ? [] : ['its addresses and its schedules were not set back', ...last(r.all)];
    },
    say, call: (text) => console.error(`A PERSON IS NEEDED · ${text}`),
  };
}
