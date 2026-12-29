// follows: place, proof, simple
// The practice build reads the current project files and builds the Workers in a separate copy outside the repository. The source folder stays unchanged.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { build } from 'esbuild';
import { experimental_readRawConfig as readRaw, unstable_getMiniflareWorkerOptions as optionsOf, unstable_readConfig as readConfig } from 'wrangler';
import { practiceOf } from '#hub-core/release/practice';

const HERE = import.meta.dirname, ROOT = join(HERE, '../..'), OUT = new Set(['node_modules', '.git', 'dist', '.wrangler', '.try', '.index']), PRIVATE = /^\.(dev\.vars|env)(\.|$)|^wrangler\.live\./;
const above = (folder, name) => { for (let at = folder; ; at = dirname(at)) { if (existsSync(join(at, name))) return join(at, name); if (at === dirname(at)) return null; } };

/** A linked folder of packages is taken away as a link. What it points to is never touched. */
export function removeCopy(folder) {
  const link = join(folder, 'node_modules');
  if (existsSync(link)) {
    if (!lstatSync(link).isSymbolicLink()) throw new Error(`${link} is no link, so nothing is removed`);
    unlinkSync(link);
  }
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

/** The files of the project, without its packages, its history and its private settings. `edits`: small changes, each one found once. */
function copyOf(from, to, edits) {
  mkdirSync(to, { recursive: true });
  for (const top of ['workers', 'hub-core', 'tools', 'package.json', 'tsconfig.json']) {
    const at = existsSync(join(from, top)) ? join(from, top) : join(ROOT, top);
    if (existsSync(at) && (at.startsWith(from) || top !== 'tools')) cpSync(at, join(to, top),
      { recursive: true, filter: (f) => !OUT.has(basename(f)) && !PRIVATE.test(basename(f)) && !/workers[\\/]bbs[\\/]public$/.test(f) });
  }
  const packages = above(from, 'node_modules');
  if (packages) symlinkSync(realpathSync(packages), join(to, 'node_modules'), 'junction');
  for (const { file, from: was, to: will } of edits) {
    const at = join(to, file), text = readFileSync(at, 'utf8');
    if (text.split(was).length !== 2) throw new Error(`« ${was} » must be found once in ${file}`);
    writeFileSync(at, text.replace(was, () => will));
  }
}

const run = (list, cwd, env) => new Promise((done, no) => {
  const child = spawn(process.execPath, list, { cwd, env: { ...process.env, ...env }, windowsHide: true });
  let said = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (b) => { said += b; });
  child.on('close', (code) => (code ? no(new Error(`${list.join(' ')} failed:\n${said.trim().slice(-4000)}`)) : done(said)));
});

/** This returns the full HEAD ID with a plus sign if Git reports changes under workers or hub-core. It returns no-commit if HEAD is unavailable. */
export function commitOf(from) {
  const git = (...list) => spawnSync('git', ['-c', 'core.fsmonitor=false', ...list], { cwd: from, encoding: 'utf8', windowsHide: true });
  const id = git('rev-parse', 'HEAD'), open = git('status', '--porcelain', '--', 'workers', 'hub-core');
  return id.status ? 'no-commit' : `${id.stdout.trim()}${open.stdout.trim() ? '+' : ''}`;
}

/** One Worker, bundled, with what the tool adds around it. */
async function bundle(name, options, folder) {
  const classes = Object.entries(options.workerOptions.durableObjects ?? {}).filter(([, d]) => !d.scriptName || d.scriptName === name);
  const spaces = Object.fromEntries(classes.map(([binding, d]) => [d.className, binding])), main = JSON.stringify(options.main), inside = JSON.stringify(join(HERE, 'inside.mjs'));
  const contents = [
    `import ${JSON.stringify(join(HERE, 'clock.mjs'))};`, `import * as own from ${main};`, `import { handOf, known } from ${inside};`, `export * from ${main};`,
    ...Object.keys(spaces).map((c) => `const practice${c} = known(own.${c}, ${JSON.stringify(c)}); export { practice${c} as ${c} };`),
    `export const PracticeHand = handOf(${JSON.stringify(spaces)}, own);`, 'export default own.default;',
  ].join('\n');
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents, resolveDir: folder, sourcefile: `${name}.practice.mjs` }, absWorkingDir: folder, bundle: true, format: 'esm', target: 'es2024', write: false, keepNames: true,
      logLevel: 'silent',
    external: ['cloudflare:*', 'node:*', 'workerd:*'], conditions: ['workerd', 'worker', 'browser'], define: options.define,
      loader: { '.txt': 'text', '.html': 'text', '.sql': 'text', '.bin': 'binary', '.woff2': 'binary' },
    sourcemap: 'inline',
  });
  return { text, classes: Object.keys(spaces) };
}

