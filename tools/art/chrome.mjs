// follows: proof
// A hidden, silent browser for the checks of the pictures, and a small server that never leaves this computer.
//   const { url, stop } = await serve({ '/art/': folder, '/': (path) => ({ type, body }) })
//   const page = await open(); await page.go(url); await page.run('document.title'); await page.picture({ x, y, width, height }); await page.stop()
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import WebSocket from 'ws';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.json': 'application/json' };
const PLACES = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
  '/usr/bin/chromium'];

/** Serves folders and small functions on a free local port. The longest matching prefix wins. */
export async function serve(places) {
  const seen = [], order = Object.keys(places).sort((a, b) => b.length - a.length);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname), prefix = order.find((p) => path.startsWith(p));
    seen.push(path);
    const place = places[prefix];
    if (typeof place === 'function') { const a = place(path); if (a) { res.writeHead(200, { 'content-type': a.type }); return res.end(a.body); } }
    else if (place) {
      const file = join(place, normalize(path.slice(prefix.length)));
      if (file.startsWith(normalize(place)) && existsSync(file) && extname(file)) { res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
        return res.end(readFileSync(file)); }
    }
    res.writeHead(404); return res.end();
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, seen, stop: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) };
}

/** Opens one hidden page. No window, no sound, no graphics card. */
export async function open({ width = 960, height = 680, scale = 1 } = {}) {
  const chrome = PLACES.find((p) => p && existsSync(p));
  if (!chrome) throw new Error('No Chrome found. Give its path in CHROME.');
  const home = mkdtempSync(join(tmpdir(), 'art-look-'));
  const child = spawn(chrome, ['--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--force-color-profile=srgb',
    '--hide-scrollbars',
    '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  const at = await new Promise((done, fail) => {
    let said = ''; const late = setTimeout(() => fail(new Error('Chrome did not answer in 30 s')), 30_000);
    child.stderr.on('data', (b) => { said += b; const m = /DevTools listening on (ws:\S+)/.exec(said); if (m) { clearTimeout(late); done(m[1]); } });
    child.on('exit', () => fail(new Error('Chrome stopped')));
  });
  const { host } = new URL(at), tabs = await (await fetch(`http://${host}/json/list`)).json();
  const line = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl, { perMessageDeflate: false }), waiting = new Map(), listeners = [];
  await new Promise((done, fail) => { line.on('open', done); line.on('error', fail); });
  let n = 0;
  line.on('message', (text) => { const m = JSON.parse(text); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.fail(new Error(m.error.message));
    else w.done(m.result); } else for (const l of listeners) l(m); });
  const send = (method, params = {}) => new Promise((done, fail) => { waiting.set(++n, { done, fail }); line.send(JSON.stringify({ id: n, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  const size = (w, h, s = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: s, mobile: false });
  await size(width, height, scale);
  const run = async (code) => {
    const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    send, size, run, listen: (f) => listeners.push(f),
    go: async (url) => { const loaded = new Promise((done) => { listeners.push((m) => m.method === 'Page.loadEventFired' && done()); }); await send('Page.navigate', { url }); await loaded;
      await run('document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => 0)))).then(() => 1)'); },
    picture: async (box) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...(box ? { clip: { ...box, scale: 1 } } : {}) })).data, 'base64'),
    stop: async () => {
      line.close(); const gone = new Promise((done) => { child.removeAllListeners('exit'); child.on('exit', done); });
      if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { windowsHide: true }); else child.kill();
      await gone; for (let i = 0; i < 10; i++) { try { rmSync(home, { recursive: true, force: true }); return; } catch { await new Promise((d) => setTimeout(d, 200)); } }
    },
  };
}
