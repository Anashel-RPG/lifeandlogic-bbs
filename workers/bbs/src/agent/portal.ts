// follows: binding, edge, quiet
// The portal that this board may read and vote in, by a private binding to its Worker. It never learns who asks: a sealed key of its own says which agent.
import { ask } from '#hub-core/door/private';
import { Refused, type Word } from '#hub-core/door/refusal';
import { failed } from '#hub-core/log';
import { patient } from '../ask';
import type { Marked, MarkDone, MarkFile, Place, PortalFile, Shelf, Shot } from '../shapes/agent';

type Env = Cloudflare.Env;
type Said<T> = Promise<({ readonly ok: true } & T) | { readonly ok: false; readonly error: string }>;
interface Img { readonly src: string; readonly title: string; readonly credit?: string; readonly licence?: string; readonly page: string }
export interface Story {
  readonly id: string; readonly title: string; readonly where: string; readonly at?: Place; readonly cover?: string;
  readonly intro?: { readonly text?: string; readonly dur?: number; readonly audio?: string };
  readonly parts?: readonly { readonly label: string; readonly text: string; readonly dur?: number; readonly marks?: readonly number[]; readonly audio?: string; readonly imgs?: readonly Img[] }[];
  readonly cites?: readonly { readonly part: number; readonly at: number; readonly kind?: string; readonly paper?: string; readonly title?: string; readonly lang?: string; readonly date?: string;
    readonly url?: string; readonly note?: string }[];
}
export interface Idea {
  readonly id: string; readonly by: string; readonly ups: number; readonly title: string; readonly place: string; readonly year: string; readonly words: string;
  readonly sources: readonly { readonly label: string; readonly url: string }[]; readonly pin: Place | null; readonly pictures: readonly string[];
}
/** A reward has a picture and a description, and no name. */
export type Reward = Pick<Idea, 'id' | 'by' | 'ups' | 'words' | 'pictures'>;
type YesNo = Readonly<Record<string, { readonly yes: number; readonly no: number }>>;
export interface Media { readonly body: ReadableStream; readonly type: string; readonly size?: number; readonly part?: readonly [number, number] | null }
/** What the Worker of the portal lets this board ask. The practice place has one that plays it. */
export interface Portal {
  finish(code: string, proof: string): Said<{ readonly handle: string }>;
  mine(handle: string): Said<{ readonly stories: Readonly<Record<string, 'yes' | 'no'>>; readonly ideas: readonly string[]; readonly terms: boolean }>;
  vote(handle: string, story: string, answer: 'yes' | 'no', nonce: string): Said<{ readonly story: { readonly yes: number; readonly no: number }; readonly mine: 'yes' | 'no' }>;
  upvote(handle: string, idea: string, on: boolean): Said<{ readonly ups: number; readonly up: boolean }>;
  unlink(handle: string): Said<object>;
  stories(): Said<{ readonly stories: readonly Story[]; readonly room: string }>;
  counts(): Said<{ readonly stories: YesNo; readonly ideas: Readonly<Record<string, number>> }>;
  ideas(kind: 'story' | 'reward', after: string): Said<{ readonly items: readonly (Idea | Reward)[]; readonly next: string | null }>;
  media(name: string, how: { readonly range?: string; readonly w?: number }): Said<Media>;
}

/** Only « gone » means the agent connection has ended. The board maps it to « agent » and treats unknown replies as « CLOSED ». */
const WORDS: Readonly<Record<string, readonly [Word, string]>> = { gone: ['CLOSED', 'agent'], terms: ['CLOSED', 'terms'], refused: ['CLOSED', 'refused'], limit: ['WAIT', 'limit'],
  idea: ['NOT_FOUND', 'file'], none: ['NOT_FOUND', 'file'], bad: ['BAD_REQUEST', 'portal'] };
/** Portal calls default to five seconds before PATIENCE applies. A timeout means « try again » even if the portal completes the work. */
export async function portal<T extends object>(env: Env, call: (at: Portal) => Said<T>, seconds = 5): Promise<{ readonly ok: true } & T> {
  const at = env.PORTAL;
  if (!at) throw new Refused('CLOSED', 'portal');
  const said = await ask(async () => await call(at), patient(seconds), 'portal') as Awaited<Said<T>>;
  if (said.ok) return said;
  const [word, why] = (Object.hasOwn(WORDS, said.error) && WORDS[said.error]) || ['CLOSED', 'portal'] as const;
  throw new Refused(word, why);
}
export const isWhy = (e: unknown, why: string): boolean => e instanceof Refused && e.why === why;
export const isSilent = (e: unknown): boolean => e instanceof Refused && e.word === 'TRY_AGAIN';

