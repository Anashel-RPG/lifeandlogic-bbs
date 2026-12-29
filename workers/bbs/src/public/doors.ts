// follows: door, edge, view
// The pages that everybody reads: a visitor with no script, a search engine, an assistant. Every one is what a visitor may read, whoever asks.
import type { Asked, Line } from '#hub-core/door/list';
import { Refused, tell } from '#hub-core/door/refusal';
import { conferenceAt, CONFERENCE, from } from '../ask';
import { treeNow } from '../board/copies';
import type { Branch } from '../shapes/conf';
import { HISTORY } from '../words/history';
import { OWN, boardAt, PLACES } from '../words/links';
import { HELP } from '../words/opening';
import { ABOUT, NOT_FOUND } from '../words/pages';
import { PRIVACY } from '../words/privacy';
import { fillPaper, readPaper, type Paper, type ReadPaper } from '../words/say';
import { TERMS } from '../words/terms';
import { brief, paperHtml, postHtml, rowsHtml, shown, treeHtml, words } from './html';
import { copy, homeOf, marked, send, sheetOf, valuesOf, type Lang, type Sheet } from './shell';

type Env = Cloudflare.Env;
type Run = (asked: Asked<Env>) => Promise<Response>;
/** Seconds that a copy lives. A paper changes with a release, whose version is in the name of its copy. */
const LONG = 3600, SHORT = 3;

const open = (path: string, run: Run): Line<Env> => ({ method: 'GET', path, class: 'open', release: 1, run: async (asked) => {
  try { return await marked(asked.request, await run(asked)); } catch (e) { return trouble(asked, e); }
} });

/** The same page, byte for byte, for what does not exist and for what is closed to a visitor. */
async function trouble({ env, ctx, url }: Asked<Env>, error: unknown): Promise<Response> {
  if (error instanceof Refused && error.word === 'NOT_FOUND') return send(url.pathname, await sheetOf(ctx, env, 'none', LONG, () => ({
    title: NOT_FOUND.title.en, about: NOT_FOUND.title.en,
    html: (['en', 'fr'] as const).map((lang) => `<div lang="${lang}">${paperHtml(readPaper(NOT_FOUND, lang, valuesOf(env)), lang)}</div>`).join('\n'),
  })), 404);
  const { number } = tell(error);
  const answer = send(url.pathname, '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + `<title>${words(env.BOARD)}</title></head>`
    + `<body class="small"><main><h1>The board did not answer.</h1><p>Load this page again in a minute.</p>${number ? `<p>If it happens again, write to us with the number ${words(number)}.</p>` : ''}`
    + `<p><a href="${words(env.CONTACT)}">Contact us</a></p></main></body></html>`, 503);
  answer.headers.set('retry-after', '30');
  return answer;
}

const aboutOf = (paper: ReadPaper): string => brief(paper.parts[0]?.blocks.flatMap((b) => (b.kind === 'text' ? b.says : [])).join(' ') ?? '');
const paperAt = (path: string, lang: Lang, read: (env: Env) => ReadPaper, other?: Sheet['other'], source?: Paper): Line<Env> => open(path, async ({ env, ctx }) =>
  send(path, await sheetOf(ctx, env, path, LONG, () => {
    const paper = read(env);
    return { title: paper.title, about: aboutOf(paper), html: paperHtml(paper, lang, source), lang, path, still: path !== '/help', ...(other ? { other } : {}) };
  })));
const inEnglish = (path: string, paper: ReadPaper): Line<Env> => paperAt(path, 'en', (env) => fillPaper(paper, valuesOf(env)));
const inBoth = (paper: Paper, en: string, fr: string): Line<Env>[] => [
  paperAt(en, 'en', (env) => readPaper(paper, 'en', valuesOf(env)), { lang: 'fr', path: fr }, paper),
  paperAt(fr, 'fr', (env) => readPaper(paper, 'fr', valuesOf(env)), { lang: 'en', path: en }, paper),
];

