// follows: simple, proof
// The model, in a temporary copy where the board has our name. The model itself is only read.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';

export const BOARD = 'Life and Logic', SIZE = [960, 680];
export const LOOKS = ['stripes', 'office', 'early'];
export const SCENES = [
  'desktop', 'splash', 'login', 'mail', 'read', 'compose', 'board', 'harbor', 'chat', 'directory', 'files', 'picture', 'movie', 'sound', 'settings', 'icons', 'profile',
  'search', 'history', 'access', 'calendar', 'session', 'offline', 'help',
];
/** Thursday 16 December 1999, 9:30 in Montréal: the week that the model's calendar shows. */
export const NOW = Date.UTC(1999, 11, 16, 14, 30);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.zip': 'application/zip',
};
/** The policy of the real page. A sheet or a control that needs more is seen here first. */
export const POLICY = "default-src 'self'; object-src 'none'; base-uri 'none'; require-trusted-types-for 'script'";

/**
 * Copies the model to `to`, and writes our name in it. Gives { set, looks }: its own words for the set Workshop and for each look. The address of a scene holds them.
 * `names`: the file with these words, kept with the model. { looks: { stripes: word }, set: where the word of the set stands, places: [{ file, find, put, times }] }:
 * what is found in a file, what takes its place, and how many times it is there.
 */
export function copyModel(from, to, names, library) {
  if (!existsSync(names)) throw new Error(`the names of the model are missing: ${names}`);
  const { looks, set: where, places } = JSON.parse(readFileSync(names, 'utf8'));
  cpSync(from, to, { recursive: true });
  const list = join(to, 'data/icons/library.js');
  if (!existsSync(list)) {
    if (!library) throw new Error('the model has no data/icons/library.js. Say where it is with --library <file>');
    mkdirSync(dirname(list), { recursive: true }); cpSync(library, list);
  }
  const set = new RegExp(where).exec(readFileSync(join(to, 'prototype/index.html'), 'utf8'))?.[1];
  if (!set) throw new Error('the model has no set of icons of the first drawing');
  for (const { file: name, find, put, times } of places) {
    const file = join(to, 'prototype', name), text = readFileSync(file, 'utf8'), what = new RegExp(find, 'g'), found = text.match(what)?.length ?? 0;
    if (found !== times) throw new Error(`${name}: ${what} is found ${found} times, and ${times} was expected. The model changed`);
    writeFileSync(file, text.replace(what, () => put.replaceAll('{board}', BOARD)));
  }
  return { set, looks };
}
export const sceneOf = (base, { set, looks }, scene, look) => `${base}/model/prototype/index.html?skin=${looks[look]}&scene=${scene}&icons=${set}&guide=1`;

/** Serves folders and made pages on this computer only. `roots`: { '/model/': folder }. `pages`: a Map of address → { html, strict }. Range is answered, as a film asks for it. */
export async function serve(roots, pages = new Map()) {
  const server = createServer((ask, give) => {
    const path = decodeURIComponent(new URL(ask.url, 'http://x').pathname), page = pages.get(path);
    if (page) { give.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store', ...(page.strict ? { 'content-security-policy': POLICY } : {}) }); give.end(page.html); return; }
    const root = Object.keys(roots).filter((r) => path.startsWith(r)).sort((a, b) => b.length - a.length)[0];
    const file = root && normalize(join(roots[root], path.slice(root.length)));
    if (!file || !file.startsWith(normalize(roots[root]) + sep) || !existsSync(file) || !TYPES[extname(file)]) { give.writeHead(404); give.end(); return; }
    const bytes = readFileSync(file), part = /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? ''), head = { 'content-type': TYPES[extname(file)], 'accept-ranges': 'bytes',
      'cache-control': 'no-store' };
    if (!part) { give.writeHead(200, { ...head, 'content-length': bytes.length }); give.end(bytes); return; }
    const first = Number(part[1]), last = part[2] ? Math.min(Number(part[2]), bytes.length - 1) : bytes.length - 1;
    give.writeHead(206, { ...head, 'content-range': `bytes ${first}-${last}/${bytes.length}`, 'content-length': last - first + 1 }); give.end(bytes.subarray(first, last + 1));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}