const shotOf = ({ src, title, credit, licence, page }: Img): Shot => ({ src, title, by: [credit, licence].filter(Boolean).join(', '), page });
function storyFile(s: Story, counts: YesNo): PortalFile {
  const where = s.where.split('·').map((one) => one.trim()), parts = (s.parts ?? []).map((p) => ({ label: p.label, text: p.text, dur: p.dur ?? 0, marks: p.marks ?? [],
    audio: p.audio ?? '', imgs: (p.imgs ?? []).map(shotOf) }));
  const pictures = [...new Map(parts.flatMap((p) => p.imgs).map((shot) => [shot.src, shot])).values()],
    cover = pictures.find((shot) => shot.src === s.cover) ?? (s.cover ? { src: s.cover, title: '', by: '', page: '' } : undefined);
  return {
    id: s.id, name: s.title, by: '', place: where.slice(0, -1).join(', '), year: where.at(-1) ?? '', text: '',
      sources: (s.cites ?? []).filter((c) => c.url).map((c) => ({ label: c.paper ?? c.title ?? '', url: c.url! })),
    pictures: cover ? [cover, ...pictures.filter((shot) => shot !== cover)] : pictures, at: s.at ?? null, votes: Object.hasOwn(counts, s.id) ? counts[s.id]! : { yes: 0, no: 0 },
    film: parts.length ? { intro: { text: s.intro?.text ?? '', dur: s.intro?.dur ?? 0, audio: s.intro?.audio ?? '' }, parts,
      cites: (s.cites ?? []).map(({ part, at, kind = '', paper = '', title = '', lang = '', date = '', url = '', note = '' }) => ({ part, at, kind, paper, title, lang, date, url, note })) } : null,
  };
}
/** The thing that a description begins with: « A white enamel cup stands on a table. » gives « White enamel cup ». */
const AFTER = /,?\s(?:lies?|stands?|sits?|rests?|hangs?|is|are|shows?|writes?|has|have|with|in|on|about)\b|(?<=.{16}),\s|[.;:](?:\s|$)/, LONG = 70;
export function nameFrom(words: string): string {
  const said = words.trim().replace(/^(?:an?|the|one)\s+/i, ''), end = said.search(AFTER), thing = end > 0 ? said.slice(0, end) : said;
  const name = thing.length > LONG ? `${thing.slice(0, LONG).replace(/\s+\S*$/, '')}…` : thing;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
/** The portal writes « An agent » for one who has no name yet: nothing stands there on the board. */
function ideaFile(i: Idea | Reward): PortalFile {
  const { title = '', place = '', year = '', sources = [], pin = null }: Partial<Idea> = i;
  return { id: i.id, name: title || nameFrom(i.words), by: i.by === 'An agent' ? '' : i.by, place, year: year === 'Unknown' ? '' : year, text: i.words,
    pictures: i.pictures.map((name) => ({ src: `idea/${name}`, title: '', by: '', page: '' })), sources, at: pin && { lat: pin.lat, lon: pin.lon }, votes: { ups: i.ups }, film: null };
}

interface Shown { readonly room: string; readonly files: readonly PortalFile[] }
/** A page of the portal holds 48 ideas. Two thousand of them is past what one person approves by hand, and the log says it. */
const PAGES = 42;
async function read(env: Env, shelf: Shelf): Promise<Shown> {
  if (shelf === 'stories') {
    const [{ stories, room }, counts] = await Promise.all([portal(env, (p) => p.stories()), portal(env, (p) => p.counts())]);
    return { room, files: stories.map((one) => storyFile(one, counts.stories)) };
  }
  const files: PortalFile[] = [];
  for (let after = '', page = 1; ; page++) {
    const { items, next } = await portal(env, (p) => p.ideas(shelf === 'ideas' ? 'story' : 'reward', after));
    files.push(...items.map(ideaFile));
    if (!next) break;
    if (page === PAGES) { failed('COUNT_REACHED', new RangeError('the portal has more ideas than the board reads'), { kind: shelf, count: files.length }); break; }
    after = next;
  }
  return { room: '', files };
}
/** What everybody reads, in the memory of this copy of the Worker and nowhere else: what was taken back over there leaves here within a minute. */
const FRESH = 60_000;
export const held = new Map<Shelf, { readonly at: number; readonly shown: Shown }>();
export async function shownIn(env: Env, shelf: Shelf): Promise<Shown> {
  const had = held.get(shelf);
  if (had && Math.abs(Date.now() - had.at) < FRESH) return had.shown;
  const at = Date.now(), shown = await read(env, shelf);
  held.set(shelf, { at, shown });
  return shown;
}

/** One vote of one agent, on what this folder shows. */
export async function mark(env: Env, handle: string, shelf: Shelf, { file, mark: said, nonce }: MarkFile): Promise<MarkDone> {
  if ((said === 'yes' || said === 'no') !== (shelf === 'stories')) throw new Refused('BAD_REQUEST', 'mark');
  try {
    if (said === 'yes' || said === 'no') {
      const { story: { yes, no }, mine } = await portal(env, (p) => p.vote(handle, file, said, nonce));
      return { votes: { yes, no }, mine };
    }
    const { ups, up } = await portal(env, (p) => p.upvote(handle, file, said === 'up'));
    return { votes: { ups }, mine: up ? 'up' : null };
  } finally { held.delete(shelf); } // whoever votes sees their own vote in the count, a silence included
}
export async function mineOf(env: Env, handle: string): Promise<{ readonly mine: Readonly<Record<string, Marked>>; readonly terms: boolean }> {
  const { stories, ideas, terms } = await portal(env, (p) => p.mine(handle));
  return { mine: { ...stories, ...Object.fromEntries(ideas.map((id) => [id, 'up' as const])) }, terms };
}
