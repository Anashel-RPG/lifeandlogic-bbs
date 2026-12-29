// follows: door, edge, vault

/**
 * app       our own application. It runs its own files, and nothing else unless its line names it.
 * small     a sign-in card, an approval, an answer in JSON, an error. It starts from nothing allowed.
 * document  a PDF, a picture, a sound or a film that we made. It opens in its own tab and runs no script.
 * upload    a file that a person sent. A picture, a sound or a film is shown. The rest is a download.
 * sealed    a page that we do not trust. It runs with no origin, so no cookie, and it can call nobody. It can still move its own window to another address.
 * part      a script, a style, a font or a picture of our build. It is not a page.
 */
export type Kind = 'app' | 'small' | 'document' | 'upload' | 'sealed' | 'part';
type Directive = 'script-src' | 'style-src' | 'img-src' | 'font-src' | 'media-src' | 'connect-src' | 'frame-src' | 'worker-src' | 'form-action';

/** One line of the project's list: an address, its kind, and what it needs beyond its kind. */
export interface Page {
  /** `/orders`, or `/orders/*` for all that is below. The most precise line wins. */
  path: string;
  kind: Kind;
  /** Left out: private, never stored. `ask`: kept, and checked at each visit. `forever`: a part with its hash in its name. A number: seconds, for everyone. */
  cache?: 'ask' | 'forever' | number;
  /** Search engines may list it. */
  search?: true;
  /** The language of its words, as `fr`. */
  language?: string;
  /** app and small: each outside address, by its host. `https://*.example.com` is taken for all but a script. */
  load?: Partial<Record<Directive, readonly string[]>>;
  /** app and small: what the page asks the person for. */
  uses?: readonly ('microphone' | 'camera' | 'geolocation' | 'display-capture')[];
  /** Who may put it in a frame: `'self'` in its quotes, or an exact address. Left out: nobody, and only ourselves for a sealed page. */
  framedBy?: readonly string[];
  /** app and small: our door that receives what the browser refused. */
  reports?: string;
  /** app and small, for a page already in use: the policy it enforces today, or ''. That one stays, and the new one only reports. `framedBy` applies at once. */
  trial?: string;
}

/** What only one answer knows. A value that is not a plain address is left out, so a bad one opens nothing. */
export interface Said {
  nonce?: string;
  framedBy?: readonly string[];
  /** Where a form of this page ends, when our answer to it sends the person to another site. */
  form?: readonly string[];
  /** The name of a file that is opened or downloaded. */
  name?: string;
}

const SELF = "'self'", INLINE = "'unsafe-inline'", PRIVATE = 'private, no-store, no-transform';
const POLICY: Record<Exclude<Kind, 'part'>, Record<string, readonly string[]>> = {
  app: {
    'default-src': [SELF], 'script-src': [SELF], 'style-src': [SELF, INLINE], 'img-src': [SELF, 'data:', 'blob:'], 'font-src': [SELF], 'media-src': [SELF, 'blob:'],
    'connect-src': [SELF], 'frame-src': [SELF], 'worker-src': [SELF], 'object-src': [], 'base-uri': [], 'form-action': [SELF],
  },
  small: { 'default-src': [], 'script-src': [], 'style-src': [SELF, INLINE], 'img-src': [SELF, 'data:'], 'font-src': [SELF], 'connect-src': [SELF], 'base-uri': [], 'form-action': [SELF] },
  document: { 'default-src': [], 'style-src': [INLINE], 'img-src': [SELF], 'media-src': [SELF], 'object-src': [SELF], 'base-uri': [], 'form-action': [] },
  upload: { 'default-src': [], 'style-src': [INLINE], 'img-src': [SELF], 'media-src': [SELF], 'base-uri': [], 'form-action': [] },
  sealed: {
    'default-src': [], 'script-src': [SELF, INLINE], 'style-src': [SELF, INLINE], 'img-src': [SELF, 'data:', 'blob:'], 'font-src': ['data:'], 'media-src': [SELF, 'data:', 'blob:'],
    'connect-src': [], 'base-uri': [], 'form-action': [],
  },
};
const SANDBOX: Partial<Record<Kind, string>> = { sealed: 'sandbox allow-scripts; ', upload: 'sandbox; ' };
const PICTURES_SOUNDS_FILMS = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/webm', 'video/mp4', 'video/webm'];
const SHOWN: Partial<Record<Kind, readonly string[]>> = { document: ['application/pdf', ...PICTURES_SOUNDS_FILMS], upload: PICTURES_SOUNDS_FILMS };

