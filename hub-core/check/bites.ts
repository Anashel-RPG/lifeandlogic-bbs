// follows: proof, place, simple
/// <reference path="../node.d.ts" />
// The half of the tests that runs on plain Node: their setting, and the bites. No Worker imports this file.
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { argv, cwd, env, execPath, exit } from 'node:process';

type Value = string | number | boolean | null | Value[] | { [name: string]: Value };
/** What is read here of the production configuration. `unstable_readConfig` of wrangler gives it. */
export interface Production {
  main?: string | undefined; compatibility_date?: string | undefined; compatibility_flags?: string[] | undefined;
  vars?: Record<string, unknown> | undefined; secrets?: { required?: string[] | undefined } | undefined; targetEnvironment?: string | undefined;
}
export interface Cut {
  /** Values invented for the tests, of the same type as in production. One for each secret, and one for each name of the private files of this computer. */
  keys?: Record<string, Value>;
  /** Each thing that is not as in production, with its reason. */
  differs?: Record<string, string>;
  /** The newest date that the test runtime knows, when production is dated later. */
  date?: string;
  /** The environment of the settings file. `production` must have been read for the same one. */
  environment?: string;
}

const PRIVATE = /^\.(dev\.vars|env)(?!.*\.example$)(\.|$)/, CODE = /(?<!\.d)\.(ts|tsx|mts|js|mjs|jsx)$/, NODE_IS_ON = '2026-08-04';
// A line of a private file as the runtime reads it, its value included: the second line of a long key is not a name, and must not be printed.
const PRIVATE_LINE = /^\s*(?:export\s+)?([\w.-]+)(?:\s*=\s*?|:\s+?)(?:\s*'(?:\\'|[^'])*'|\s*"(?:\\"|[^"])*"|\s*`(?:\\`|[^`])*`|[^#\r\n]+)?/gm;
const remoteIn = (x: unknown, at: string): string[] => typeof x !== 'object' || x === null ? [] : [
  ...('remote' in x && x.remote === true ? [at] : []), ...Object.entries(x).flatMap(([name, value]) => remoteIn(value, at ? `${at}.${name}` : name))];

/** The nearest file or folder of this name, from a folder and up. */
function above(folder: string, name: string): string | null {
  const here = join(folder, name);
  return existsSync(here) ? here : dirname(folder) === folder ? null : above(dirname(folder), name);
}
const asCode = (path: string) => ['', '.ts', '.tsx', '.mts', '.js', '.mjs', '.jsx', '/index.ts', '/index.js'].flatMap((end) => [path + end, (path + end).replace(/\.js$/, '.ts')]).find((f) => CODE.test(f) && existsSync(f));

/** Our own code that production runs: what `main` imports, by a path, by a private name `#…`, or from a neighbour package. Installed packages are not read. */
function reached(main: string): Map<string, string> {
  const seen = new Map<string, string>(), next = [main];
  for (let path = next.pop(); path !== undefined; path = next.pop()) {
    const file = asCode(path);
    if (!file || seen.has(file)) continue;
    const code = readFileSync(file, 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, '').replace(/\b(import|export)\s+type\s[^;'"]*?from\s*['"][^'"]+['"]/g, '');
    seen.set(file, code);
    for (const [, name = ''] of code.matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      if (name.startsWith('.')) next.push(join(dirname(file), name));
      else if (name.startsWith('#')) {
        const card = above(dirname(file), 'package.json');
        const names = card ? (JSON.parse(readFileSync(card, 'utf8')) as { imports?: Record<string, unknown> }).imports ?? {} : {};
        for (const [key, to] of Object.entries(names)) {
          const [start = '', end] = key.split('*');
          if (typeof to === 'string' && (end === undefined ? name === key : name.startsWith(start) && name.endsWith(end))) next.push(join(dirname(card!), to.replace('*', name.slice(start.length, end ? -end.length : undefined))));
        }
      } else if (!/^(node|cloudflare):/.test(name)) {
        const pack = above(dirname(file), join('node_modules', ...name.split('/').slice(0, name.startsWith('@') ? 2 : 1))), real = pack && realpathSync(pack);
        if (real && !INSTALLED.test(real)) next.push(...readdirSync(real, { recursive: true }).filter((f) => CODE.test(f) && !/(^|[\\/])(node_modules|dist|tests?|\.wrangler)[\\/]|\.test\./.test(f)).map((f) => join(real, f)));
      }
    }
  }
  return seen;
}

/** The options of cloudflareTest(): the production file, with the outside closed. It throws, with every reason, before a test starts. */
export function cutSetting(configPath: string, production: Production, { keys = {}, differs = {}, date, environment }: Cut = {}) {
  const folder = dirname(resolve(configPath)), vars = production.vars ?? {};
  const wrong = remoteIn(production, '').map((at) => `${at} is remote: a test would write in the real store. Take the mark « remote » out of this file, production does not read it`);
  if (production.targetEnvironment !== environment) wrong.push(`the settings were read for the environment « ${production.targetEnvironment ?? 'none'} » and the tests run « ${environment ?? 'none'} »: give the same one to unstable_readConfig`);
  for (const [name, value] of Object.entries(keys)) {
    if (!Object.hasOwn(vars, name) || JSON.stringify(vars[name]) === JSON.stringify(value)) continue;
    if (typeof vars[name] !== typeof value) wrong.push(`${name} is a ${typeof vars[name]} in production and a ${typeof value} in the tests`);
    else if (!differs[name]) wrong.push(`${name} is not as in production: say why in « differs »`);
  }
  for (const name of production.secrets?.required ?? []) if (!Object.hasOwn(keys, name)) wrong.push(`the real ${name} of this computer could enter the tests: give it an invented value in « keys »`);
  for (const file of readdirSync(folder).filter((f) => PRIVATE.test(f)))
    for (const [, name = ''] of readFileSync(join(folder, file), 'utf8').matchAll(PRIVATE_LINE))
      if (!Object.hasOwn(keys, name)) wrong.push(`${file} would put the real ${name} in the tests: give it an invented value in « keys »`);

  const flags = production.compatibility_flags ?? [], nodeOn = (production.compatibility_date ?? '') >= NODE_IS_ON || flags.some((f) => /^nodejs_compat(_v2)?$/.test(f));
  for (const [path, code] of production.main ? reached(resolve(folder, production.main)) : []) {
    const file = relative(folder, path), node = [...code.matchAll(/['"](node:[\w/]+)['"]|(?<![\w$.])(Buffer|process)\./g)].map((m) => m[1] ?? m[2] ?? '').filter((n) => n !== 'node:async_hooks' || !flags.includes('nodejs_als'));
    if (!nodeOn && node.length) wrong.push(`${file} uses ${node[0]}: the tests have it and production does not, add the flag nodejs_compat`);
    if (/['"]cloudflare:sockets['"]/.test(code) && !differs['cloudflare:sockets']) wrong.push(`${file} opens a socket, which nothing closes here: replace it in the tests and say how in « differs »`);
  }
  if (wrong.length) throw new Error(`the tests do not start:\n${wrong.map((w) => `- ${w}`).join('\n')}`);
  return {
    wrangler: { configPath, ...(environment ? { environment } : {}) },
    remoteBindings: false,
    miniflare: { ...(date ? { compatibilityDate: date } : {}), bindings: keys, outboundService: () => new Response('no test reaches the outside', { status: 599 }) },
  };
}

/** One small edit that breaks a rule, and the title of the test that must then fail. `from` is found once in the file. */
export interface Bite { file: string; from: string; to: string; why: string; test: string }
export type Runner = 'vitest' | 'node';
interface Seen { ok: boolean; passed: string[]; failed: string[]; skipped: string[]; text: string }

const OUT = new Set(['node_modules', '.git', '.wrangler', '.DS_Store']), INSTALLED = /[\\/]node_modules[\\/]/;
const literal = (t: string) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Links the packages of one folder in the copy. A package that is our own code, copied too, is linked to its copy: a bite in it must be seen. */
function linkPackages(folder: string, into: string, from: string, all: string): void {
  const here = join(folder, 'node_modules');
  for (const name of existsSync(here) ? readdirSync(here).filter((n) => !n.startsWith('.')) : [])
    for (const pack of name.startsWith('@') ? readdirSync(join(here, name)).map((n) => `${name}/${n}`) : [name]) {
      const link = join(into, 'node_modules', pack);
      if (existsSync(link) || !existsSync(join(here, pack))) continue;
      const real = realpathSync(join(here, pack)), copied = join(all, relative(from, real));
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(!INSTALLED.test(real) && !relative(from, real).startsWith('..') && existsSync(copied) ? copied : real, link, 'junction');
    }
}

async function runTests(folder: string, runner: Runner, only?: string): Promise<Seen> {
  const report = join(folder, '.bites-result.json');
  rmSync(report, { force: true });
  const args = runner === 'vitest'
    ? [above(folder, 'node_modules/vitest/vitest.mjs') ?? 'vitest is not installed', 'run', '--reporter=json', `--outputFile=${report}`, ...(only ? ['-t', literal(only)] : [])]
    : ['--test', '--test-reporter=tap', ...(only ? [`--test-name-pattern=${literal(only)}`] : []), 'test/**/*.test.*'];
  // Node runs nothing in silence when it believes that a test started it.
  const { ok, text } = await new Promise<{ ok: boolean; text: string }>((done) => execFile(execPath, args,
    { cwd: folder, timeout: 600_000, maxBuffer: 1 << 26, env: { ...env, CI: '1', NO_COLOR: '1', NODE_TEST_CONTEXT: undefined } }, (e, out, err) => done({ ok: !e, text: `${out}\n${err}` })));
  const seen: Seen = { ok, passed: [], failed: [], skipped: [], text };
  if (runner === 'node') {
    for (const [, no, name = '', mark] of text.matchAll(/^ *(not )?ok \d+ - (.*?)(?: # (SKIP|TODO).*)?$/gm)) seen[mark ? 'skipped' : no ? 'failed' : 'passed'].push(name.replace(/\\([\\#])/g, '$1'));
  } else if (existsSync(report)) {
    const all = JSON.parse(readFileSync(report, 'utf8')) as { testResults: { name: string; status: string; message: string; assertionResults: { title: string; status: string }[] }[] };
    for (const file of all.testResults) {
      if (file.status === 'failed' && !file.assertionResults.some((t) => t.status === 'failed')) seen.failed.push(`${basename(file.name)} did not start: ${file.message.split('\n').slice(0, 2).join(' ')}`);
      for (const t of file.assertionResults) seen[t.status === 'passed' ? 'passed' : t.status === 'failed' ? 'failed' : 'skipped'].push(t.title);
    }
  }
  return seen;
}

/**
 * Runs the whole suite once, then breaks each rule in a copy of the project and runs the test that the bite names.
 * The project itself is never edited, and its private files are not copied. `lines` ends with what is wrong.
 * `top` is the folder to copy when the project reads files above its own folder.
 */
export async function runBites(project: string, runner: Runner, bites: readonly Bite[], top = project): Promise<{ ok: boolean; tests: number; lines: string[] }> {
  const from = realpathSync(top), all = realpathSync(mkdtempSync(join(tmpdir(), 'bites-'))), copy = join(all, relative(from, realpathSync(project)));
  try {
    // A linked folder is copied as real files. Otherwise a bite would write through the link, in the project itself.
    cpSync(from, all, { recursive: true, dereference: true, filter: (f) => f === from || (existsSync(f) && !OUT.has(basename(f)) && !PRIVATE.test(basename(f))) });
    for (const at of ['', ...readdirSync(all, { recursive: true })]) linkPackages(join(from, at), join(all, at), from, all);
    for (let up = dirname(from), last = from; up !== last; last = up, up = dirname(up)) linkPackages(up, all, from, all);
    const first = await runTests(copy, runner), tests = first.passed.length;
    const stop = [...first.failed.map((t) => `✗ failed: ${t}`), ...first.skipped.map((t) => `✗ did not run: ${t}`)];
    if (!tests || !first.ok || stop.length) return { ok: false, tests, lines: [...first.text.trim().split('\n').slice(-30), ...(stop.length ? stop : ['✗ the tests did not run to the end'])] };
    if (!bites.length) return { ok: false, tests, lines: ['✗ no bite: nothing shows that these tests see a broken rule'] };
    const good: string[] = [], bad: string[] = [];
    for (const bite of bites) {
      const file = join(copy, bite.file), before = existsSync(file) ? readFileSync(file, 'utf8') : '';
      if (!first.passed.includes(bite.test)) { bad.push(`✗ no test has the title « ${bite.test} »`); continue; }
      if (before.split(bite.from).length !== 2) { bad.push(`✗ « ${bite.from} » must be found once in ${bite.file}`); continue; }
      writeFileSync(file, before.replace(bite.from, () => bite.to));
      const { passed, failed } = await runTests(copy, runner, bite.test);
      writeFileSync(file, before);
      if (failed.includes(bite.test)) good.push(`✓ caught: ${bite.why}`);
      else bad.push(passed.includes(bite.test) ? `✗ « ${bite.test} » did not notice: ${bite.why}` : `✗ « ${bite.test} » did not run, so the bite proves nothing: ${bite.why}`);
    }
    return { ok: !bad.length, tests, lines: [...good, ...bad] };
  } finally { rmSync(all, { recursive: true, force: true }); }
}

// node hub-core/check/bites.ts vitest [..]     from the project's folder, with its test/bites.json. « .. » is the folder to copy, when it is a wider one.
if (argv[1] && basename(argv[1]) === 'bites.ts') {
  const runner = argv[2] === 'node' || argv[2] === 'vitest' ? argv[2] : null;
  if (!runner) { console.error('bites.ts vitest | bites.ts node, then the folder to copy when it is wider'); exit(2); }
  const { ok, tests, lines } = await runBites(cwd(), runner, JSON.parse(readFileSync(join(cwd(), 'test/bites.json'), 'utf8')) as Bite[], argv[3]);
  console.log([`${tests} tests passed`, ...lines].join('\n'));
  exit(ok ? 0 : 1);
}
