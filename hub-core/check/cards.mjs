// follows: proof, simple
// Reads the folder of a Worker and compares its card with its code. The configuration is opened by the deploy tool's own reader, so this program runs once
// the packages are installed.
//   node hub-core/check/cards.mjs [folder of a Worker ...]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unstable_readConfig as readConfig } from 'wrangler';
import { cardProblems, readCard } from './card.ts';

const slash = (path) => path.replaceAll('\\', '/');
const list = (dir) => readdirSync(dir, { withFileTypes: true }).filter((d) => d.name !== 'node_modules' && (!d.name.startsWith('.') || d.name === '.well-known'))
  .flatMap((d) => (d.isDirectory() ? list(join(dir, d.name)) : [join(dir, d.name)]));

/** Where the package.json above a folder says that « #hub-core/* » is, with that file and the tools that stand beside it. */
function above(folder) {
  for (let dir = folder; ; dir = dirname(dir)) {
    const file = join(dir, 'package.json'), to = existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).imports?.['#hub-core/*'];
    if (to) return { library: join(dir, to.split('*')[0]), tools: readdirSync(dir).filter((f) => f.endsWith('.mjs') || f === 'package.json').map((f) => join(dir, f)) };
    if (dir === dirname(dir)) return { library: join(folder, 'hub-core'), tools: [] };
  }
}

/** One Worker's folder, as the card's program reads it. The deploy tool's own reader opens the configuration, whatever its form, once for each place. */
export function projectAt(at) {
  const folder = resolve(at), file = ['wrangler.json', 'wrangler.jsonc', 'wrangler.toml'].map((f) => join(folder, f)).find((f) => existsSync(f));
  if (!file) throw new Error(`${folder}: no configuration of a Worker`);
  const from = (path) => (path ? slash(relative(folder, path)) || '.' : undefined), open = (env) => readConfig({ config: file, env }, { hideWarnings: true });
  const live = open(), { library, tools } = above(folder);
  const configs = [live, ...(live.definedEnvironments ?? []).map(open)].map((c) => ({ ...c, main: from(c.main), assets: c.assets?.directory ? { directory: from(resolve(folder, c.assets.directory)) } : undefined }));
  const read = (path) => { const f = join(folder, path); return existsSync(f) && statSync(f).isFile() ? readFileSync(f, 'utf8') : null; };
  return { configs, paths: [...new Set([...list(folder), ...tools])].map(from), read, library: from(library) };
}

export function check(folder) {
  const project = projectAt(folder), book = JSON.parse(project.read(`${project.library}/pattern.json`) ?? 'null');
  if (!book) return ['hub-core/pattern.json is missing: take the library whole'];
  return cardProblems(readCard(project.read('pattern.json')), project, book);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const all = (process.argv.slice(2).length ? process.argv.slice(2) : ['.']).flatMap((f) => check(f).map((p) => `${f}: ${p}`));
  console.log(all.join('\n') || 'every card says what the code does');
  process.exitCode = all.length ? 1 : 0;
}