const FRAMER = /^(?:'self'|https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?)$/;
const TARGET = /^(?:https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+|http:\/\/(?:localhost|127\.0\.0\.1))(?::\d+)?$/;
const SOURCE = /^(?:blob:|data:|(?:https|wss):\/\/(?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?)$/;
const all = (page: Page, what: string, list: readonly string[], good: RegExp) => {
  for (const x of list) if (!good.test(x) || (what === 'script-src' && (x === 'data:' || x.includes('*')))) throw new Error(`${page.path}: ${what} does not take « ${x} »`);
  return list;
};

/** The full set of headers of one address. The file `_headers` and the Worker both take it from here. */
export function headersFor(page: Page, said: Said = {}, hashes: readonly string[] = []): Record<string, string> {
  const { kind } = page, ours = kind === 'app' || kind === 'small';
  if (!ours && (page.load || page.uses || page.reports || page.trial !== undefined)) throw new Error(`${page.path}: load, uses, reports and trial are for an app or a small page`);
  if (page.cache === 'forever' && kind !== 'part') throw new Error(`${page.path}: a browser would keep this page and its old policy for a year`);
  const out: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Strict-Transport-Security': 'max-age=31536000',
    // Nothing of our addresses goes outside. « no-referrer » would also make our own forms say « Origin: null ».
    'Referrer-Policy': 'same-origin',
    'Cache-Control': said.nonce || said.framedBy || said.form || page.cache === undefined ? PRIVATE : page.cache === 'ask' ? (kind === 'part' ? 'no-cache' : 'no-cache, no-transform') : page.cache === 'forever' ? 'public, max-age=31536000, immutable' : `public, max-age=${page.cache}`,
  };
  if (!page.search) out['X-Robots-Tag'] = 'noindex, nofollow';
  if (page.language) out['Content-Language'] = page.language;
  if (kind === 'part') return out;

  const framers = [...all(page, 'framedBy', page.framedBy ?? (kind === 'sealed' ? [SELF] : []), FRAMER), ...(said.framedBy ?? []).filter((x) => FRAMER.test(x))];
  const rules = { ...POLICY[kind] }, add = (name: string, more: readonly string[]) => { if (more.length) rules[name] = [...(rules[name] ?? []), ...more]; };
  if (ours) {
    for (const [name, more] of Object.entries(page.load ?? {})) add(name, all(page, name, more, SOURCE));
    add('script-src', [...hashes, ...(said.nonce ? [`'nonce-${said.nonce}'`] : [])]);
    add('form-action', (said.form ?? []).filter((x) => TARGET.test(x)));
  }
  const write = (r: Record<string, readonly string[]>) => Object.entries(r).map(([name, list]) => `${name} ${list.join(' ') || "'none'"}`).join('; ');
  const frame = write({ 'frame-ancestors': framers });
  let policy = `${SANDBOX[kind] ?? ''}${write(rules)}; ${frame}`;
  if (page.reports) {
    if (!/^\/[\w./-]*$/.test(page.reports)) throw new Error(`${page.path}: reports is a door of ours, « ${page.reports} » is not`);
    policy += `; report-uri ${page.reports}; report-to page`;
    out['Reporting-Endpoints'] = `page="${page.reports}"`;
  }
  out['Content-Security-Policy'] = page.trial === undefined ? policy : page.trial ? `${page.trial}, ${frame}` : frame;
  if (page.trial !== undefined) out['Content-Security-Policy-Report-Only'] = policy;
  // The older form of the same answer. It cannot name another site, so it is left out when there is one.
  if (framers.every((x) => x === SELF)) out['X-Frame-Options'] = framers.length ? 'SAMEORIGIN' : 'DENY';
  out['Permissions-Policy'] = ['camera', 'microphone', 'geolocation', 'display-capture', 'payment', 'usb'].map((x) => `${x}=(${page.uses?.some((u) => u === x) ? 'self' : ''})`).join(', ');
  // A sealed page has no origin, so it asks for its own files as a stranger would.
  if (kind !== 'sealed') out['Cross-Origin-Resource-Policy'] = 'same-origin';
  return out;
}

/** What the exit takes off first, so that nothing written by hand is left beside ours. */
const TAKEN_OFF = [...Object.keys(headersFor({ path: '/', kind: 'app', reports: '/', trial: '' })), 'Expires', 'CDN-Cache-Control', 'Cloudflare-CDN-Cache-Control'];

const wide = (page: Page) => page.path.endsWith('*'), start = (page: Page) => page.path.slice(0, -1);
const covers = (page: Page, path: string) => (wide(page) ? path.startsWith(start(page)) : page.path === path);
const precise = (page: Page) => page.path.length - (wide(page) ? 1.5 : 0);
const lineOf = (pages: readonly Page[], path: string) => pages.filter((p) => covers(p, path)).sort((a, b) => precise(b) - precise(a))[0];