/** The conferences that a visitor may read. The tree never names a closed one, and an address that it does not name wakes no object. */
const openOnes = async (ctx: ExecutionContext, env: Env): Promise<readonly Branch[]> => (await treeNow(ctx, env)).conferences.filter((c) => c.open);
async function openOne(ctx: ExecutionContext, env: Env, id: string): Promise<Branch> {
  const one = CONFERENCE.test(id) ? (await openOnes(ctx, env)).find((c) => c.id === id) : undefined;
  if (!one) throw new Refused('NOT_FOUND');
  return one;
}
/** A whole number of an address, as we would write it ourselves: « 007 » is another address, and shows nothing. */
const count = (text: string | null | undefined): number | null => (text && /^[1-9]\d{0,8}$/.test(text) ? Number(text) : null);

const conferences: Run = async ({ env, ctx, url }) => send(url.pathname, await sheetOf(ctx, env, '/conferences', SHORT, async () => {
  const list = treeHtml((await openOnes(ctx, env)).filter((c) => !['c-library', ...Object.values<string>(OWN)].includes(c.id)));
  return { title: 'Bulletin Boards', about: `The bulletin boards of ${env.BOARD} that anybody can read, with the purpose of each one.`, path: '/conferences',
    html: `<h1>Bulletin Boards</h1><p>Anybody can read these boards. You need an account to write in them.</p>${list || '<p>There is no open conference here yet.</p>'}` };
}));

const conference: Run = async ({ env, ctx, params, url }) => {
  const { id, last } = await openOne(ctx, env, params['id'] ?? ''), asked = count(url.searchParams.get('before')), before = asked && asked <= last ? asked : null;
  return send(url.pathname, await sheetOf(ctx, env, `/c/${id} ${before ?? 'newest'}`, SHORT, async () => {
    // The conference itself says what a visitor may read. The tree only spares it the question.
    const at = conferenceAt(env, id), view = await from(() => at.view(id, null)), page = await from(() => at.posts(id, null, before ? { before } : {}));
    const least = Math.min(...page.rows.map((row) => row.n)), path = before ? `/c/${id}?before=${before}` : `/c/${id}`;
    const more = page.more && page.rows.length ? `<p><a href="/c/${id}?before=${least}" rel="next">Earlier messages</a></p>` : '';
    const rooms = id === 'c-languages' ? treeHtml((await openOnes(ctx, env)).filter((c) => c.parent === id)) : '';
    return { title: shown(view.name), about: brief(view.about || view.name), path,
      html: `<h1>${words(shown(view.name))}</h1><p>${words(shown(view.about))}</p>${rooms || rowsHtml(id, page.rows) || '<p>There is no message to read on this page.</p>'}${more}` };
  }));
};

const post: Run = async ({ env, ctx, params, url }) => {
  const one = await openOne(ctx, env, params['id'] ?? ''), n = count(params['n']), { id } = one;
  if (!n) throw new Refused('NOT_FOUND');
  return send(url.pathname, await sheetOf(ctx, env, `/c/${id}/${n}`, SHORT, async () => {
    const it = await from(() => conferenceAt(env, id).read(id, null, n));
    // What waits, what was refused and what was removed has no page.
    if (it.state !== 'live') throw new Refused('NOT_FOUND');
    const title = shown(it.subject) || 'No title';
    return { title: `${title} · ${shown(one.name)}`, about: brief(it.body || title), path: `/c/${id}/${n}`, html: `<p><a href="/c/${id}">${words(shown(one.name))}</a></p>${postHtml(id, it)}` };
  }));
};

/** The plain address of a board shows the page of that board, whose own address stays the one that search engines keep. */
const named = (run: Run, board?: string): Run => (asked) => {
  const id = boardAt(board ?? asked.params['name'] ?? '');
  if (!id) throw new Refused('NOT_FOUND');
  return run({ ...asked, params: { ...asked.params, id } });
};
/** A window that needs the app. The words are for the preview of a shared link, and for a reader with no script. */
const windowPage = (path: string, title: string, about: string, listed = false): Run => async ({ env, ctx, url }) => send(url.pathname, await sheetOf(ctx, env, path, LONG, () => ({
  title, about, html: `<h1>${words(title)}</h1><p>${words(about)}</p><p>This page needs JavaScript.</p>`, ...(listed ? { path } : {}),
})));
const guidePage: Run = (asked) => {
  if (asked.params['n'] !== undefined && !count(asked.params['n'])) throw new Refused('NOT_FOUND');
  const { title, about } = PLACES['/user-guide']!;
  return windowPage('/user-guide', title, about, true)(asked);
};

