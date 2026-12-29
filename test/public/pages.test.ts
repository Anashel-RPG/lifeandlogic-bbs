// follows: proof, edge, door
// The public pages, as a visitor with no script and a search engine receive them. The tree and one conference are played here, so that each case is chosen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { refuse } from '#hub-core/door/refusal';
import { opensAt } from '../../workers/bbs/app/shell/rules';
import { Board, Conference } from '../../workers/bbs/src/index';
import type { Branch, ConferenceView, Post, PostRow, Posts, Tree } from '../../workers/bbs/src/shapes/conf';
import { bodyHtml, brief, shown, words } from '../../workers/bbs/src/public/html';
import { firstConferences } from '../../workers/bbs/src/board/first';
import { FACTS } from '../../workers/bbs/src/words/facts';
import { BOARDS, PLACES } from '../../workers/bbs/src/words/links';
import { HOST, env, member, visitor } from '../kit';

const AT = Date.UTC(2026, 11, 20, 15, 4), HARBOUR = 'c-harbour', CELLAR = 'c-cellar', MEMBERS = 'c-membersonly', WICKED = '<img src=x onerror=alert(1)>';
const branch = (id: string, name: string, more: Partial<Branch> = {}): Branch => ({ id, name, parent: null, about: `About ${name}.`, icon: 'board', kind: 'talk', open: true, last: 9, at: AT, order: 0, ...more });
// Ahead of the face of the real board, which counts its own versions: a tree that is older than the face is asked for again.
const TREE: Tree = { v: 1_000_000, rooms: [], conferences: [
  branch(HARBOUR, 'The Harbour', { about: `Boats and "nets" ${WICKED}`, order: 1 }), branch('c-pier7', 'The Pier', { parent: HARBOUR }), branch(MEMBERS, 'Members Only', { open: false }),
  branch('c-empty', 'The Empty Room', { last: 0, order: 2 }),
  branch('c-arrivals', 'Introduce Yourself', { order: 3 }), branch('c-news', 'The Test Board', { order: 4 }), branch('c-headlines', 'News', { order: 4 }),
] };
const row = (n: number, more: Partial<PostRow> = {}): PostRow => ({ n, from: { id: `p_${n}`, name: 'Ada Lark' }, subject: `Subject ${n}`, at: AT + n, size: 10, files: 0, state: 'live', thread: n, parent: null, depth: 0, ...more });
const ROWS = [row(3, { from: { id: null, name: 'The Board Itself' } }), row(4, { subject: WICKED }),
  row(5, { state: 'pending', subject: 'Waits for a yes' }), row(6, { state: 'removed', subject: 'Taken away' }), row(7, { from: { id: null, name: '' } })];
const POSTS: Record<number, Post> = {
  4: { ...row(4, { subject: WICKED, parent: 3, files: 2 }), attached: [], body: `Hello ${WICKED}\n\n> an older line\n\nSee https://example.com/a. Write to ada@example.com or <script>alert(1)</script>` },
  5: { ...row(5, { state: 'pending', subject: 'Waits for a yes' }), attached: [], body: 'A secret until then' },
};
const page = async (path: string): Promise<{ status: number; text: string; headers: Headers }> => { const r = await visitor.fetch(path); return { status: r.status, text: await r.text(), headers: r.headers }; };

// Thirteen pages one after the other, on a computer that may be doing much else.
vi.setConfig({ testTimeout: 60_000 });
let views: ReturnType<typeof vi.spyOn>, lists: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.spyOn(Board.prototype, 'tree').mockImplementation(() => TREE);
  views = vi.spyOn(Conference.prototype, 'view').mockImplementation((id: string) => { const b = TREE.conferences.find((c) => c.id === id); return b ? ({ ...b } as unknown as ConferenceView) : refuse('NOT_FOUND'); });
  lists = vi.spyOn(Conference.prototype, 'posts').mockImplementation((id: string, _who, ask) => ({ v: 1, last: 9, rows: id === HARBOUR ? ROWS.filter((r) => r.n < (ask.before ?? 99)) : [], more: id === HARBOUR && !ask.before }) as Posts);
  vi.spyOn(Conference.prototype, 'read').mockImplementation((_id: string, _who, n: number) => POSTS[n] ?? refuse('NOT_FOUND'));
});
afterEach(() => { vi.restoreAllMocks(); });

