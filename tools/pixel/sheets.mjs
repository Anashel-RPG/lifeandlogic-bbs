// follows: simple, proof
// The style sheets of the page as the build makes them: joined, made small, with the font beside them.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

/** The build writes app.css and its assets in `to`. It uses `font` only if a referenced font is missing and returns the plain and gzipped CSS sizes. */
export async function sheets(root, to, { font, under = '/made/' } = {}) {
  await build({
    entryPoints: { app: join(root, 'workers/bbs/app/looks/index.css') }, outdir: to, bundle: true, minify: true, target: ['es2022', 'chrome111', 'firefox115', 'safari16.4'], publicPath: under,
      logLevel: 'error',
    loader: { '.woff2': 'file', '.png': 'file', '.webp': 'file', '.svg': 'file' },
    plugins: [{ name: 'font', setup(b) { b.onResolve({ filter: /\.woff2$/ }, (a) => { const file = resolve(a.resolveDir, a.path); return { path: existsSync(file) || !font ? file : font }; });
      } }],
  });
  const text = readFileSync(join(to, 'app.css')); return { plain: text.length, small: gzipSync(text, { level: 9 }).length };
}
