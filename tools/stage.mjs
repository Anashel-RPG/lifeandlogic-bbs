// follows: simple, proof
//   node tools/stage.mjs <area> --open <kind>[:<id>] [--id <id>] [--n <n>] [--given key=value] --look stripes|office|early --lang en|fr|ko --size 1280x800|375x812 --out <file.png>
//     --do <script.mjs>   exports default async ({ page, line, answers }) => …, run before the picture
//                         A walk that is refused on purpose names it: export const expected = [/^409: .*\/api\/conferences$/]. Any other error still gives exit code 1.
//     --visitor           nobody is signed in          --built   keeps the page of the last run
//   node tools/stage.mjs kit --check [--size 375x812] [--out <file.png>]   the controls of the kit, tried with the keyboard and the pointer
// One screen of the page, drawn by the real build in a hidden and silent browser, over invented answers: test/<area>-page/answers.mjs, then tools/stage/world.mjs.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { hidden, profile, settled, shoot } from './pixel/browser.mjs';
import { measured, witness } from './stage/look.mjs';
import { serve } from './stage/serve.mjs';
import { NOW, world } from './stage/world.mjs';

const ROOT = dirname(import.meta.dirname), BBS = join(ROOT, 'workers/bbs'), text = { type: 'string' }, yes = { type: 'boolean', default: false };
const { values: o, positionals: [named = ''] } = parseArgs({ allowPositionals: true, options: { open: text, id: text, n: text, given: { type: 'string', multiple: true, default: [] },
  look: { ...text, default: 'stripes' }, lang: { ...text, default: 'en' }, size: { ...text, default: '960x680' }, out: text, do: text, visitor: yes, built: yes, check: yes } });
const area = named.replace(/-page$/, ''), [width, height] = o.size.split('x').map(Number);
if (!area || !width || !height || !['stripes', 'office', 'early'].includes(o.look)) { console.log(readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 8).map((l) => l.replace(/^\/\/ ?/,
  '')).join('\n')); process.exit(2); }

