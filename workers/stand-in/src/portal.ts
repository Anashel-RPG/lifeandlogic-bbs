// follows: binding, owner, place
// Plays the portal for the practice place and for the tests: the same questions and the same words as the real one, with votes that count nowhere.
import { WorkerEntrypoint } from 'cloudflare:workers';
import { isRefusal, type Refusal } from '#hub-core/door/refusal';
import { BaseObject } from '#hub-core/object/base';
import { sha256 } from '#hub-core/vault/ring';
import type { Idea, Media, Portal, Reward, Story } from '../../bbs/src/agent/portal';
import type { Env } from './office';
import { sampleOf } from './sample';

/** In gone mode the portal treats connections as ended. Silent waits 60 seconds before the work. Broken fails immediately. Late fails after the work. */
export const WAYS = ['usual', 'closed', 'silent', 'broken', 'late', 'gone', 'terms'] as const;
export type Way = (typeof WAYS)[number];
/** The name of the object that holds the invented votes. */
export const BALLOT = 'portal';
/** What the practice place may show in the place of the invented stories. `files`: where each picture and each sound is, by its name in the portal. */
export interface Samples { readonly room: string; readonly stories: readonly Story[]; readonly ideas: readonly Idea[]; readonly rewards: readonly Reward[]; readonly files: Readonly<Record<string,
  string>> }
interface Ballot { readonly stories: Readonly<Record<string, 'yes' | 'no'>>; readonly ideas: readonly string[] }
type No = { readonly ok: false; readonly error: string };

const img = (n: number) => ({ src: `i/${String(n).padStart(16, '0')}.jpg`, title: `Picture ${n}`, credit: 'Nobody', licence: 'Invented', page: 'https://pictures.example.com/' });
const story = (id: string, title: string, where: string, lat: number, n: number): Story => ({ id, title, where, at: { lat, lon: 25 }, cover: img(n).src, intro: {
  text: `Our story starts in ${where.split(' ')[0]}.`, dur: 4, audio: '' },
  parts: ['The place', 'The incident', 'The rumour'].map((label, i) => ({ label, text: `This is an invented text. It is part ${i + 1} of the story.`, dur: 6, marks: [0.5, 3],
    audio: `a/${String(n + i).padStart(16, '0')}.mp3`, imgs: [img(n), img(n + i + 1)] })),
  cites: [{ part: 1, at: 1, kind: 'Newspaper', paper: 'The Invented Gazette', title: 'Nothing happened here.', lang: 'In English', date: '1 January 1900', url: 'https://paper.example.com/',
    note: 'Invented.' }] });
const idea = (id: string, title: string, ups: number, place = ''): Idea => ({ id, by: 'An agent', ups, title, place, year: place ? '1900' : '', words: `${title} is invented.`, sources: [],
  pin: place ? { lat: 45, lon: -73 } : null, pictures: [] });
const reward = (id: string, words: string, ups: number): Reward => ({ id, by: 'An agent', ups, words, pictures: [] });
const INVENTED: Samples = { room: 'rp-0000000000/', files: {},
  stories: [story('lamp', 'The Lamp of the Harbour', 'Harbour · Nowhere · 1900', 60, 10), story('bells', 'The Silent Bells', 'Hill · Nowhere · 1857', 46, 20), story('pond', 'The Pond',
    'Marsh · Nowhere · 1930', 38, 30)],
  ideas: Array.from({ length: 50 }, (_, i) => idea(`idea-${String(i + 1).padStart(2, '0')}`, `Invented Idea ${i + 1}`, 50 - i, 'Montréal, Canada')), rewards: [
    reward('reward-cup', 'A white enamel cup stands on a table. Nobody made it.', 3), reward('reward-coat', 'A yellow rain coat, about one metre long, hangs on a hook.', 1)] };
const PAGE = 48;

