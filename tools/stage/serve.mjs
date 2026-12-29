// follows: simple, edge
// The built page on this computer only, with the headers of the edge, and the invented answers behind /api.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.gif': 'image/gif' };
/** `_headers`: an address, then its lines set in. */
export function rulesIn(text) {
  const rules = [];
  for (const line of text.split('\n').map((l) => l.trimEnd())) {
    if (!line || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) { rules.push({ path: new RegExp(`^${line.trim().split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`), set: [] }); continue; }
    const at = line.indexOf(':');
    if (at > 0) rules.at(-1)?.set.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
  }
  return rules;
}
const bodyOf = async (request) => { const parts = []; for await (const part of request) parts.push(part); return Buffer.concat(parts); };

/** `answer(method, path, input)` gives a value, `{ status, body }`, or undefined when nobody knows the door. */
export async function serve(folder, answer) {
  const rules = rulesIn(readFileSync(join(folder, '_headers'), 'utf8')), unknown = new Set(), broken = [];
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost'), path = decodeURIComponent(url.pathname), { method } = request, bytes = await bodyOf(request);
    const file = normalize(join(folder, path === '/' ? 'index.html' : path)), here = file.startsWith(normalize(folder)) && existsSync(file) && statSync(file).isFile() && !file.endsWith('_headers');
    if (here && (method === 'GET' || method === 'HEAD')) {
      for (const rule of rules) if (rule.path.test(path)) for (const [name, value] of rule.set) response.setHeader(name, value);
      response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
      // A day, as the board says it in src/pages.ts.
      if (path.startsWith('/icons/')) response.setHeader('cache-control', 'public, max-age=86400');
      response.end(method === 'HEAD' ? undefined : readFileSync(file));
      return;
    }
    const json = /json/.test(request.headers['content-type'] ?? '');
    let input = method === 'GET' ? Object.fromEntries(url.searchParams) : bytes, got;
    try {
      if (method !== 'GET' && (json || !bytes.length)) input = bytes.length ? JSON.parse(bytes.toString()) : undefined;
      got = await answer(method, path, input);
    } catch (e) { broken.push(`${method} ${path}: ${e.stack}`); got = { status: 500, body: { error: 'TRY_AGAIN' } }; }
    if (got === undefined) { unknown.add(`${method} ${path}`); got = { status: 404, body: { error: 'NOT_FOUND' } }; }
    const own = typeof got?.status === 'number' && 'body' in got, { status, body, type } = own ? got : { status: 200, body: got };
    response.statusCode = status;
    response.setHeader('cache-control', 'no-store');
    response.setHeader('content-type', type ?? 'application/json');
    if (type?.startsWith('text/html')) for (const rule of rules) if (rule.path.test('/')) for (const [name, value] of rule.set) response.setHeader(name, value);
    response.end(Buffer.isBuffer(body) || type ? body : JSON.stringify(body));
  });
  await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok); });
  return { base: `http://localhost:${server.address().port}`, unknown, broken, close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}