/** The Worker's one exit: it takes off what was written by hand and puts on the headers of the address. An address with no line is a small page. */
export function dress(response: Response, pages: readonly Page[], path: string, said: Said = {}): Response {
  if (response.status === 101) return response;
  const type = (response.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  const line = lineOf(pages, path) ?? { path, kind: 'small' };
  // An error or a redirect is a small page wherever it happens. So is a page sent in the place of a missing script: nobody keeps it for a year.
  const instead = (response.status >= 300 && response.status !== 304) || (line.kind === 'part' && type === 'text/html');
  const page: Page = instead ? { path, kind: 'small', framedBy: line.framedBy ?? (line.kind === 'sealed' ? [SELF] : []) } : line;
  const out = new Response(response.body, response);
  for (const name of TAKEN_OFF) out.headers.delete(name);
  for (const [name, value] of Object.entries(headersFor(page, said))) out.headers.set(name, value);
  // A cookie belongs to one person, so nobody else gets that answer.
  if (out.headers.has('Set-Cookie')) out.headers.set('Cache-Control', PRIVATE);
  const shown = SHOWN[page.kind];
  if (shown && response.status !== 304) {
    const name = said.name ?? 'file', plain = name.replace(/[^\w. -]/g, '_'), open = shown.includes(type);
    const exact = encodeURIComponent(name.toWellFormed()).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
    // The type that was read, alone: in « image/png;a=,text/html » a browser reads the last one.
    out.headers.set('Content-Type', open ? type : 'application/octet-stream');
    out.headers.set('Content-Disposition', `${open ? 'inline' : 'attachment'}; filename="${plain}"; filename*=UTF-8''${exact}`);
  }
  return out;
}

/**
 * For the build: the text of `_headers`, from the same list. `files` holds each file of the folder by its path, with the text of the HTML ones.
 * It stops the build when a page has no line, or when the platform would cut or mix what the list says.
 */
export async function headersFile(pages: readonly Page[], files: Readonly<Record<string, string>>): Promise<string> {
  const stop = (why: string): never => { throw new Error(`_headers: ${why}`); };
  const used = new Map<Page, Set<string>>();
  for (const page of pages) {
    if (!/^\/(?:[\w.~-]+\/)*(?:[\w.~-]*|\*)$/.test(page.path)) stop(`« ${page.path} » is not an address, or one that ends with /*`);
    if (pages.some((p) => p !== page && p.path === page.path)) stop(`« ${page.path} » has two lines`);
    // A line of the Worker has no file here. Its mistake would otherwise wait for the first visitor.
    headersFor(page);
  }
  for (const [name, text] of Object.entries(files)) {
    const file = name.replaceAll('\\', '/'); // Some computers write « guides\start.html ».
    const html = /\.html?$/.test(file), path = `/${file}`.replace(/(?:(?<=\/)index)?\.html$/, ''), page = lineOf(pages, path);
    if (html && (!page || page.kind === 'part')) stop(`${file} is a page, and no line says its kind`);
    if (!page) continue;
    if (page.kind === 'upload') stop(`${file} is a file of ours at the address of an upload`);
    const hashes = used.get(page) ?? new Set();
    used.set(page, hashes);
    if (html && (page.kind === 'app' || page.kind === 'small')) for (const h of await scriptHashes(text)) hashes.add(h);
  }
  if (used.size > 100) stop('the platform reads 100 rules');
  const blocks = [...used].map(([page, hashes]) => {
    // The platform joins two rules that set the same header. The precise one first takes off what the wide one put on.
    const wider = [...used.keys()].filter((p) => p !== page && wide(p) && covers(p, wide(page) ? start(page) : page.path));
    if (wider.some((p) => start(p) === page.path)) stop(`« ${page.path} » is read before « ${page.path}* » and would get both: name the addresses below it one by one`);
    const off = new Set(wider.flatMap((p) => Object.keys(headersFor(p))));
    const lines = [...[...off].map((name) => `  ! ${name}`), ...Object.entries(headersFor(page, {}, [...hashes])).map(([name, value]) => `  ${name}: ${value}`)];
    const long = lines.find((l) => l.length > 2000);
    if (long) stop(`${page.path}: a line has ${long.length} characters and the platform reads 2,000. Put the scripts in files, or send this page from the Worker`);
    return [page.path, ...lines].join('\n');
  });
  return `${blocks.sort().join('\n\n')}\n`;
}

/** The hash of each inline script of a page, taken from the text that ships. The browser reads a line end as one character, so we do too. */
export async function scriptHashes(html: string): Promise<string[]> {
  const out: string[] = [];
  for (const [, open = '', body = ''] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\ssrc\s*=/i.test(open) || /\stype\s*=\s*["']?application\/(?:ld\+)?json/i.test(open)) continue;
    const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.replace(/\r\n?/g, '\n')));
    out.push(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(sum)))}'`);
  }
  return out;
}

/** The number, used once, of the script in a page that the Worker writes. */
export const newNonce = (): string => crypto.randomUUID();
/** Data placed inside a script element. Nothing in it can end the script. */
export const forScript = (data: unknown): string => (JSON.stringify(data) ?? 'null').replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
/** A word placed in a page, between tags or inside a quoted attribute. */
export const forText = (word: string): string => word.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
