// follows: proof
// The page of the invented screens, in a browser that opens no window. The board behind it is a few answers held in memory.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { build } from 'esbuild';
import { hidden } from '../../../tools/pixel/browser.mjs';
import { policyOf } from '../../../workers/bbs/src/policy.ts';

const ROOT = join(import.meta.dirname, '../../..'), KIND = { js: 'text/javascript', css: 'text/css', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json' };
const FILE = Object.fromEntries(['.png', '.webp', '.gif', '.svg', '.woff2'].map((end) => [end, 'file']));
const SETTINGS = { look: 'stripes', icons: 'workshop', lang: 'en', remember: true, single: false, autoplay: false, ownLook: false, sound: false, textSize: 100, zone: 'America/Toronto', listed: true, online: true,
  chat: true, deskIcons: {} };
const NOW = Date.UTC(2026, 11, 24, 15);

export const member = (more = {}) => ({ id: 'p-1', name: 'Mara Chen', standing: 'member', operator: false, lang: 'en', look: 'stripes', icons: 'workshop', session: 's-1', signedIn: NOW - 3_600_000,
  ...more });
/** The doors that a visitor may ask here. Every other one answers « sign in » once `me` is null, as the real board does. */
const OPEN = new Set(['/api/hello', '/api/desk/board']);
/** What the board holds for one test. `build`: the release that is live. `silent`: it answers nothing. `cut`: it falls silent once the session has ended. */
export const world = (me = member(), settings = {}) => ({ me, notice: null, settings: { ...SETTINGS, ...settings }, layouts: {}, unread: 2, silent: false, cut: false, build: '7-0000aaaa', puts: 0, asked: [] });

export async function stage() {
  const made = await build({ entryPoints: { app: join(import.meta.dirname, 'screens.mjs') }, outdir: join(ROOT, 'out'), bundle: true, format: 'esm', target: 'es2022', write: false, loader: FILE,
    publicPath: '/', assetNames: '[name]-[hash]', tsconfig: join(ROOT, 'workers/bbs/app/tsconfig.json'), logLevel: 'error' });
  const files = new Map(made.outputFiles.map((f) => [f.path.replaceAll('\\', '/').split('/').at(-1), Buffer.from(f.contents)])), first = readFileSync(join(ROOT, 'hub-core/page/first.js'));
  const html = readFileSync(join(ROOT, 'workers/bbs/pages/index.html'), 'utf8').replace('%app.css%', '/app.css').replace('%app.js%', '/app.js').replace('%ahead%', '')
    .replace('<script src', '<meta name="release" content="%build%"><script src');
  const worlds = new Map();
  const answer = (now, path, input) => {
    if (now.silent) return null;
    now.asked.push(input ? `${path} ${JSON.stringify(input)}` : path);
    if (path === '/api/hello') return { board: { name: 'Life and Logic BBS', signUps: true, contact: 'sysop@example.com', notice: now.notice }, me: now.me, release: 7, now: NOW };
    if (path === '/api/desk/board') return { v: 1, conferences: [] };
    if (path === '/api/mail') return { rows: [{ id: 'l-1', way: 'in', who: 'Jon Bell', subject: 'Tide at six', at: NOW, size: 100, unread: true, files: 0, priority: 'normal', folder: '' }],
      next: null };
    if (path === '/api/desk') return { settings: now.settings, layouts: now.layouts, shortcuts: [], mail: { unread: now.unread }, dates: { today: 0 }, marks: [], seats: [], reports: 0 };
    if (path === '/api/desk/layout') { now.puts++; now.layouts = { ...now.layouts, [input.key]: input.layout }; return { ok: true }; }
    if (path === '/api/desk/settings') { now.settings = { ...now.settings, ...input }; return now.settings; }
    if (path === '/api/sign-out') { now.me = null; now.silent = now.cut; return { ok: true }; }
    return { ok: true };
  };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname, name = path.slice(1), now = worlds.get(req.headers['x-world']) ?? world();
    if (path.startsWith('/api/')) {
      let text = '';
      for await (const part of req) text += part;
      const out = now.me === null && !OPEN.has(path), said = answer(now, path, text ? JSON.parse(text) : undefined);
      if (said === null) { req.socket.destroy(); return; }
      res.writeHead(out ? 401 : 200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(out ? { error: 'SIGN_IN' } : said));
      return;
    }
    if (path === '/release.json') { res.writeHead(200, { 'content-type': KIND.json }).end(JSON.stringify({ oldest: now.oldest ?? 7, release: 7, build: now.build })); return; }
    const icon = join(ROOT, 'workers/bbs/art', path), body = path === '/first.js' ? first : files.get(name) ?? (path.startsWith('/icons/') && existsSync(icon) ? readFileSync(icon) : null);
    if (body) { res.writeHead(200, { 'content-type': KIND[name.split('.').at(-1)] ?? 'application/octet-stream' }).end(body); return; }
    if (/\.\w+$/.test(path)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8',
      'content-security-policy': policyOf(req.headers.host) }).end(html.replace('%build%', now.build));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const at = `http://127.0.0.1:${server.address().port}`, browser = await hidden();

  /** A page of its own: nothing is shared between two tests. `faults` holds what the console and the page said. `bare`: a browser that keeps nothing. */
  async function visit(given, { width = 1280, height = 800, touch = false, path = '/', bare = false } = {}) {
    const id = String(worlds.size + 1);
    worlds.set(id, given);
    const context = await browser.newContext({ extraHTTPHeaders: { 'x-world': id }, viewport: { width, height }, hasTouch: touch, isMobile: touch && width < 700, reducedMotion: 'reduce',
      permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage(), faults = [], lines = new Map();
    page.setDefaultTimeout(6_000);
    if (bare) await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: undefined }); });
    page.on('pageerror', (e) => faults.push(`page: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') faults.push(`console: ${m.text()}`); });
    await page.routeWebSocket(/\/api\//, (ws) => { lines.set(new URL(ws.url()).pathname, ws); });
    await page.goto(at + path);
    await page.locator('#stage[data-ready]').waitFor({ timeout: 15_000 });
    return { page, faults, w: given, end: () => context.close(), say: (line, word) => lines.get(line)?.send(JSON.stringify(word)), ready: () => page.locator('#stage[data-ready]').waitFor() };
  }
  return { visit, at, async end() { await browser.close(); server.close(); server.closeAllConnections(); } };
}
