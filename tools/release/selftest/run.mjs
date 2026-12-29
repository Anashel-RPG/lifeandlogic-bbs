// follows: proof, undo, release
// Proves publish.mjs whole, with real files, real Git, real bundles and real rows, and with the vendor and the network played.
//   node tools/release/selftest/run.mjs
// It works in a folder of its own under the temporary one, on a copy of this repository, and it removes that folder at the end.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const FROM = resolve(import.meta.dirname, '../../..'), TOP = mkdtempSync(join(realpathSync(tmpdir()), 'bbs-release-')), REPO = join(TOP, 'repo'), STATE = join(TOP, 'vendor'),
  PRIVATE = join(TOP, 'private');
const TOKEN = `invented-sign-in-${crypto.randomUUID()}`, ACCOUNT = '1'.repeat(32), HOST = 'board.club.test', NEXT = 'board-next.club.test', PLACE = join(PRIVATE, 'place.json'), links = [];
const BAD = [];
function part(name, work) {
  const start = Date.now();
  try {
    work();
    console.log(`true   ${name} (${Date.now() - start} ms)`);
  } catch (e) {
    BAD.push(name);
    console.log(`FALSE  ${name}\n${e?.stack ?? e}`);
  }
}
const edit = (file, change) => { const at = join(REPO, file), was = readFileSync(at, 'utf8'), now = change(was); assert.notEqual(now, was, `${file} did not change`); writeFileSync(at, now); };
const WHO = ['-c', 'user.name=Test', '-c', 'user.email=test@example.test', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false'];
function git(...args) {
  const r = spawnSync('git', [...WHO, ...args], { cwd: REPO, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trimEnd();
}
const commit = (message) => { git('add', '-A'); git('commit', '-q', '-m', message); return git('rev-parse', 'HEAD'); };
const vendor = () => JSON.parse(readFileSync(join(STATE, 'vendor.json'), 'utf8')), live = (name) => { const w = vendor().workers[name]; return w.versions.find((v) => v.id === w.serving); };

/** The command, as a person types it. `place`: the private file, or nothing. */
function publish(words, { place = PLACE, code = 0 } = {}) {
  const env = { ...process.env, NODE_OPTIONS: `--import ${pathToFileURL(join(REPO, 'tools/release/selftest/net.mjs')).href}`, ...(place ? { BBS_PLACE: place } : {}) };
  // A temporary folder of its own, so its lock is not the one of a real release on this computer.
  for (const name of ['TEMP', 'TMP', 'TMPDIR']) env[name] = join(TOP, 'temporary');
  for (const name of Object.keys(env)) if (/^(CLOUDFLARE|CF)_/.test(name) || (!place && name === 'BBS_PLACE')) delete env[name];
  const r = spawnSync(process.execPath, ['publish.mjs', ...words], { cwd: REPO, env, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 }), out = `${r.stdout}${r.stderr}`;
  assert.equal(r.status, code, `publish.mjs ${words.join(' ')} ended with ${r.status}:\n${out}`);
  assert.ok(!out.includes(TOKEN), 'the sign-in was printed');
  for (const folder of ['bbs', 'seal', 'stand-in', 'telemetry']) assert.ok(!existsSync(join(REPO, 'workers', folder, 'wrangler.live.jsonc')), `the settings of the place stayed in workers/${folder}`);
  assert.equal(git('status', '--porcelain').split('\n').map((l) => l.trim().split(' ').at(-1)).filter((f) => f && !spoiled.includes(f)).join(), '', 'the command left something in the repository');
  return out;
}
const spoiled = [];

try {
  // A copy with a Git of its own, the same packages, and a deploy tool that is played.
  for (const dir of [REPO, STATE, PRIVATE, join(TOP, 'temporary'), join(REPO, 'node_modules')]) mkdirSync(dir, { recursive: true });
  const skip = /^(node_modules|\.git|\.index|\.wrangler|dist|\.try|workers[\\/][^\\/]+[\\/]public)([\\/]|$)/;
  cpSync(FROM, REPO, { recursive: true, filter: (f) => !skip.test(relative(FROM, f)) });
  const packages = realpathSync(join(FROM, 'node_modules'));
  for (const name of readdirSync(packages)) {
    if (name === 'wrangler' || !statSync(join(packages, name)).isDirectory()) continue;
    links.push(join(REPO, 'node_modules', name));
    symlinkSync(join(packages, name), links.at(-1), 'junction');
  }
  const tool = join(REPO, 'node_modules/wrangler'), real = join(packages, 'wrangler');
  mkdirSync(join(tool, 'bin'), { recursive: true });
  writeFileSync(join(tool, 'package.json'), JSON.stringify({ name: 'wrangler', version: JSON.parse(readFileSync(join(real, 'package.json'), 'utf8')).version, main: 'index.cjs' }));
  writeFileSync(join(tool, 'index.cjs'), `module.exports = require(${JSON.stringify(real)});\n`);
  writeFileSync(join(tool, 'bin/wrangler.js'), `import(${JSON.stringify(pathToFileURL(join(REPO, 'tools/release/selftest/tool.mjs')).href)});\n`);
  writeFileSync(join(STATE, 'real-tool'), join(real, 'bin/wrangler.js'));
  writeFileSync(join(STATE, 'where.json'), JSON.stringify({ TOKEN, ACCOUNT, HOSTS: { [HOST]: 'll-bbs', [NEXT]: 'll-bbs-next' } }));
  const holds = { 'll-bbs': ['SESSION_SECRET_1', 'OPERATORS'], 'll-bbs-seal': ['NAMES_SECRET_1'] }, first = { id: 'made-by-a-secret', tag: '' };
  const workers = { ...holds, 'll-bbs-next': holds['ll-bbs'], 'll-bbs-seal-next': holds['ll-bbs-seal'], 'll-bbs-stand-in-next': ['SEED'] };
  writeFileSync(join(STATE, 'vendor.json'), JSON.stringify({
    workers: Object.fromEntries(Object.entries(workers).map(([name, secrets]) => [name, { secrets, serving: first.id, versions: [first] }])),
    buckets: ['', '-next'].flatMap((end) => [`ll-bbs-files${end}`, `ll-bbs-copies${end}`]),
  }));
  writeFileSync(PLACE, JSON.stringify({ account: ACCOUNT, host: HOST, practice: NEXT, mail: `The club <board@${HOST}>`, vault: { store: '2'.repeat(32), mail: 'resend__club' },
    vars: { BOARD: 'The club' } }));
  // The check has its own proof, and it would run every test of the project here.
  edit('package.json', (t) => t.replace('"check": "node hub-core/check/run.mjs"', '"check": "node tools/release/selftest/check.mjs"'));
  writeFileSync(join(REPO, 'tools/release/selftest/check.mjs'),
    "import { existsSync } from 'node:fs';\nconsole.log(`the check of ${process.argv.slice(2).join(' ')}`);\nprocess.exitCode = existsSync('../fail') ? 1 : 0;\n");
  edit('workers/bbs/build.mjs', (t) => t.replace(/^(\/\/ follows:.*\n)/, "$1import '../../tools/release/selftest/net.mjs';\n"));
  const ignored = readFileSync(join(REPO, '.gitignore'), 'utf8').trimEnd();
  if (!ignored.includes('wrangler.live')) writeFileSync(join(REPO, '.gitignore'), `${ignored}\nworkers/*/wrangler.live.jsonc\n`);
  git('init', '-q');
  const one = commit('The first commit');

  part('without a word it does nothing, and without a place it ships nothing', () => {
    assert.match(publish([], { code: 1 }), /say the place first/);
    assert.match(publish(['live', '--go'], { place: '', code: 1 }), /BBS_PLACE names no file/);
  });
  part('a dry run of a stranger takes the invented place, runs the check, builds both places and sends nothing', () => {
    for (const where of ['live', 'next']) assert.match(publish([where, '--dry-run'], { place: '' }), /The check passes[^]*Nothing was sent/);
    assert.equal(live('ll-bbs').id, first.id);
  });
  part('nothing goes live before the practice place', () => { assert.match(publish(['live', '--go', '--first', 'a new board'], { code: 1 }), /does not serve the practice place/); });
  part('a first release goes to the practice place, then to the live one, with the addresses of the place', () => {
    assert.match(publish(['next', '--go', '--first', 'a new board']), /shipped · next[^]*the way back · first/);
    assert.match(publish(['live', '--go', '--first', 'a new board']), /check of commit \w+ passed \d+ minutes ago[^]*shipped · live/);
    const board = live('ll-bbs').config, seal = live('ll-bbs-seal').config, next = live('ll-bbs-next').config;
    assert.deepEqual([board.account_id, board.routes[0].pattern, board.vars.HOSTS, board.vars.BOARD], [ACCOUNT, HOST, HOST, 'The club']);
    assert.deepEqual([seal.secrets_store_secrets[0].secret_name, next.routes[0].pattern, next.secrets_store_secrets], ['resend__club', NEXT, undefined]);
    // The practice place plays a portal and a chat, and their names are invented on purpose.
    const left = JSON.stringify([board, seal, next]).replaceAll(/\b(portal|chat)\.example\.com/g, '').match(/[\w.-]*example\.com/g);
    assert.deepEqual(left, null);
    // The listener goes to the practice place, and to people only once the file of the place says so.
    assert.deepEqual([board.tail_consumers ?? [], JSON.stringify(board).includes('TELEMETRY'), vendor().workers['ll-bbs-telemetry']], [[], false, undefined]);
    assert.deepEqual([next.tail_consumers, live('ll-bbs-telemetry-next').tag], [[{ service: 'll-bbs-telemetry-next' }], one.slice(0, 12)]);
    for (const [name, host] of [['ll-bbs', HOST], ['ll-bbs-next', NEXT]]) {
      const folder = join(STATE, 'public', live(name).id), html = readdirSync(folder, { recursive: true }).filter((f) => f.endsWith('.html')).map((f) => readFileSync(join(folder, f), 'utf8'));
      assert.ok(readFileSync(join(folder, 'index.html'), 'utf8').includes(`https://${host}/`), `the page of ${name} does not say its own address`);
      assert.ok(html.every((text) => !text.includes('example.com')), `a page of ${name} holds the invented address`);
    }
  });
  if (BAD.length) throw new Error('the first release is not there, so nothing after it can be tried');
  const files = () => readdirSync(join(STATE, 'public', live('ll-bbs').id, 'assets')), had = files(), was = live('ll-bbs').id;
  edit('workers/bbs/app/board.ts', (t) => t.replace('void start(parts);', "document.documentElement.dataset.selftest = 'newer';\nvoid start(parts);"));
  part('a file in no commit stops it', () => {
    spoiled.push('workers/bbs/app/board.ts');
    assert.match(publish(['next', '--go'], { code: 1 }), /in no commit/);
    spoiled.length = 0;
  });
  const two = commit('A newer page');
  part('a check that fails stops it', () => {
    writeFileSync(join(TOP, 'fail'), '');
    assert.match(publish(['next', '--go'], { code: 1 }), /the check fails/);
    rmSync(join(TOP, 'fail'));
  });
  part('the next release goes back once and comes again in the practice place, then goes live and keeps the earlier files of the page', () => {
    assert.match(publish(['next', '--go']), /did not change, and stays[^]*the way back · proved/);
    assert.match(publish(['live', '--go']), /shipped · live/);
    assert.equal(live('ll-bbs').tag, two.slice(0, 12));
    const now = files();
    assert.ok(now.length > had.length && had.every((f) => now.includes(f)), 'an open page lost its files');
  });
  part('the version before goes back live, then the new commit again', () => {
    assert.match(publish(['live', '--back']), /^plan/);
    assert.equal(live('ll-bbs').tag, two.slice(0, 12));
    assert.match(publish(['live', '--back', '--drill', '--go']), /^back/);
    assert.deepEqual([live('ll-bbs').id, live('ll-bbs').tag, live('ll-bbs-seal').tag], [was, one.slice(0, 12), one.slice(0, 12)]);
    assert.match(publish(['live', '--go']), /shipped · live/);
    assert.equal(live('ll-bbs').tag, two.slice(0, 12));
  });
  part('a new secret is written in the log, and a release refuses until it is', () => {
    const state = vendor(), w = state.workers['ll-bbs'], id = 'made-by-another-secret';
    w.versions.push({ ...live('ll-bbs'), id });
    w.serving = id;
    cpSync(join(STATE, 'public', live('ll-bbs').id), join(STATE, 'public', id), { recursive: true });
    writeFileSync(join(STATE, 'vendor.json'), JSON.stringify(state));
    assert.match(publish(['live', '--go'], { code: 1 }), /by another road/);
    assert.match(publish(['live', '--note', 'a new operator', '--only', 'bbs', '--go']), /^live/);
    assert.match(publish(['live', '--log']), new RegExp(`ll-bbs · live · ${id}`));
  });
  part('the log stands in the private folder, and holds no sign-in', () => {
    const log = join(PRIVATE, 'releases'), all = readdirSync(log, { recursive: true }).filter((f) => f.endsWith('.json'));
    assert.ok(all.length > 20);
    for (const f of all) assert.ok(!readFileSync(join(log, f), 'utf8').includes(TOKEN));
  });
} finally {
  // A linked package is taken away as a link: what it points to is never touched.
  const there = (link) => lstatSync(link, { throwIfNoEntry: false });
  for (const link of links) if (there(link)) unlinkSync(link);
  assert.ok(!links.some(there), `the folder ${TOP} still holds links, so it stays`);
  rmSync(TOP, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(BAD.length ? `${BAD.length} false` : 'all true');
process.exitCode = BAD.length ? 1 : 0;
