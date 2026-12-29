// follows: proof
// The scan checks feature numbers in docs/features.md and ROADMAP.md. Only released rows need a description, screen and test reference. A finding sets exit code 1.
//   node tools/scan/features.mjs
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..'), text = (path) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), 'utf8') : null), found = [];
const rows = (text('docs/features.md') ?? '').split('\n').map((l) => l.split('|').map((c) => c.trim())).filter((c) => /^F\d{3}$/.test(c[1] ?? ''));
const later = [...(text('ROADMAP.md') ?? '').matchAll(/^- (F\d{3}): \S/gm)].map((m) => m[1]), now = rows.map((c) => c[1]);

if (now.length !== 130) found.push(`docs/features.md has ${now.length} rows, and version 1 has 130`);
if (later.length !== 91) found.push(`ROADMAP.md has ${later.length} rows, and it has 91`);
for (const [i, n] of [...now, ...later].entries()) if ([...now, ...later].indexOf(n) !== i) found.push(`${n} is there twice`);

/** The scan recognises .test.ts files under test, numbered acceptance scripts and paths in the npm test command. It checks references without running the tests. */
const own = JSON.parse(text('package.json') ?? '{}').scripts?.test?.split(/\s+/) ?? [];
const runs = (path) => /^test\/.+\.test\.ts$/.test(path) || /^tools\/accept\/\d\d\.mjs$/.test(path) || own.includes(path);
const quoted = (title) => title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const [, n, what = '', screen = '', test = ''] of rows) {
  if (what.length < 5 || !screen) found.push(`${n}: no words, or no screen`);
  const [path = '', title = ''] = test.replaceAll('`', '').split(' › '), source = text(path || 'no test');
  if (source === null) found.push(`${n}: no such test, ${path || '(empty)'}`);
  else if (!runs(path)) found.push(`${n}: no command runs ${path}`);
  else if (!title && !path.startsWith('tools/accept/')) found.push(`${n}: say the title of its test`);
  else if (title && !source.includes(title)) found.push(`${n}: « ${title} » is not in ${path}`);
  else if (title && new RegExp(`\\b(skip|todo)\\b[^\\n]*${quoted(title)}`).test(source)) found.push(`${n}: its test is skipped`);
}
for (const line of found) console.error(line);
console.log(found.length ? `${found.length} to correct` : `${now.length} features, each with its screen and its test. ${later.length} for later`);
process.exitCode = found.length ? 1 : 0;