describe('the plain addresses', () => {
  it('each one answers with the page of the app, and an address of nothing is not there', async () => {
    for (const path of ['/board', '/user-guide', '/user-guide/7', '/bbs/anything', ...Object.keys(PLACES)]) {
      const { status, text } = await page(path);
      expect([status, text.includes('<script type="module"'), opensAt(path, '') !== null], path).toEqual([200, true, true]);
      expect(text.match(/<meta name="description" content="[^"]{10,}">/g), path).toHaveLength(1);
    }
    for (const path of ['/board/nowhere', '/board/constructor', '/user-guide/0', '/user-guide/x', '/chat/7', '/bbs']) expect((await page(path)).status, path).toBe(404);
  });
  it('a board by its name is the page of that board, and its own address stays the one to keep', async () => {
    for (const [path, id, name] of [['/board/new-users', 'c-arrivals', 'Introduce Yourself'], ['/board/arrivals', 'c-arrivals', 'Introduce Yourself'], ['/news', 'c-headlines', 'News'], ['/board/introduce-yourself', 'c-arrivals', 'Introduce Yourself']] as const) {
      const { status, text, headers } = await page(path);
      expect([status, headers.get('x-robots-tag')], path).toEqual([200, null]);
      expect(text, path).toContain(`<link rel="canonical" href="${HOST}/c/${id}">`); expect(text, path).toContain(`<h1>${name}</h1>`);
    }
    expect((await page('/news/4')).text).toContain(`<link rel="canonical" href="${HOST}/c/c-headlines/4">`);
  });
  it('names the boards that the board really makes', () => { const made = firstConferences(env); for (const [name, id] of Object.entries(BOARDS)) expect(made[id], name).toBeDefined(); });
});
describe('the papers', () => {
  const PAPERS = [['/about', 'en', 'What this is'], ['/help', 'en', 'How to read'], ['/history', 'en', 'Calling a board'], ['/terms', 'en', 'Who may join?'], ['/conditions', 'fr', 'Qui peut s’inscrire'],
    ['/privacy', 'en', 'What are your rights?'], ['/confidentialite', 'fr', 'Quels sont vos droits']] as const;
  it('each one reads whole, in its language, and the script of the app comes only where the app has a window for it', async () => {
    for (const [path, lang, says] of PAPERS) {
      const { status, text, headers } = await page(path);
      expect([status, headers.get('content-language'), headers.get('content-type')], path).toEqual([200, lang, 'text/html; charset=utf-8']);
      expect(text, path).toContain(`<html lang="${lang}">`);
      expect(text, path).toMatch(new RegExp(`<main id="board"><div class="paper">[^]*<h2>${says.replace('?', '\\?')}`));
      expect(text, path).toContain('<script src="/first.js"></script>');
      // The app draws the board in the place of the words. A paper that has no window would never be read.
      expect(text.includes('<script type="module"'), path).toBe(opensAt(path, '') !== null);
      expect(text, path).not.toMatch(/\{[a-z]+\}/);
      expect(text, path).toContain(`<link rel="canonical" href="${HOST}${path}">`);
      expect(text, path).toMatch(/<title>[^<]+ · Life and Logic BBS<\/title>/);
      expect(text.match(/<meta name="description" content="[^"]{20,}">/g), path).toHaveLength(1);
      expect(text, path).toContain(`href="${env.CONTACT}"`);
    }
  });
  it('each sentence on data has its key on its own element, the same in both languages', async () => {
    for (const [en, fr, paper] of [['/terms', '/conditions', 'terms'], ['/privacy', '/confidentialite', 'privacy']] as const) {
      const mine = FACTS.filter((f) => f.at.startsWith(`${paper}.`));
      for (const [path, lang] of [[en, 'en'], [fr, 'fr']] as const) {
        const { text } = await page(path), found = [...text.matchAll(/<(?:p|li) data-fact="([^"]+)">([^<]*)</g)].map(([, id, says]) => [id, says]);
        expect(found, path).toEqual(mine.map((f) => [f.id, words(f[lang])]));
      }
    }
  });
  it('search engines may list them, nobody rewrites them on the way, and the policy allows no script written in the page', async () => {
    for (const [path] of PAPERS) {
      const { headers, text } = await page(path);
      expect([headers.get('x-robots-tag'), headers.get('cache-control'), headers.get('set-cookie')], path).toEqual([null, 'no-cache, no-transform', null]);
      expect(headers.get('content-security-policy'), path).toContain("script-src 'self'; style-src 'self'");
      expect(headers.get('content-security-policy'), path).not.toContain('unsafe');
      expect(text, path).not.toMatch(/ style=| on\w+=|<style/);
    }
  });
  it('terms and privacy name each other’s language, and a person sees the way to it', async () => {
    for (const [en, fr] of [['/terms', '/conditions'], ['/privacy', '/confidentialite']] as const) {
      expect((await page(en)).text).toMatch(new RegExp(`hreflang="fr" href="${HOST}${fr}"[^]*<a href="${fr}" lang="fr" hreflang="fr">Français</a>`));
      expect((await page(fr)).text).toMatch(new RegExp(`hreflang="en" href="${HOST}${en}"[^]*<a href="${en}" lang="en" hreflang="en">English</a>`));
    }
  });
});

describe('the conferences', () => {
  it('names the open ones, each under its own, and never one that is for members', async () => {
    const { text } = await page('/conferences');
    expect(text).toMatch(/href="\/c\/c-harbour"><b>The Harbour<\/b>[^]*<ul><li><p><a href="\/c\/c-pier7">/);
    expect(text).not.toContain('Members Only');
  });
  it('an open conference gives its titles, and only those that are live', async () => {
    const { status, text } = await page(`/c/${HARBOUR}`);
    expect(status).toBe(200);
    expect(text).toMatch(/href="\/c\/c-harbour\/7">[^]*href="\/c\/c-harbour\/4">[^]*href="\/c\/c-harbour\/3">/);
    expect(text).not.toMatch(/Waits for a yes|Taken away/);
    expect(text).toContain('<span>The Board Itself</span>');
    expect(text).toContain('Former member');
    expect(text).toContain(`<a href="/c/${HARBOUR}?before=3" rel="next">`);
    expect(text).toContain('2026-12-20T15:04:00.003Z');
  });
  it('its earlier messages have their own address, and a number that means nothing gives the first page', async () => {
    const early = await page(`/c/${HARBOUR}?before=4`);
    expect(early.text).toContain(`<link rel="canonical" href="${HOST}/c/${HARBOUR}?before=4">`);
    expect(early.text).not.toContain('/c/c-harbour/7');
    for (const before of ['0', '-1', '007', '99999', 'x']) expect((await page(`/c/${HARBOUR}?before=${before}`)).text, before).toContain(`<link rel="canonical" href="${HOST}/c/${HARBOUR}">`);
  });
  it('an empty one says so', async () => {
    expect((await page('/c/c-empty')).text).toContain('There is no message to read on this page.');
  });
  it('a message reads whole: its author, its quote, its link, and the way back', async () => {
    const { status, text } = await page(`/c/${HARBOUR}/4`);
    expect(status).toBe(200);
    expect(text).toContain('Ada Lark · <time');
    expect(text).toContain('<blockquote class="quote"><p dir="auto">an older line</p></blockquote>');
    expect(text).toContain('<a href="https://example.com/a" rel="noopener noreferrer nofollow ugc">https://example.com/a</a>.');
    expect(text).toContain('2 files come with this message. Files are for members.');
    expect(text).toContain(`<a href="/c/${HARBOUR}/3">In answer to message 3</a>`);
  });
  it('code that a member wrote shows as plain text, in a title, a description and a body', async () => {
    for (const path of ['/conferences', `/c/${HARBOUR}`, `/c/${HARBOUR}/4`]) {
      const { text } = await page(path);
      expect(text, path).toContain('&#60;img src=x onerror=alert(1)&#62;');
      expect(text, path).not.toMatch(/<img|<script>alert/);
    }
  });
  it('shows no email address', async () => {
    const { text } = await page(`/c/${HARBOUR}/4`);
    expect(text).toContain('[email address]');
    expect(text).not.toContain('ada@example.com');
  });
});

describe('what a visitor may not read', () => {
  const NOTHING = [`/c/${CELLAR}`, `/c/${CELLAR}/1`, `/c/${MEMBERS}`, `/c/${MEMBERS}/1`, '/c/c-nobodymadethis', '/c/x', `/c/${HARBOUR}/5`, `/c/${HARBOUR}/6`, `/c/${HARBOUR}/8`, `/c/${HARBOUR}/0`, `/c/${HARBOUR}/04`, `/c/${HARBOUR}/999`];
  it('a closed conference, a message that waits and an address that never existed give the same answer, byte for byte', async () => {
    const [first, ...others] = await Promise.all(NOTHING.map(page)), plain = (h: Headers) => JSON.stringify([...h].filter(([name]) => name !== 'date'));
    expect([first!.status, first!.headers.get('cache-control'), first!.headers.get('x-robots-tag')]).toEqual([404, 'private, no-store, no-transform', 'noindex, nofollow']);
    expect(first!.text).toMatch(/This page does not exist[^]*Cette page n’existe pas/);
    for (const [i, other] of others.entries()) expect([other.status, other.text === first!.text, plain(other.headers)], NOTHING[i + 1]).toEqual([404, true, plain(first!.headers)]);
  });
  it('an address that the tree does not name wakes no conference', async () => {
    await Promise.all([page(`/c/${CELLAR}`), page(`/c/${MEMBERS}`), page('/c/c-nobodymadethis')]);
    expect(views).not.toHaveBeenCalled();
  });
  it('a member gets the same page as a visitor, with nothing of their own', async () => {
    const a = await member('Bea Page');
    for (const path of [`/c/${HARBOUR}`, `/c/${MEMBERS}`, '/conferences']) expect(await (await a.fetch(path)).text(), path).toBe((await page(path)).text);
  });
  it('a conference that closed is gone when the copy ends, even if the tree still names it', async () => {
    expect((await page('/c/c-pier7')).status).toBe(200);
    views.mockImplementation(() => refuse('NOT_FOUND'));
    await vi.waitFor(async () => expect((await page('/c/c-pier7')).status).toBe(404), { timeout: 40_000, interval: 300 });
  });
});

describe('the load', () => {
  it('a reader who comes back with the mark of a page gets no words, and a page that changed comes whole', async () => {
    const path = `/c/${HARBOUR}?before=6`, first = await page(path), mark = first.headers.get('etag')!;
    expect(mark).toMatch(/^"[0-9a-f]{32}"$/);
    for (const had of [mark, `W/${mark}`, `"another", ${mark}`]) {
      const again = await visitor.fetch(path, { headers: { 'if-none-match': had } });
      expect([again.status, await again.text(), again.headers.get('etag'), again.headers.get('cache-control')], had).toEqual([304, '', mark, 'no-cache, no-transform']);
      expect(again.headers.get('content-security-policy'), had).toBe(first.headers.get('content-security-policy'));
    }
    lists.mockImplementation(() => ({ v: 2, last: 9, rows: [row(3, { subject: 'New words' })], more: false }) as Posts);
    await vi.waitFor(async () => {
      const now = await visitor.fetch(path, { headers: { 'if-none-match': mark } });
      expect(now.status).toBe(200);
      expect(await now.text()).toContain('New words');
      expect(now.headers.get('etag')).not.toBe(mark);
    }, { timeout: 40_000, interval: 300 });
  });
  it('a page that is private, or that is not there, has no mark', async () => {
    for (const path of ['/sign-in', '/c/c-nobodymadethis']) expect((await page(path)).headers.get('etag'), path).toBeNull();
  });
  it('fifty readers of one page make one question to the conference', async () => {
    await page('/conferences');
    lists.mockClear();
    // Nobody has read this page before. On a slow computer the fifty may outlive one copy, and a second one is made.
    const all = await Promise.all(Array.from({ length: 50 }, () => page(`/c/${HARBOUR}?before=8`)));
    expect(all.map((one) => one.status)).toEqual(all.map(() => 200));
    expect(lists.mock.calls.length).toBeGreaterThan(0);
    expect(lists.mock.calls.length).toBeLessThan(4);
  });
  it('a board that does not answer gives a page and a number, and nobody keeps it', async () => {
    vi.spyOn(Conference.prototype, 'read').mockImplementation(() => { throw new Error('inside words'); });
    const { status, text, headers } = await page(`/c/${HARBOUR}/2`);
    expect([status, headers.get('retry-after'), headers.get('cache-control')]).toEqual([503, '30', 'private, no-store, no-transform']);
    expect(text).toContain('Load this page again in a minute.');
    expect(text).not.toContain('inside words');
  });
});

describe('the files of the machines', () => {
  it('robots may read everything that is public, and learn where the list is', async () => {
    const { text, headers } = await page('/robots.txt');
    expect(headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(text).toBe(`User-agent: *\nDisallow: /api/\nDisallow: /files/\nDisallow: /sign-in\n\nSitemap: ${HOST}/sitemap.xml\n`);
  });
  it('the sitemap and llms.txt name each open conference, and no other', async () => {
    const map = await page('/sitemap.xml'), llms = await page('/llms.txt');
    expect(map.text).toContain(`<url><loc>${HOST}/c/${HARBOUR}</loc><lastmod>2026-12-20T15:04:00.000Z</lastmod></url>`);
    expect(llms.text).toContain(`- [The Harbour](${HOST}/c/${HARBOUR}): Boats`);
    for (const { text } of [map, llms]) expect(text).not.toMatch(/membersonly|Members Only/);
  });
  it('every address of the sitemap answers', async () => {
    const all = [...(await page('/sitemap.xml')).text.matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map(([, path]) => path!);
    expect(all.length).toBe(15);
    for (const path of all) expect((await page(path)).status, path).toBe(200);
  });
});

describe('the page of the link', () => {
  it('opens for anybody, sets no cookie, spends nothing, and no search engine lists it', async () => {
    const { status, text, headers } = await page('/sign-in');
    expect([status, headers.get('set-cookie'), headers.get('x-robots-tag')]).toEqual([200, null, 'noindex, nofollow']);
    expect(text).toMatch(/<main id="board">[^]*needs JavaScript[^]*a besoin de JavaScript/);
    expect(text).not.toContain('rel="canonical"');
  });
});

describe('the pieces', () => {
  it('an address inside a link takes the link away', () => {
    expect(bodyHtml('https://example.com/?to=ada@example.com')).not.toMatch(/ada@|<a /);
  });
  it('no way of writing an address gets through, and a name with its sign stays', () => {
    for (const one of ['alex.grant@example.test', 'o’brien@example.test', 'full\uFF20example.test', 'mailto:letters@example.test', 'https://example.test/leave?who=coded%40example.test', '"quoted name"@example.test',
      'someone@exämple.test', 'dotless@localhost', 'two@@example.test', '(bracket)@example.test', 'name@[192.0.2.4]', 'ada&#64;example.test', 'x@example.test.'])
      expect(shown(`Hello ${one} and more`), one).toMatch(/^Hello [^@\uFF20]*\[email address\][^@\uFF20]* and more$/);
    for (const one of ['@ada hello', 'at the pier @ 8 pm', 'https://example.com/@ada/film', '100 %']) expect(shown(one)).toBe(one);
  });
  it('a long text with no space is read in a moment', () => {
    const start = performance.now();
    expect(shown('a'.repeat(200_000)).length).toBe(200_000);
    expect(performance.now() - start).toBeLessThan(2000);
  });
  it('the words for a search engine are one line, cut between two words', () => {
    expect(brief('one\n two   three', 9)).toBe('one two…');
  });
});
