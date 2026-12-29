// follows: door, view, quiet
// A search in what this person may open now. The Index gives numbers, and each conference gives its own post, or refuses.
import type { Line } from '#hub-core/door/list';
import { queryOf } from '#hub-core/door/input';
import { Refused, type Refusal } from '#hub-core/door/refusal';
import { conferenceAt, CONFERENCE, from, personAt, wordsAt } from '../ask';
import { treeNow } from '../board/copies';
import { reader } from '../gates';
import { json } from '../json';
import { FORMER, type Num } from '../shapes/base';
import type { Post } from '../shapes/conf';
import type { Ask, Found, Hit } from '../shapes/search';
import { veil, veiled } from '../veil';
import { holds, pieceOf, wordsOf, type Phrase } from './fold';
import { inside, MOST, placeOf, reachOf, type Reach } from './reach';
import type { Look } from './words';

type Env = Cloudflare.Env;
const WHERE: readonly Ask['where'][] = ['all', 'mail', 'conferences', 'files', 'here'], PAGE = 20, ROUNDS = 10;
/** With « files », the attachments alone. */
interface Letters { search(num: Num, q: string, most: number, only?: 'files'): Promise<readonly Hit[] | Refusal> }
interface Got { readonly hits: readonly Hit[]; readonly late: boolean }

/** What one post gives: itself when its title or its text holds the words, and each of its files that does. */
function hitsOf(post: Post, conference: string, place: string, words: readonly Phrase[], look: Look): readonly Hit[] {
  const base = { who: post.from.name || FORMER, from: post.from.id, place, at: post.at }, self = { kind: 'post', conference, n: post.n } as const;
  const files = look === 'posts' ? [] : post.attached.filter((f) => holds(`${f.name} ${f.about ?? ''}`,
    words)).map((f): Hit => ({ ...base, target: { kind: 'file', file: f.id, in: { conference, n: post.n } }, subject: f.name, piece: f.about ?? '' }));
  if (look === 'files') return files;
  const text = `${post.subject}\n${post.body}`, mixed = !files.length && look === 'both' && holds(`${text}\n${post.attached.map((f) => `${f.name} ${f.about ?? ''}`).join('\n')}`, words);
  return holds(text, words) || mixed ? [{ ...base, target: self, subject: post.subject, piece: pieceOf(post.body, words) }, ...files] : files;
}

/** The post as this person may read it now, null when they may not, and « late » when its conference is silent. An address that a visitor does not see is not searched for them either. */
async function readNow(env: Env, conference: string, who: Num | null, n: number): Promise<Post | null | 'late'> {
  try {
    const post = await from(() => conferenceAt(env, conference).read(conference, who, n)) as Post;
    return post.state === 'live' ? veiled(who, post) : null;
  } catch (e) {
    if (e instanceof Refused && e.word !== 'TRY_AGAIN') return null;
    return 'late';
  }
}

async function posts(env: Env, who: Num | null, q: string, reach: Reach, conferences: readonly string[], look: Look): Promise<Got> {
  const words = wordsOf(q), hits: Hit[] = [];
  let late = false, before: number | null = null;
  for (let round = 0; round < ROUNDS && conferences.length && hits.length <= MOST; round++) {
    const spots = await from(() => wordsAt(env).find('words-1', q, conferences, PAGE, look, before));
    const read = await Promise.all(spots.map(({ conference, n }) => readNow(env, conference, who, n)));
    for (const [i, post] of read.entries()) if (post === 'late') late = true; else if (post) hits.push(...hitsOf(post, spots[i]!.conference, placeOf(reach, spots[i]!.conference), words, look));
    if (spots.length < PAGE) break;
    before = spots.at(-1)!.id;
  }
  return { hits, late };
}

async function letters(env: Env, who: Num, q: string, files: boolean): Promise<Got> {
  try {
    const hits = await from(() => (personAt(env, who) as unknown as Letters).search(who, q, MOST + 1, ...(files ? ['files' as const] : [])));
    return { hits: files ? hits.filter((h) => h.target.kind === 'file') : hits, late: false };
  } catch { return { hits: [], late: true }; }
}

export const lines: readonly Line<Env>[] = [
  json('GET /api/search', { class: 'open', count: 'search' }, async ({ request, env, ctx, url }): Promise<Found> => {
    const f = queryOf(url), q = f.text('q', 200), where = f.oneOf('where', WHERE);
    if (!wordsOf(q).length) throw new Refused('BAD_REQUEST', 'empty');
    const here = where === 'here' ? f.match('conference', CONFERENCE) : null, who = await reader(request, env);
    // A visitor who asks for an address does not learn where it stands.
    if (who === null && veil(q) !== q) return { q, hits: [], more: false };
    const [tree, places] = await Promise.all([treeNow(ctx, env), who ? from(() => personAt(env, who).places(who)) : null]);
    const reach = reachOf(tree, places), look: Look = where === 'files' ? 'files' : who ? 'both' : 'posts', none: Got = { hits: [], late: false };
    const inPosts = where !== 'mail' && (who !== null || look !== 'files'), inMail = who !== null && where !== 'conferences' && where !== 'here';
    const got = await Promise.all([
      inPosts ? posts(env, who, q, reach, here ? inside(reach, here) : [...reach.open], look) : none,
      inMail ? letters(env, who, q, where === 'files') : none,
    ]);
    // `more` counts what this person may open, and never what was put aside.
    const hits = got.flatMap((g) => g.hits).sort((a, b) => b.at - a.at);
    return { q, hits: veiled(who, hits.slice(0, MOST)), more: hits.length > MOST, ...(got.some((g) => g.late) ? { late: true } : {}) };
  }),
];
