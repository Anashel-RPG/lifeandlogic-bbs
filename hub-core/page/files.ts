// follows: edge, release, proof
// Three readers use this file: the build, the Worker and the page. So it imports nothing that only one of them has.
import { within } from '#hub-core/limit';
import type { Question } from '#hub-core/release/live';

/** The bundler puts here each file whose name has a hash of its content. The browser keeps them for a year. */
const FOLDER = 'assets/';
const LIST = 'release.json', DAY = 86_400_000;

export interface OneFile { readonly sha256: string; /** The day a newer release replaced it. */ readonly replaced?: string }
/** release.json: what a release serves. Anybody who can open the page can read it. */
export interface Release { readonly v: 1; readonly build: string; readonly release: number; readonly oldest: number; readonly files: Readonly<Record<string, OneFile>> }

// ── The build ──
/** Reads one file of the release that is live. Null: that release does not have it. It throws when nobody answers, and the build stops. */
export type Last = (path: string) => Promise<Uint8Array | null>;

/** Reads the live address. For files behind a session, read the folder of the last release instead: a build never signs in. */
export const fromLive = (base: string, get: (url: string, init: RequestInit) => Promise<Response> = (url, init) => fetch(url, init)): Last => (path) =>
  within(20, async (signal) => {
    const r = await get(new URL(path, base).href, { signal, redirect: 'manual', headers: { 'cache-control': 'no-cache' } });
    if (r.status === 404) return null;
    if (r.status !== 200) throw new Error(`${path}: the live address answers ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });

const sha256 = async (bytes: Uint8Array): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const text = (bytes: Uint8Array | undefined): string => new TextDecoder().decode(bytes), bytesOf = (t: string): Uint8Array => new TextEncoder().encode(t);
const STARTS = /<script\b[^>]*>|<link\b[^>]*\brel=["']?(?:stylesheet|modulepreload|preload)\b[^>]*>/i, FIRST = /^<script src="\/first\.js"(?: data-[a-z]+="[^"]*")*>$/;
const inside = (name: string): boolean => name.startsWith(FOLDER) && !/(?:^|\/)\.{0,2}(?:\/|$)|[\\?#%]/.test(name);

export interface How {
  /** The number of this release, and the oldest one that we still want on a screen. */
  readonly release: number;
  readonly oldest: number;
  /** Or the reason why this release ships without the files of the earlier ones: the first release, or a repair while the live address is silent. */
  readonly last: Last | { readonly without: string };
  readonly days?: number;
  readonly now?: number;
}

/**
 * The step after the bundler. `files` holds the built folder by path, first.js included. It gives the files to write over it: the pages with their
 * release, the files that an open page may still ask for, and release.json. It throws when this build must not ship.
 */
export async function nextRelease(files: ReadonlyMap<string, Uint8Array>, how: How): Promise<{ write: Map<string, Uint8Array>; build: string; note: string }> {
  const { release, oldest, last, days = 7, now = Date.now() } = how, stop = (why: string): never => { throw new Error(`this build does not ship: ${why}`); };
  if (!(Number.isInteger(release) && Number.isInteger(oldest) && oldest >= 1 && oldest <= release)) stop(`release ${release} and oldest ${oldest} are not two release numbers`);
  const sums = new Map<string, string>(), write = new Map<string, Uint8Array>(), list: Record<string, OneFile> = {};
  for (const name of [...files.keys()].sort()) if (name !== LIST && name !== '_headers') sums.set(name, await sha256(files.get(name)!));
  const build = `${release}-${(await sha256(bytesOf([...sums].join('\n')))).slice(0, 8)}`;
  for (const [name, sum] of sums) if (name.startsWith(FOLDER)) list[name] = { sha256: sum };

  for (const name of sums.keys()) {
    if (!/\.html?$/.test(name)) continue;
    const html = text(files.get(name)), start = STARTS.exec(html)?.[0];
    for (const [, part = ''] of html.matchAll(/(?:src|href)=["']?\/(assets\/[^"'?#\s>]+)/g)) if (!files.has(part)) stop(`${name} asks for ${part}, which the build did not make`);
    if (html.includes('<meta name="release"')) stop(`${name} already has a release. Start from what the bundler made`);
    if (!/<script\b/i.test(html)) continue;
    if (!start || !FIRST.test(start) || !files.has('first.js')) stop(`${name} must load /first.js before any other script or style, with no async, no defer and no type`);
    write.set(name, bytesOf(html.replace(start!, () => `<meta name="release" content="${build}">${start}`)));
  }

  let note = '';
  if (typeof last !== 'function') {
    if (!last.without.trim()) stop('« without » says why the earlier files are left out');
    note = `ships without the files of the earlier releases: ${last.without}`;
  } else {
    const raw = await last(LIST);
    if (!raw) stop('the last release has no release.json. If this is the first one, say so in « without »');
    let old: Partial<Release> | null = null;
    try { old = JSON.parse(text(raw!)); } catch { /* a page came in its place */ }
    if (old?.v !== 1 || typeof old.files !== 'object') return stop('the release.json of the last release cannot be read');
    let kept = 0;
    const todo = Object.entries(old.files), one = async ([name, was]: [string, OneFile]): Promise<void> => {
      if (!inside(name)) stop(`the last release lists « ${name} », which is not a file of ${FOLDER}`);
      if (list[name]) { if (list[name].sha256 !== was.sha256) stop(`${name} changed and kept its name. Browsers keep the first one for a year, so new content takes a new name`); return; }
      const replaced = was.replaced ?? new Date(now).toISOString();
      if (now - Date.parse(replaced) >= days * DAY) return;
      const bytes = await last(name);
      if (!bytes) stop(`the last release lists ${name} and does not have it`);
      if (await sha256(bytes!) !== was.sha256) stop(`${name} is not the file that the last release lists`);
      write.set(name, bytes!);
      list[name] = { sha256: was.sha256, replaced };
      kept++;
    };
    // Seven days of releases can be thousands of files. Asked all at once, the last ones would wait past their time.
    await Promise.all(Array.from({ length: 20 }, async () => { for (let next = todo.shift(); next; next = todo.shift()) await one(next); }));
    note = `keeps ${kept} files of the last ${days} days`;
  }
  const made: Release = { v: 1, build, release, oldest, files: Object.fromEntries(Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1))) };
  write.set(LIST, bytesOf(`${JSON.stringify(made, null, 1)}\n`));
  return { write, build, note };
}

/** What the live check asks after the deploy, beside its own questions. */
export const liveFiles = (base: string, build: string): Question[] => [
  { what: 'the page', url: `${base}/`, status: 200, says: (t) => t.includes(`<meta name="release" content="${build}">`) },
  { what: 'the list of files', url: `${base}/${LIST}`, status: 200, says: (t) => JSON.parse(t).build === build },
  { what: 'the icon', url: `${base}/favicon.ico`, status: 200 },
  { what: 'a file that does not exist', url: `${base}/${FOLDER}none-00000000.js`, status: 404, says: (t) => !t.includes('<') },
];

// ── The Worker ──
export interface Serve {
  /** Whether the app draws this address. An address that ends like a file never comes here. */
  readonly isApp: (path: string) => boolean;
  /** Hears the name of a hashed file that is not there: after a deploy, it is the first sign of a lost release. */
  readonly missing?: (file: string) => void;
}
const NOBODY_KEEPS = { 'Cache-Control': 'no-store' };

/** Answers what no file matched: the app at its own addresses, a bare 404 for a file, and our « not found » page, 404.html, everywhere else. */
export async function servePage(request: Request, assets: Pick<Fetcher, 'fetch'>, { isApp, missing }: Serve): Promise<Response> {
  const url = new URL(request.url), path = url.pathname, bare = () => new Response('Not found', { status: 404, headers: { ...NOBODY_KEEPS, 'Content-Type': 'text/plain; charset=utf-8' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') return bare();
  if (path.startsWith(`/${FOLDER}`) || /\.[a-z0-9]{1,11}$/i.test(path)) {
    // Asked again for a project whose Worker runs before its files. A page that comes in the place of a script is a missing script.
    const file = await assets.fetch(request), page = (file.headers.get('Content-Type') ?? '').includes('text/html') && !/\.html?$/i.test(path);
    if (file.status !== 404 && !page) return file;
    if (path.startsWith(`/${FOLDER}`)) missing?.(path.slice(FOLDER.length + 1));
    return bare();
  }
  if (isApp(path)) return assets.fetch(new Request(new URL('/', url), { method: request.method, headers: request.headers }));
  const none = await assets.fetch(new URL('/404', url));
  return none.status === 200 ? new Response(none.body, { status: 404, headers: { ...NOBODY_KEEPS, 'Content-Type': 'text/html; charset=utf-8' } }) : bare();
}

// ── The page ──
/** What first.js offers to the app. */
export interface First {
  /** Before the page loads again, `read` gives what the person typed. The name says which order or which person it is about. Never a password or a code. Null: the field has left the screen. */
  keep(name: string, read: (() => string) | null): void;
  /** What was kept, once. */
  kept(name: string): string | null;
  /** While one of them says true, the page never loads again by itself: a call, a write under way. Nothing else knows about them. It gives back what ends this. */
  busy(read: () => boolean): () => void;
  /** For an app that caught the failure of a part by itself. */
  lost(): void;
  /** Keeps what was typed, then loads the page again. For a button. */
  again(): void;
  /** The name of the screen that is shown, from the project's list. */
  screen(name: string): void;
  report(kind: string, error: unknown, path?: string): void;
}
/** Undefined when first.js did not load: the app then works without it. */
export const first = (): First | undefined => (globalThis as { first?: First }).first;

interface Seen { readonly visibilityState: string; addEventListener(event: 'visibilitychange', heard: () => void): void }
/** Asks release.json when the page comes back to view, every ten minutes at most. `show` offers the new version or takes the offer away. It never forces one. */
export function watchRelease(mine: number, show: (offer: boolean) => void): void {
  const page = (globalThis as { document?: Seen }).document;
  let asked = 0;
  const ask = async () => {
    if (page?.visibilityState !== 'visible' || Date.now() - asked < 600_000) return;
    asked = Date.now();
    try {
      const { oldest } = await within(10, async (signal) => (await fetch(`/${LIST}`, { cache: 'no-store', signal })).json() as Promise<Partial<Release>>);
      if (typeof oldest === 'number') show(mine < oldest);
    } catch { asked = 0; /* no line: the next return asks again */ }
  };
  page?.addEventListener('visibilitychange', () => void ask());
  void ask();
}
