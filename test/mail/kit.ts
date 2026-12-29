// follows: proof
// What the tests of the mail share: a draft that leaves by the doors, and conferences that are played, so that each one can say no, or say nothing, when the test wants it.
import { runInDurableObject } from 'cloudflare:test';
import { expect, vi } from 'vitest';
import { refuse, type Refusal } from '#hub-core/door/refusal';
import { directoryAt, personAt } from '../../workers/bbs/src/ask';
import type { NewPost, Posted, Stored } from '../../workers/bbs/src/inside';
import { Conference } from '../../workers/bbs/src/index';
import type { Addressee } from '../../workers/bbs/src/shapes/base';
import type { ConferenceView, Post } from '../../workers/bbs/src/shapes/conf';
import type { Draft, LetterRow, Sent } from '../../workers/bbs/src/shapes/mail';
import { env, ring, type Member } from '../kit';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 }); // on a computer that is busy

export const to = ({ num, name }: Pick<Member, 'num' | 'name'>): Addressee => ({ kind: 'person', id: num, name });
export const people = (...all: readonly Member[]) => all.map((m) => personAt(env, m.num));
/** What is owed leaves, and what it brings leaves too. */
export const settle = (...all: readonly Member[]) => ring(...people(...all));
export const listed = (...all: readonly Member[]) => Promise.all(all.map((m) => directoryAt(env).list('directory', m.num, { name: m.name, location: 'Harbour', chat: true, online: null })));

let count = 0;
export const newId = (): string => `draft-${String(++count).padStart(6, '0')}`;
export const draft = (id: string, more: Partial<Draft> = {}): Draft =>
  ({ id, rev: 0, to: [], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: 'Tides', body: 'High water is at noon.', files: [], parent: null, priority: 'normal', at: 0, ...more });
export const save = (by: Member, one: Draft) => by.ask('PUT /api/drafts/:id', { id: one.id }, one);
export const sendDraft = (by: Member, id: string, rev = 1) => by.ask('POST /api/drafts/:id/send', { id }, { rev });
/** Written and sent, by the doors. Nothing has arrived yet: `settle` brings it. */
export async function write(by: Member, more: Partial<Draft>): Promise<Sent> {
  const id = newId(), saved = await save(by, draft(id, more));
  expect([saved.status, saved.body.error]).toEqual([200, undefined]);
  const sent = await sendDraft(by, id);
  expect([sent.status, sent.body.error, sent.body.why]).toEqual([200, undefined, undefined]);
  return sent.body;
}
export const box = async (m: Member, input: { folder?: string; next?: string; sort?: 'who' | 'size' | 'subject' | 'at';
  down?: boolean } = {}): Promise<readonly LetterRow[]> => (await m.ask('GET /api/mail', {}, input)).body.rows;
export const got = async (m: Member): Promise<readonly LetterRow[]> => (await box(m)).filter((r) => r.way === 'in' && r.id !== 'welcome');
export const drafts = async (m: Member) => (await m.ask('GET /api/drafts')).body.rows;
export const history = async (m: Member, id: string) => (await m.ask('GET /api/mail/:id/history', { id })).body.rows.map((r) => `${r.act} ${r.who.name}${r.note ? ` ${r.note}` : ''}`);
export const inside = <T>(m: Member, work: (object: Record<string, (...given: unknown[]) => unknown>, state: DurableObjectState) => T | Promise<T>): Promise<T> =>
  runInDurableObject(personAt(env, m.num), (object, state) => work(object as never, state)) as Promise<T>;
export const wireOf = (id: string): string => id.replace(/^s-/, 'l-');

// ── The files that are played ──
export const file = (id: string, name = `${id}.txt`): Stored => ({ id, key: `files/${crypto.randomUUID()}`, name, size: 11, type: 'txt', print: 'abc' });
/** The uploads of the played layer of the files. `ready` is what `stored` gives, and `open` is still on its way. */
export const uploads = { ready: new Map<string, Stored>(), open: new Set<string>() };
export async function playFiles(...members: readonly Member[]): Promise<void> {
  for (const m of members) await inside(m, (object) => {
    object.stored = (ids: unknown) => ({ files: (ids as string[]).flatMap((id) => uploads.ready.get(id) ?? []), waiting: (ids as string[]).filter((id) => uploads.open.has(id)) });
    object.upload = (_num: unknown, id: unknown) => ({ id, name: `${String(id)}.mp4`, size: 99, part: 1, have: [], state: 'open' });
  });
}
export async function ready(m: Member, one: Stored): Promise<void> {
  uploads.ready.set(one.id, one);
  uploads.open.delete(one.id);
  await env.FILES.put(one.key, 'hello world');
  await env.FILES.put(`holds/${one.key}/${m.num}.uploads`, '');
}
export const marks = async (one: Stored): Promise<string[]> => (await env.FILES.list({ prefix: `holds/${one.key}/` })).objects.map((o) => o.key.split('/').at(-1)!);

// ── The conferences that are played ──
export interface Room { name: string; post: boolean; hears: 'yes' | 'silent' | Refusal; posts: NewPost[]; read: Map<number, Post>; back: string[] }
export const rooms = new Map<string, Room>();
export function room(id: string, name: string, more: Partial<Room> = {}): Room {
  const one: Room = { name, post: true, hears: 'yes', posts: [], read: new Map(), back: [], ...more };
  rooms.set(id, one);
  return one;
}
export const place = (id: string): Addressee => ({ kind: 'conference', id, name: rooms.get(id)?.name ?? '' });
const spied = Conference.prototype as unknown as Record<string, (...given: never[]) => unknown>;
export function playRooms(): void {
  rooms.clear();
  uploads.ready.clear();
  uploads.open.clear();
  const play = (name: string, act: (one: Room, ...given: never[]) => unknown): void => {
    vi.spyOn(spied, name).mockImplementation(((id: string, ...given: never[]) => { const one = rooms.get(id); return one ? act(one, ...given) : refuse('NOT_FOUND'); }) as never);
  };
  play('view', (one) => ({ name: one.name, can: { list: true, read: true, download: true, post: one.post, approve: false, remove: false, rights: false } }) as unknown as ConferenceView);
  play('may', (one) => (one.post ? 'contributor' : refuse('CLOSED', 'reader')));
  play('post', (one, what: NewPost): Posted | Refusal => {
    if (one.hears === 'silent') throw new Error('nobody answers');
    if (one.hears !== 'yes') return one.hears;
    const had = one.posts.findIndex((p) => p.id === what.id);
    if (had < 0) one.posts.push(what);
    return { n: had < 0 ? one.posts.length : had + 1, state: 'live' };
  });
  play('read', (one, _who: string, n: number) => one.read.get(n) ?? refuse('NOT_FOUND'));
  play('headsOf', (one, _who: string, n: number) => (one.read.has(n) ? [] : refuse('NOT_FOUND')));
  play('fileOf', (one, _who: string, n: number, id: string) => (one.read.get(n)?.attached.some((f) => f.id === id) ? uploads.ready.get(id) ?? file(id) : refuse('NOT_FOUND')));
  play('takeBack', (one, _who: string, post: string) => { one.back.push(post); return 'gone'; });
}
