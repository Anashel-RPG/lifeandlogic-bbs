// follows: edge, simple, quiet
// One public page: its words laid in the app's own page, so that it reads without script. The app takes the same place when it has a window for it.
import { dress, type Page } from '#hub-core/page/headers';
import { near } from '../near';
import { PLACES } from '../words/links';
import type { Lang as Any } from '../shapes/base';
import { words } from './html';

type Env = Cloudflare.Env;
/** The public pages are in English, and the terms and the privacy page in French too. */
export type Lang = Exclude<Any, 'ko'>;
/** The headers of each address. Search engines may list a page that says `search`. */
export const OPEN: readonly Page[] = [
  ...['/conferences', '/c/*', '/news', '/news/*', '/board', '/board/*', '/user-guide', '/user-guide/*',
    '/about', '/help', '/history', '/terms', '/privacy'].map((path): Page => ({ path, kind: 'app', cache: 'ask', search: true, language: 'en' })),
  ...['/conditions', '/confidentialite'].map((path): Page => ({ path, kind: 'app', cache: 'ask', search: true, language: 'fr' })),
  { path: '/sign-in', kind: 'app' }, { path: '/bbs/*', kind: 'app' },
  // Windows of a member. A search engine has nothing to read there.
  ...Object.keys(PLACES).filter((path) => path !== '/user-guide').map((path): Page => ({ path, kind: 'app' })),
  ...['/robots.txt', '/sitemap.xml', '/llms.txt'].map((path): Page => ({ path, kind: 'part', cache: 600, search: true })),
];

/** Our first host is the one that search engines hear of, whatever host the request names. */
export const homeOf = (env: Env): string => `https://${env.HOSTS.split(',')[0]!.trim()}`;
export const valuesOf = (env: Env) => ({ board: env.BOARD, operator: env.RUN_BY, contact: env.CONTACT });

export interface Sheet {
  readonly title: string;
  readonly about: string;
  /** The markup of the article, made by `html.ts` alone. */
  readonly html: string;
  readonly lang?: Lang;
  /** The one address of this page, `/c/c-1/4`. Absent: search engines do not keep it. */
  readonly path?: string;
  /** The same page in the other language. */
  readonly other?: { readonly lang: Lang; readonly path: string };
  /** The app has no window for this page, so its script stays out: it would draw the board over the words. */
  readonly still?: boolean;
}

const NAV: Readonly<Record<Lang, readonly (readonly [path: string, says: string])[]>> = {
  en: [['/', 'Board'], ['/conferences', 'Bulletin Boards'], ['/help', 'Help'], ['/about', 'About'], ['/history', 'History'], ['/terms', 'Terms'], ['/privacy', 'Privacy']],
  fr: [['/', 'Babillard'], ['/conditions', 'Conditions'], ['/confidentialite', 'Confidentialité']],
};
const SAID = { en: { nav: 'Public pages', contact: 'Contact us', name: 'English' }, fr: { nav: 'Pages publiques', contact: 'Nous joindre', name: 'Français' } } as const;

