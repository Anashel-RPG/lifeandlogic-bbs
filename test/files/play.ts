// follows: proof
// Files made on the spot, the way of a page through the doors, and the neighbours of this area played from lists of the test.
import { runInDurableObject } from 'cloudflare:test';
import { refuse } from '#hub-core/door/refusal';
import { personAt } from '../../workers/bbs/src/ask';
import type { Stored } from '../../workers/bbs/src/inside';
import { Conference } from '../../workers/bbs/src/leave/conference';
import { Person } from '../../workers/bbs/src/leave/person';
import type { FileRef, PersonRef } from '../../workers/bbs/src/shapes/base';
import type { PostState } from '../../workers/bbs/src/shapes/conf';
import type { Upload } from '../../workers/bbs/src/shapes/files';
import { env, type Member } from '../kit';

export const MIB = 1024 * 1024, newId = (): string => crypto.randomUUID();
const ascii = (text: string): Uint8Array => Uint8Array.from(text, (c) => c.charCodeAt(0));
export const bytes = (...parts: (string | number[])[]): Uint8Array<ArrayBuffer> => new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...ascii(p)] : p)));
export const png = (more = 'the rest of a picture'): Uint8Array<ArrayBuffer> => bytes('\x89PNG\r\n\x1a\n', [0, 0, 0, 13], 'IHDR', [0, 0, 0, 1], more);
/** A packed file of any size. No two parts of it are alike. */
export function zip(size: number): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(size).map((_, i) => (i * 31 + (i >> 9)) % 251);
  all.set(ascii('PK\x03\x04'));
  return all;
}
export const print = async (all: BufferSource): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map((b) => b.toString(16).padStart(2, '0')).join('');

export const start = (who: Member, id: string, name: string, size: number) => who.ask('POST /api/files', {}, { id, name, size });
export const finish = (who: Member, id: string) => who.ask('POST /api/files/:id/finish', { id });
export const look = (who: Member, id: string) => who.ask('GET /api/files/:id', { id });
export async function put(who: Member, id: string, n: number, body: BodyInit): Promise<{ status: number; body: Upload & { error?: string; why?: string } }> {
  const answer = await who.fetch(`/api/files/${id}/parts/${n}`, { method: 'PUT', body });
  return { status: answer.status, body: await answer.json() };
}
/** What the page does: the parts that are not there yet, then the end. */
export async function send(who: Member, name: string, all: Uint8Array<ArrayBuffer>, id = newId()): Promise<Upload & { error?: string; why?: string }> {
  const { body: up } = await start(who, id, name, all.length);
  if (up.state !== 'open') return up;
  for (let n = 1; (n - 1) * up.part < all.length; n++) if (!up.have.includes(n)) await put(who, id, n, all.slice((n - 1) * up.part, n * up.part));
  return (await finish(who, id)).body as Upload;
}
export async function fileOf(who: Member, name: string, all: Uint8Array<ArrayBuffer>): Promise<FileRef> {
  const { file } = await send(who, name, all);
  if (!file) throw new Error(`${name} did not arrive`);
  return file;
}
/** The files as the member's object gives them to the other layers. */
export const storedOf = (who: Member, ...ids: string[]) =>
  runInDurableObject(personAt(env, who.num), (object) => (object as unknown as { stored(ids: string[]): { files: Stored[]; waiting: string[] } }).stored(ids));
export const keys = async (prefix: string): Promise<string[]> => (await env.FILES.list({ prefix })).objects.map((o) => o.key);
export const rowsOf = (who: Member) => runInDurableObject(personAt(env, who.num), (_, state) => state.storage.sql.exec('SELECT id, state FROM uploads ORDER BY id').toArray());

// ── The neighbours: the mail and the conferences are other areas, and have their own tests ──

export interface APost { readonly from: PersonRef; readonly at: number; readonly subject: string; readonly body: string; readonly files: readonly Stored[]; state: PostState }
export const world = {
  /** By member and letter. */
  letters: new Map<string, { from: PersonRef | null; files: readonly Stored[] }>(),
  /** The uploads that a draft names. */
  drafts: new Set<string>(),
  ready: [] as string[], downloaded: [] as string[],
  /** What each person may do, by conference. Nobody: a visitor. */
  rights: new Map<string, readonly string[]>(),
  posts: new Map<number, APost>(),
};
type Any = Record<string, unknown>;
const on = (cls: { prototype: object }, methods: Any): void => {
  for (const [name, value] of Object.entries(methods)) Object.defineProperty(cls.prototype, name, { value, configurable: true, writable: true });
};
export function play(): void {
  world.letters.clear(); world.drafts.clear(); world.rights.clear(); world.posts.clear();
  for (const list of [world.ready, world.downloaded]) list.length = 0;
  type P = { num: string };
  on(Person, {
    filesOf(this: P, of: { letter?: string }) { return world.letters.get(`${this.num} ${of.letter}`) ?? null; },
    usesFile: (id: string) => world.drafts.has(id),
    fileReady: (id: string) => void world.ready.push(id),
    downloaded(this: P, letter: string, file: string) { world.downloaded.push(`${this.num} ${letter} ${file}`); },
  });
  on(Conference, {
    may: (_id: string, who: string | null, act: string) => { const can = world.rights.get(who ?? 'visitor'); return !can ? refuse('NOT_FOUND') : can.includes(act) ? 'reader' : refuse('CLOSED'); },
    // Who reads a post whole is the subject of test/conf. Here a live one opens for everybody, and one that waits for its author and for who approves.
    postFiles: (n: number, who: string | null) => {
      const post = world.posts.get(n), mine = post?.state === 'pending' && (who === post.from.id || world.rights.get(who ?? 'visitor')?.includes('approve'));
      return post && (post.state === 'live' || mine) ? post.files : [];
    },
    withFiles: (before: number | null, most: number) => [...world.posts].filter(([n]) => before === null || n < before).sort(([a], [b]) => b - a).slice(0, most).map(([n, post]) => ({ n, ...post })),
  });
}