const PLAIN = ['/', '/about', '/conferences', '/help', '/history', '/terms', '/conditions', '/privacy', '/confidentialite'] as const;
const robots: Run = async ({ env }) => send('/robots.txt', `User-agent: *\nDisallow: /api/\nDisallow: /files/\nDisallow: /sign-in\n\nSitemap: ${homeOf(env)}/sitemap.xml\n`, 200, 'text/plain');
const sitemap: Run = async ({ env, ctx }) => send('/sitemap.xml', await copy(ctx, env, 'sitemap', SHORT, async () => {
  const home = homeOf(env), one = (path: string, at?: number): string => `<url><loc>${words(home + path)}</loc>${at ? `<lastmod>${new Date(at).toISOString()}</lastmod>` : ''}</url>`;
  // A conference holds the links to its messages, and a sitemap has 50,000 addresses at most.
  const all = [...PLAIN.map((path) => one(path)), ...(await openOnes(ctx, env)).slice(0, 40_000).map((c) => one(`/c/${c.id}`, c.at))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.join('\n')}\n</urlset>\n`;
}), 200, 'application/xml');

const llms: Run = async ({ env, ctx }) => send('/llms.txt', await copy(ctx, env, 'llms', SHORT, async () => {
  const home = homeOf(env), line = (text: string): string => shown(text).replace(/\s+/g, ' ').replace(/[[\]]/g, '').trim();
  const list = (await openOnes(ctx, env)).slice(0, 500).map((c) => `- [${line(c.name)}](${home}/c/${c.id}): ${line(c.about)}`);
  return [`# ${env.BOARD}`, `> ${aboutOf(fillPaper(ABOUT, valuesOf(env)))}`,
    'Each page is plain HTML and can be read without a script. Members wrote the messages, and each message has its own address.',
    `## Pages\n\n- [About](${home}/about)\n- [Help](${home}/help)\n- [History](${home}/history)\n- [Terms](${home}/terms)\n- [Privacy](${home}/privacy)`,
    `## Open conferences\n\n${list.join('\n') || 'There is no open conference yet.'}`].join('\n\n') + '\n';
}), 200, 'text/plain');

/** The ways in of this area. `src/index.ts` joins them. */
export const lines: readonly Line<Env>[] = [
  open('/conferences', conferences), open('/c/:id', conference), open('/c/:id/:n', post),
  open('/board', conferences), open('/board/:name', named(conference)), open('/board/:name/:n', named(post)), open('/news', named(conference, 'news')), open('/news/:n', named(post, 'news')),
  open('/user-guide', guidePage), open('/user-guide/:n', guidePage),
  // It says the same for every name, so that nobody learns here which BBS exists.
  open('/bbs/:name', windowPage('/bbs', 'A BBS on the board', 'A place that a member runs, with its own picture and its own folders. Sign in to enter.')),
  ...Object.entries(PLACES).filter(([path]) => path !== '/user-guide').map(([path, { title, about }]) => open(path, windowPage(path, title, about))),
  inEnglish('/about', ABOUT), inEnglish('/help', HELP), inEnglish('/history', HISTORY), ...inBoth(TERMS, '/terms', '/conditions'), ...inBoth(PRIVACY, '/privacy', '/confidentialite'),
  open('/robots.txt', robots), open('/sitemap.xml', sitemap), open('/llms.txt', llms),
  // The page of the link in a letter. It spends nothing: the secret stays after the « # », and the page posts it.
  open('/sign-in', async ({ env, ctx }) => send('/sign-in', await sheetOf(ctx, env, '/sign-in', LONG, () => ({
    title: 'Sign in', about: `The sign-in page of ${env.BOARD}.`,
    html: '<div lang="en"><h1>Sign in</h1><p>This page needs JavaScript to open your account. Turn it on in your browser, then open the link of your letter again.</p></div>'
      + '<div lang="fr"><h1>Connexion</h1><p>Cette page a besoin de JavaScript pour ouvrir votre compte. Activez-le dans votre navigateur et ouvrez de nouveau le lien de votre courriel.</p></div>',
  })))),
];