/** A scratch copy can add missing page parts to app/parts.ts. A Git checkout skips that edit. Unless --built is set, both write build output to workers/bbs/public. */
function joinAreas() {
  if (existsSync(join(ROOT, '.git'))) return;
  const app = join(BBS, 'app'), areas = readdirSync(app, { withFileTypes: true }).filter((e) => e.isDirectory() && !['kit', 'shell', 'looks'].includes(e.name) && existsSync(join(app, e.name,
    'index.ts'))).map((e) => e.name);
  const name = (a) => (/export const (\w+)\s*:\s*Part\b/.exec(readFileSync(join(app, a, 'index.ts'), 'utf8'))?.[1]);
  const ready = areas.map((a) => [a, name(a)]).filter(([, n]) => n), file = join(app, 'parts.ts'), joined = readFileSync(file, 'utf8');
  // The page that names them all keeps its own order: for the same key, the first part that can answer is the one that does.
  if (!ready.every(([a]) => joined.includes(`from './${a}';`))) writeFileSync(file, `import type { Part } from './kit/types';\n${ready.map(([a, n],
    i) => `import { ${n} as p${i} } from './${a}';`).join('\n')}\n\nexport const parts: readonly Part[] = [${ready.map((_, i) => `p${i}`).join(', ')}];\n`);
  if (!areas.includes(area) && !o.check) console.log(`app/${area}/index.ts is not there: the page opens without it`);
}
if (!o.built) {
  joinAreas();
  const made = spawnSync(process.execPath, [join(BBS, 'build.mjs'), '--without', 'the stage'], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  if (made.status) { console.log(made.stdout, made.stderr); process.exit(1); }
  console.log(made.stdout.trim());
}

const own = [`test/${area}-page/answers.mjs`, `test/${area}/answers.mjs`].map((path) => join(ROOT, path)).find((path) => existsSync(path)), first = own
  ? (await import(pathToFileURL(own).href)).default : () => undefined, rest = world({ look: o.look, visitor: o.visitor });
/** The look and the visitor of this run hold, whatever the area's own hello says. */
async function answer(method, path, input) {
  const got = (await first(method, path, input)) ?? rest(method, path, input);
  if (path === '/api/hello' && got?.board) return { ...got, me: o.visitor ? null : got.me && { ...got.me, look: o.look, lang: o.lang } };
  if (path === '/api/desk' && got?.settings) return { ...got, settings: { ...got.settings, look: o.look, lang: o.lang } };
  return got;
}
const list = (title, rows) => { if (rows.length) console.log(`\n${title}\n${rows.map((r) => `  ${r}`).join('\n')}`); };

let server, browser, code = 0, expected = [];
try {
  const bench = o.check ? await (await import('./stage/bench.mjs')).built(ROOT) : null;
  server = await serve(join(BBS, 'public'), bench ? (method, path, input) => bench.file(path) ?? bench.answer(method, path, input) ?? answer(method, path, input) : answer);
  browser = await hidden();
  const phone = width < 700, { page, said } = await profile(browser, { now: o.check ? null : NOW, viewport: { width, height }, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
  const open = new Set();
  /** Speaks on every open line with this address: `line('/api/line', { say: 'mail', unread: 3 })`. Gives how many heard it. */
  const line = (path, words) => { const to = [...open].filter((l) => new URL(l.url()).pathname === path); for (const l of to) l.send(JSON.stringify(words)); return to.length; };
  await page.routeWebSocket(/\/api\//, (l) => { open.add(l); l.onMessage((m) => { if (m === 'here') l.send('ok'); }); l.onClose(() => { open.delete(l); }); });
  await page.addInitScript(witness);
  await page.addInitScript((lang) => { try { if (!localStorage.getItem('bbs.lang')) localStorage.setItem('bbs.lang', lang); } catch { /* no shelf before the first page */ } }, o.lang);
  if (bench) {
    await page.goto(`${server.base}/bench.html?look=${o.look}`);
    const faults = await bench.check({ page, line, open });
    list('The controls that fail', faults);
    code = faults.length ? 1 : 0;
  } else {
    const [kind = '', id = o.id] = (o.open ?? '').split(/:(.*)/s), given = new URLSearchParams({ ...(kind ? { open: kind } : {}), ...(id ? { id } : {}), ...(o.n ? { n: o.n } : {}),
      ...Object.fromEntries(o.given.map((g) => g.split(/=(.*)/s))) });
    await page.goto(`${server.base}/${given.size ? `#${given}` : ''}`);
    await page.locator('#stage[data-ready]').waitFor({ timeout: 10_000 }).catch(() => { code = 1; console.log('The page did not say that it is ready (#stage[data-ready]).'); });
    if (o.do) { const walk = await import(pathToFileURL(resolve(o.do)).href); expected = walk.expected ?? []; await walk.default({ page, line, answers: first }); }
  }
  await settled(page);
  if (o.out) { mkdirSync(dirname(resolve(o.out)), { recursive: true }); writeFileSync(resolve(o.out), await shoot(page)); console.log(`picture: ${resolve(o.out)}`); }
  const seen = await page.evaluate(measured), front = page.locator('dialog[open] .window, .window.active');
  // The browser writes its own line for each refused answer, beside the one that has the address.
  const surprise = said.filter((l) => !/^error: Failed to load resource: the server responded with a status of/.test(l) && !expected.some((e) => e.test(l)));
  list('Said in the console', surprise);
  list('Refused by the policy', seen.refused);
  list('No answer for', [...server.unknown]);
  list('Broken answers', server.broken);
  list('Wider than its place', seen.over);
  list(`Under ${phone ? 44 : 24} px`, seen.small);
  list('Without a name', seen.nameless);
  if (!bench) console.log(`\nThe front window\n${await front.count() ? await front.last().ariaSnapshot() : '  none'}`);
  if (surprise.length || seen.refused.length || server.broken.length) code = 1;
} catch (e) { console.log(e.stack ?? String(e)); code = 1; } finally {
  await browser?.close();
  await server?.close();
}
process.exitCode = code;