async function draw(env: Env, sheet: Sheet): Promise<string> {
  const { lang = 'en', path, other, title, about, html } = sheet, home = homeOf(env), full = title === env.BOARD ? title : `${title} · ${env.BOARD}`;
  const meta = (name: string, value: string): string => `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${words(value)}">`;
  const same = (at: { lang: Lang; path: string }): string => `<link rel="alternate" hreflang="${at.lang}" href="${words(home + at.path)}">`;
  const head = [
    meta('description', about),
    ...(path ? [`<link rel="canonical" href="${words(home + path)}">`, meta('og:url', home + path), meta('og:type', 'article')] : []),
    ...(path ? [meta('og:site_name', env.BOARD), meta('og:title', title), meta('og:description', about)] : []),
    ...(path && other ? [same({ lang, path }), same(other)] : []),
  ].join('');
  const nav = NAV[lang].map(([to, says]) => `<a href="${to}"${to === path ? ' aria-current="page"' : ''}>${says}</a>`).join(' ');
  const turn = other ? ` <a href="${words(other.path)}" lang="${other.lang}" hreflang="${other.lang}">${SAID[other.lang].name}</a>` : '';
  const page = `<div class="paper"><nav aria-label="${SAID[lang].nav}">${nav}${turn}</nav>\n<article>${html}</article>\n`
    + `<footer><p><a href="${words(env.CONTACT)}">${SAID[lang].contact}</a></p></footer></div>`;
  const shell = await env.ASSETS.fetch(new URL('/', home));
  if (shell.status !== 200) throw new Error('the page of the app is not among the files');
  return new HTMLRewriter()
    .on('html', { element: (e) => void e.setAttribute('lang', lang) })
    .on('title', { element: (e) => void e.setInnerContent(full) })
    .on('script[type="module"]', { element: (e) => void (sheet.still && e.remove()) })
    // The page of the app describes the home page. Each page of ours keeps only its own description.
    .on('meta[name="description"]', { element: (e) => void e.remove() })
    .on('head', { element: (e) => void e.append(head, { html: true }) })
    .on('#board', { element: (e) => void e.setInnerContent(page, { html: true }) })
    .transform(new Response(shell.body, { headers: { 'content-type': 'text/html; charset=utf-8' } })).text();
}

/** The name of our copies says the place and the version that runs: a new release never shows the page of the last one, and the practice place never fills the copies of the other. */
export async function copy(ctx: ExecutionContext, env: Env, name: string, seconds: number, make: () => Promise<string>): Promise<string> {
  const again = async (one: () => Promise<string>): Promise<string> => (await near(ctx, `public ${homeOf(env)} ${name}`, env.CF_VERSION_METADATA?.id || 'none', seconds, one)).json();
  // When a copy ends, one reader makes the next one and the others wait for it. A reader who leaves in the middle holds nobody for more than PATIENCE.
  const alone = async (): Promise<string> => {
    const now = Date.now(), since = making.get(name);
    if (since !== undefined && now - since < PATIENCE) {
      while (making.get(name) === since && Date.now() - since < PATIENCE) await scheduler.wait(25);
      return again(alone);
    }
    making.set(name, now);
    try { return await make(); } finally { if (making.get(name) === now) making.delete(name); }
  };
  return again(alone);
}
const PATIENCE = 4000, making = new Map<string, number>();

/** One page, from the copy near the reader or made now. `name` never holds a word of the request that nobody checked. */
export async function sheetOf(ctx: ExecutionContext, env: Env, name: string, seconds: number, make: () => Promise<Sheet> | Sheet): Promise<string> {
  return copy(ctx, env, name, seconds, async () => draw(env, await make()));
}

/** The answer, with the headers of its address. The policy comes at the exit of `src/index.ts`. */
export const send = (path: string, body: string, status = 200, type = 'text/html'): Response =>
  dress(new Response(body, { status, headers: { 'content-type': `${type}; charset=utf-8` } }), OPEN, path);

/**
 * A page that anybody may keep has a mark made from its words. A reader who comes back with the same mark gets « 304 » and no words: the page is there already.
 * The words were read again before this, so a page that changed or closed is never held back.
 */
export async function marked(request: Request, answer: Response): Promise<Response> {
  if (answer.status !== 200 || /no-store/.test(answer.headers.get('cache-control') ?? 'no-store')) return answer;
  const body = await answer.arrayBuffer(), sum = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  const tag = `"${[...sum.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')}"`;
  const headers = new Headers(answer.headers), had = (request.headers.get('if-none-match') ?? '').split(',').map((one) => one.trim().replace(/^W\//, ''));
  headers.set('etag', tag);
  return had.includes(tag) ? new Response(null, { status: 304, headers }) : new Response(body, { headers });
}