/** Who is connected, and what each one said. The one class of the stand-in holds it, in an object of its own. */
export abstract class Ballots extends BaseObject<Env> {
  /** `fresh`: every connection and every vote of the practice leaves. */
  set(name: string, way: Way, samples: string, fresh: boolean): Way | Refusal {
    const no = this.bindTo(name); if (no) return no;
    if (fresh) for (const [key] of this.ctx.storage.kv.list({ prefix: 'link:' })) this.ctx.storage.kv.delete(key);
    this.ctx.storage.kv.put('way', way);
    if (samples) this.ctx.storage.kv.put('samples', JSON.parse(samples) as Samples);
    return way;
  }
  at(name: string): { readonly way: Way; readonly shows: Samples } | Refusal {
    return this.bindTo(name) ?? { way: this.ctx.storage.kv.get<Way>('way') ?? 'usual', shows: this.ctx.storage.kv.get<Samples>('samples') ?? INVENTED };
  }
  link(name: string, handle: string, on: boolean): boolean | Refusal {
    const no = this.bindTo(name); if (no) return no;
    const had = this.#ballot(handle);
    if (on) { if (!had) this.ctx.storage.kv.put(`link:${handle}`, { stories: {}, ideas: [] } satisfies Ballot); } else this.ctx.storage.kv.delete(`link:${handle}`);
    return had !== null;
  }
  #ballot(handle: string): Ballot | null { return this.ctx.storage.kv.get<Ballot>(`link:${handle}`) ?? null; }
  ballot(name: string, handle: string): Ballot | null | Refusal { return this.bindTo(name) ?? this.#ballot(handle); }
  cast(name: string, handle: string, file: string, said: 'yes' | 'no' | 'up' | 'down'): { readonly yes: number; readonly no: number; readonly ups: number } | null | Refusal {
    const no = this.bindTo(name); if (no) return no;
    const had = this.#ballot(handle); if (!had) return null;
    const now: Ballot = said === 'yes' || said === 'no' ? { ...had, stories: { ...had.stories, [file]: said } }
      : { ...had, ideas: said === 'up' ? [...new Set([...had.ideas, file])] : had.ideas.filter((one) => one !== file) };
    this.ctx.storage.kv.put(`link:${handle}`, now);
    return this.#counts(file);
  }
  #counts(file: string): { readonly yes: number; readonly no: number; readonly ups: number } {
    const all = [...this.ctx.storage.kv.list<Ballot>({ prefix: 'link:' })].map(([, one]) => one), of = (said: string) => all.filter((one) => one.stories[file] === said).length;
    return { yes: of('yes'), no: of('no'), ups: all.filter((one) => one.ideas.includes(file)).length };
  }
  counts(name: string, files: readonly string[]): Readonly<Record<string, { readonly yes: number; readonly no: number; readonly ups: number }>> | Refusal {
    return this.bindTo(name) ?? Object.fromEntries(files.map((file) => [file, this.#counts(file)]));
  }
}

const PIXEL = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
/** Only the practice board and the tests bind it. */
export class BoardLink extends WorkerEntrypoint<Env> implements Portal {
  get #ballots() { return this.env.POST_OFFICE.getByName(BALLOT); }
  async #as<T>(work: (shows: Samples, way: Way) => Promise<T | No>, always = false): Promise<T | No> {
    const at = await this.#ballots.at(BALLOT);
    if (isRefusal(at) || (at.way === 'closed' && !always)) return { ok: false, error: 'closed' };
    if (at.way === 'silent') await scheduler.wait(60_000);
    if (at.way === 'broken') throw new Error('the portal is broken');
    const said = await work(at.shows, at.way);
    if (at.way === 'late') throw new Error('the answer is lost');
    return said;
  }
  async finish(code: string, proof: string) {
    return this.#as(async () => {
      if (!code.startsWith('practice-') || !/^[\w-]{43}$/.test(proof)) return { ok: false as const, error: 'refused' };
      const handle = `practice.${(await sha256(`${code} ${proof}`)).slice(0, 32)}`;
      await this.#ballots.link(BALLOT, handle, true);
      return { ok: true as const, handle };
    });
  }
  async unlink(handle: string) { return this.#as(async () => { await this.#ballots.link(BALLOT, handle, false); return { ok: true as const }; }, true); }
  async mine(handle: string) {
    return this.#as(async (_, way) => {
      const had = way === 'gone' ? null : await this.#ballots.ballot(BALLOT, handle);
      return !had || isRefusal(had) ? { ok: false as const, error: 'gone' } : { ok: true as const, stories: had.stories, ideas: had.ideas, terms: way !== 'terms' };
    });
  }
  async vote(handle: string, file: string, answer: 'yes' | 'no', _nonce: string) {
    return this.#as(async (shows, way) => {
      const had = shows.stories.find((one) => one.id === file), said = way === 'gone' ? null : had && way !== 'terms' ? await this.#ballots.cast(BALLOT, handle, file, answer) : undefined;
      if (said === undefined) return { ok: false as const, error: way === 'terms' ? 'terms' : 'bad' };
      return !said || isRefusal(said) ? { ok: false as const, error: 'gone' } : { ok: true as const, story: { yes: said.yes, no: said.no }, mine: answer };
    });
  }
  async upvote(handle: string, file: string, on: boolean) {
    return this.#as(async (shows, way) => {
      const had = [...shows.ideas, ...shows.rewards].find((one) => one.id === file), said = way === 'gone' ? null : had && way !== 'terms' ? await this.#ballots.cast(BALLOT, handle, file, on
        ? 'up' : 'down') : undefined;
      if (said === undefined) return { ok: false as const, error: way === 'terms' ? 'terms' : 'idea' };
      return !said || isRefusal(said) ? { ok: false as const, error: 'gone' } : { ok: true as const, ups: had!.ups + said.ups, up: on };
    });
  }
  async stories() { return this.#as(async ({ stories, room }) => ({ ok: true as const, stories, room })); }
  async counts() {
    return this.#as(async ({ stories }) => {
      const all = await this.#ballots.counts(BALLOT, stories.map((one) => one.id));
      return isRefusal(all) ? { ok: false as const, error: 'closed' } : { ok: true as const, stories: Object.fromEntries(Object.entries(all).map(([id, { yes, no }]) => [id, { yes, no }])),
        ideas: {} };
    });
  }
  async ideas(kind: 'story' | 'reward', after: string) {
    return this.#as(async (shows) => {
      const all = kind === 'story' ? shows.ideas : shows.rewards, from = after ? all.findIndex((one) => one.id === after) + 1 : 0, items = all.slice(from, from + PAGE),
        said = await this.#ballots.counts(BALLOT, items.map((one) => one.id));
      if (isRefusal(said)) return { ok: false as const, error: 'closed' };
      // As the real one: a reward leaves with these five fields and no other, whatever the samples hold.
      const sent = (one: Idea | Reward): Idea | Reward => (kind === 'story' ? one : { id: one.id, by: one.by, ups: one.ups, words: one.words, pictures: one.pictures });
      return { ok: true as const, items: items.map((one) => ({ ...sent(one), ups: one.ups + (said[one.id]?.ups ?? 0) })), next: from + PAGE < all.length ? items.at(-1)!.id : null };
    });
  }
  async media(name: string, { range = '' }: { range?: string; w?: number }): Promise<({ ok: true } & Media) | No> {
    return this.#as<{ ok: true } & Media>(async ({ files }) => {
      const at = Object.hasOwn(files, name) ? files[name] : undefined;
      if (!at) return Object.keys(files).length ? { ok: false, error: 'none' } : { ok: true, body: new Blob([PIXEL]).stream() as ReadableStream, type: 'image/png', size: PIXEL.length, part: null };
      const got = await sampleOf(at, range);
      return got ? { ok: true, ...got } : { ok: false, error: 'none' };
    });
  }
}
