// follows: edge, release, proof
//   node workers/bbs/build.mjs --from https://<the live address>     keeps the files of the last seven days
//   node workers/bbs/build.mjs --without "the first release"         ships without the earlier files, and says why
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { build } from 'esbuild';
import { fromLive, nextRelease } from '#hub-core/page/files';
import { headersFile } from '#hub-core/page/headers';
import { strip } from '#hub-core/release/leaks';
import { OLDEST, PAGES, RELEASE } from './src/pages.ts';
import { heldText } from './src/policy.ts';

const HERE = import.meta.dirname, OUT = join(HERE, 'public'), [how, what = ''] = process.argv.slice(2);
if (!['--from', '--without'].includes(how) || !what) throw new Error('say --from <live address>, or --without "<why>"');

// The page: its code, its style sheets, its font, its icons. Each file takes the print of its content in its name.
const FILE = Object.fromEntries(['.png', '.jpg', '.pdf', '.webp', '.gif', '.svg', '.woff2', '.mp3', '.wav'].map((end) => [end, 'file']));
// The files of this place, which a release names: the guide with its address, and the mark of its portal. The repository holds a guide that names no address, and a plain mark.
const own = [[process.env.BBS_GUIDE, /-User-Guide\.pdf$/], [process.env.BBS_PORTAL_MARK, /portal\/art\/site\.png$/]].filter(([path]) => path)
  .map(([path, filter]) => ({ name: String(filter), setup: (b) => b.onResolve({ filter }, () => ({ path })) }));
const made = await build({
  entryPoints: { app: join(HERE, 'app/main.ts') }, outdir: OUT, bundle: true, splitting: true, format: 'esm',
  target: ['es2022', 'chrome111', 'firefox115', 'safari16.4'], minify: true, sourcemap: false,
  legalComments: 'none', metafile: true, write: false, entryNames: 'assets/[name]-[hash]', chunkNames: 'assets/part-[hash]', assetNames: 'assets/[name]-[hash]', loader: FILE, publicPath: '/',
  tsconfig: join(HERE, 'app/tsconfig.json'), logLevel: 'silent', plugins: own,
});
const pathOf = (file) => relative(OUT, file).replaceAll('\\', '/'), files = new Map(made.outputFiles.map((f) => [pathOf(f.path), Buffer.from(f.contents)]));
const one = (end) => [...files.keys()].find((name) => /^assets\/app-[^/]+$/.test(name) && name.endsWith(end)) ?? '';

// The address of this board, for the picture that other sites show beside a link. The real settings stand beside the example during a release, and never in the repository.
const settings = ['wrangler.live.jsonc', 'wrangler.jsonc'].map((name) => join(HERE, name)).find((file) => existsSync(file));
const home = new URL(/"PAGE":\s*"([^"]+)"/.exec(readFileSync(settings, 'utf8'))[1]).origin;
/** What the page reads at once: the board, and every file that it asks for before its first line. Without this list, a phone would ask for them one after the other. */
const parts = Object.entries(made.metafile.outputs), start = parts.find(([, o]) => o.entryPoint?.endsWith('app/board.ts'))[0], first = new Set();
(function ask(path) { if (!first.has(path)) { first.add(path); for (const one of made.metafile.outputs[path].imports) if (one.kind === 'import-statement') ask(one.path); } })(start);
const ahead = [...first].map((path) => `<link rel="modulepreload" href="/${pathOf(resolve(path))}">`).join('');
const put = (html) => html.replaceAll('%ahead%', ahead).replaceAll('%app.js%', `/${one('.js')}`).replaceAll('%app.css%', `/${one('.css')}`).replaceAll('%home%', home);
const PAGES_AT = join(HERE, 'pages'), written = readdirSync(PAGES_AT, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
for (const name of written.map((e) => relative(PAGES_AT, join(e.parentPath, e.name)).replaceAll('\\', '/'))) {
  const bytes = readFileSync(join(HERE, 'pages', name));
  files.set(name, name.endsWith('.html') ? Buffer.from(put(bytes.toString())) : bytes);
}
// The drawings of a person's choice, one folder for each set. They keep their names, since an address in 1,600 lines would weigh on each page.
const ICONS = join(HERE, 'art/icons'), sets = existsSync(ICONS) ? readdirSync(ICONS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
for (const set of sets) for (const name of readdirSync(join(ICONS, set))) files.set(`icons/${set}/${name}`, readFileSync(join(ICONS, set, name)));
for (const name of ['favicon.ico', 'apple-touch-icon.png', 'social.jpg', 'letter.jpg']) files.set(name, readFileSync(join(HERE, 'art', name)));
files.set('first.js', Buffer.from(strip('first.js', readFileSync(join(HERE, '../../hub-core/page/first.js'), 'utf8'))));

const { write, build: number, note } = await nextRelease(files, { release: RELEASE, oldest: OLDEST, last: how === '--from' ? fromLive(what) : { without: what } });
for (const [name, bytes] of write) files.set(name, Buffer.from(bytes));
// Our code sees each file first, but for assets/ and icons/: it refuses the closed countries. A new file needs its line in the settings.
const seen = JSON.parse(/"run_worker_first":\s*(\[[^\]]*\])/.exec(readFileSync(settings, 'utf8'))[1]), alone = [...files.keys()].filter((name) => !/^(?:assets|icons)\//.test(name) && !seen.includes(`/${name}`));
if (alone.length) throw new Error(`« run_worker_first » in the settings does not name ${alone.join(', ')}: the edge would give it before our code`);
files.set('_headers', Buffer.from(heldText(await headersFile(PAGES, Object.fromEntries([...files].map(([name, bytes]) => [name, name.endsWith('.html') ? bytes.toString() : '']))))));
// The folder itself stays, and with it what this computer says of it: a program that copies folders elsewhere may have been told to leave this one alone.
// Its folders stay too: such a program can hold one for a moment, and it could not be removed. A file of before that has no place here leaves, or the build stops.
mkdirSync(OUT, { recursive: true });
const patient = { force: true, maxRetries: 10, retryDelay: 100 };
for (const one of readdirSync(OUT, { recursive: true, withFileTypes: true })) {
  const at = join(one.parentPath, one.name);
  if (!one.isDirectory() && !files.has(relative(OUT, at).replaceAll('\\', '/'))) rmSync(at, patient);
}
for (const [name, bytes] of files) {
  const at = join(OUT, name);
  mkdirSync(dirname(at), { recursive: true });
  if (!existsSync(at) || !readFileSync(at).equals(Buffer.from(bytes))) writeFileSync(at, bytes);
}
console.log(`${number}: ${note} · the page weighs ${Math.round([one('.js'), ...[...first].map((path) => pathOf(resolve(path)))].reduce((sum, name) => sum + (files.get(name)?.length ?? 0), 0) / 1024)} KB, its styles ${Math.round((files.get(one('.css'))?.length ?? 0) / 1024)} KB`);