/** The board of the self test calls its settings « fixture.jsonc », so that no deploy and no check takes it for a Worker of ours. */
const settingsIn = (folder) => ['wrangler.jsonc', 'fixture.jsonc'].map((name) => join(folder, name)).find((file) => existsSync(file));

/**
 * Gives the Workers of this commit: [{ name, live, kind, options, text, classes, required, buckets }]. `kind` is board, stand-in or neighbour.
 * `host`: the address of the board. `earlier`: the address of the place that runs now, whose page files stay served, as a live release does.
 */
export async function buildPlace({ from, to, edits = [], host, vars = {}, earlier }) {
  copyOf(from, to, edits);
  const workers = join(to, 'workers');
  if (!existsSync(join(workers, 'stand-in/wrangler.jsonc'))) cpSync(join(HERE, '../../workers/stand-in'), join(workers, 'stand-in'), { recursive: true });
  const folders = readdirSync(workers).filter((n) => settingsIn(join(workers, n))), own = JSON.parse(readFileSync(join(workers, 'bbs/practice.json'), 'utf8'));
  if (existsSync(join(workers, 'bbs/build.mjs')))
    await run(['workers/bbs/build.mjs', ...(earlier ? ['--from', earlier] : ['--without', 'the practice place starts empty'])], to,
      earlier ? { NODE_TLS_REJECT_UNAUTHORIZED: '0', NODE_NO_WARNINGS: '1' } : {});

  return Promise.all(folders.map(async (folder) => {
    const at = join(workers, folder), { rawConfig: live } = readRaw({ config: settingsIn(at) }), kind = folder === 'bbs' ? 'board' : live.name === own.standIn ? 'stand-in' : 'neighbour';
    const mine = existsSync(join(at, 'practice.json')) ? JSON.parse(readFileSync(join(at, 'practice.json'), 'utf8')) : { host: own.host, standIn: own.standIn };
    // What the file of a place would bind, and the settings of the repository do not name: the stand-in plays it here too.
    const more = Object.entries(mine.plays ?? {}).filter(([binding]) => !live.services?.some((one) => one.binding === binding)).map(([binding, entrypoint]) => ({ binding, service: 'played', entrypoint }));
    // The listener of the telemetry hears the board here, as the release makes it hear the one that people use. The settings of the repository do not name it.
    if (kind === 'board' && folders.includes('telemetry')) {
      const service = `${live.name}-telemetry`;
      live.tail_consumers = [{ service }];
      live.services = [...(live.services ?? []), { binding: 'TELEMETRY', service, entrypoint: 'Desk', props: { caller: live.name } }];
    }
    const config = kind === 'stand-in' ? live : practiceOf(more.length ? { ...live, services: [...(live.services ?? []), ...more] } : live, { ...mine, routes: [], vars: { ...mine.vars, ...(kind === 'board' ? known(vars, live.vars) : {}) } });
    const required = config.secrets?.required ?? [];
    // The reader of the deploy tool would look for these secrets in the shell of this computer.
    delete config.secrets;
    if (kind === 'board') {
      const next = String(mine.vars?.HOSTS ?? '').split(',').filter(Boolean);
      for (const [name, value] of Object.entries(config.vars ?? {})) if (typeof value === 'string' && !Object.hasOwn(vars,
        name)) config.vars[name] = next.reduce((text, h) => text.replaceAll(h, host), value);
      Object.assign(config.vars ??= {}, vars);
    }
    const file = join(at, 'wrangler.practice.json');
    writeFileSync(file, JSON.stringify(config, null, 2));
    const options = optionsOf(readConfig({ config: file }, { hideWarnings: true }));
    const { text, classes } = await bundle(config.name, options, to);
    return { name: config.name, live: live.name, folder, kind, options: options.workerOptions, text, classes, required, buckets: Object.keys(options.workerOptions.r2Buckets ?? {}),
      version: config.version_metadata?.binding };
  }));
}
const known = (vars, live = {}) => Object.fromEntries(Object.entries(vars).filter(([name]) => Object.hasOwn(live, name)));

/** The Worker « hand » of the tools. */
export async function buildHand() {
  const { outputFiles: [{ text }] } = await build({ entryPoints: [join(HERE, 'hand.mjs')], bundle: true, format: 'esm', target: 'es2024', write: false, logLevel: 'silent' });
  return text;
}
