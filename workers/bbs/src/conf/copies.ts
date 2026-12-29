// follows: edge, view, door
// What thousands read in an open conference: one question a second to it from each machine, and one for each page and each version.
// A closed one, and whoever sees a conference in their own way, always asks the conference itself.
import { Refused } from '#hub-core/door/refusal';
import { conferenceAt, from, personAt } from '../ask';
import { near, once } from '../near';
import type { Num } from '../shapes/base';
import type { Above, Answers, ConferenceView, Notices, Post, Posts, Proposals, Talks } from '../shapes/conf';
import type { Face } from './conference';
import { folded } from './letters';
import { ANYONE } from './posts';
import { canOf, markOf, type Asks, type TalkAsks } from './rules';

type Env = Cloudflare.Env;
/** Who asks. `v`: the version that their page heard on its line. Without it they get what is true at this moment. */
export interface Caller { readonly num: Num | null; readonly staff: boolean; readonly v?: number }
const FRESH = 1000, KEPT = 60, MOST = 500;
const faces = new Map<string, { readonly at: number; readonly face: Face | null }>();

/**
 * The face of a conference that everybody reads, or null for any other and for one that never existed. One question at a time from this machine, however many people read.
 * An answer that was asked for after this caller came holds all that they know. One at the version that they heard serves for a second.
 */
async function faceOf(env: Env, id: string, v: number | undefined): Promise<Face | null> {
  const came = Date.now();
  let face: Face | null = null;
  const good = (): boolean => {
    const held = faces.get(id), fits = held !== undefined && (held.at >= came || (v !== undefined && held.face !== null && held.face.v >= v && Date.now() - held.at < FRESH));
    if (fits) ({ face } = held);
    return fits;
  };
  await once(`face:${id}`, good, async () => {
    const at = Date.now();
    face = await from(() => conferenceAt(env, id).face(id));
    faces.delete(id);
    if (faces.size >= MOST) faces.delete(faces.keys().next().value!);
    faces.set(id, { at, face });
  });
  return face;
}
/** The face, when the common copy says to this caller all that the conference itself would say. */
async function commonFor(env: Env, id: string, { num, staff, v }: Caller): Promise<Face | null> {
  if (staff) return null;
  const face = await faceOf(env, id, v);
  if (!face || (num === null ? !face.view.open : !face.aside || face.aside.includes(markOf(id, num)))) return null;
  return face;
}
const nameOf = (id: string, num: Num | null, what: string): string => `conf:${id}:${num === null ? 'visitors' : 'members'}:${what}`;
const asked = (ask: Asks): string => (['before', 'after', 'thread', 'who', 'next', 'sort', 'down', 'folder'] as const).map((k) => String(ask[k] ?? '')).join('.');

/** What a conference is, for this caller. The number of a closed conference around it is given only to who may see that one too. */
export async function viewFor(env: Env, id: string, caller: Caller): Promise<ConferenceView> {
  const { num, staff } = caller, face = await commonFor(env, id, caller);
  if (face) { const role = num === null ? 'reader' : face.view.everyone; return { ...face.view, role, can: canOf(role, num === null) }; }
  return withParent(env, await from(() => conferenceAt(env, id).view(id, num, staff)), num, staff);
}
export async function withParent(env: Env, view: ConferenceView, num: Num | null, staff: boolean): Promise<ConferenceView> {
  const { parent } = view;
  if (!parent || !view.hidden) return view;
  try { await from(() => conferenceAt(env, parent).may(parent, num, 'list', staff)); return view; } catch (e) {
    if (e instanceof Refused && e.word === 'NOT_FOUND') return { ...view, parent: null };
    throw e;
  }
}
/** One page of the list. `num` null is a visitor. */
export async function postsFor(ctx: ExecutionContext, env: Env, id: string, caller: Caller, ask: Asks): Promise<Posts> {
  const { num, staff } = caller, face = await commonFor(env, id, caller);
  if (!face) return from(() => conferenceAt(env, id).posts(id, num, ask, staff));
  return (await near(ctx, nameOf(id, num, `posts:${asked(ask)}`), face.v, KEPT, () => from(() => conferenceAt(env, id).posts(id, num === null ? null : ANYONE, ask)))).json<Posts>();
}
/** One page of the discussions. The same copies as the list. */
export async function talksFor(ctx: ExecutionContext, env: Env, id: string, caller: Caller, ask: TalkAsks): Promise<Talks> {
  const { num, staff } = caller, face = await commonFor(env, id, caller);
  if (!face) return from(() => conferenceAt(env, id).talks(id, num, ask, staff));
  const what = `talks:${ask.down ?? true}.${ask.next ?? ''}.${ask.folder ?? ''}`;
  return (await near(ctx, nameOf(id, num, what), face.v, KEPT, () => from(() => conferenceAt(env, id).talks(id, num === null ? null : ANYONE, ask)))).json<Talks>();
}
export async function answersFor(ctx: ExecutionContext, env: Env, id: string, caller: Caller, thread: number, before: number, folder?: string): Promise<Answers> {
  const { num, staff } = caller, face = await commonFor(env, id, caller);
  if (!face) return from(() => conferenceAt(env, id).answers(id, num, thread, before, folder, staff));
  const reader = num === null ? null : ANYONE, name = nameOf(id, num, `answers:${thread}.${before}.${folder ?? ''}`);
  return (await near(ctx, name, face.v, KEPT, () => from(() => conferenceAt(env, id).answers(id, reader, thread, before, folder)))).json<Answers>();
}
/** Who and what these letters name. The same letters, whatever their capitals and accents, share one copy. */
export async function proposalsFor(ctx: ExecutionContext, env: Env, id: string, caller: Caller, text: string, folder?: string): Promise<Proposals> {
  const { num, staff } = caller, face = await commonFor(env, id, caller), letters = folded(text);
  if (!face) return from(() => conferenceAt(env, id).proposals(id, num, letters, folder, staff));
  const reader = num === null ? null : ANYONE, name = nameOf(id, num, `find:${folder ?? ''}.${letters}`);
  return (await near(ctx, name, face.v, KEPT, () => from(() => conferenceAt(env, id).proposals(id, reader, letters, folder)))).json<Proposals>();
}
/** The announcements. The conference gives the same to all its readers, and what a member read is asked of their own object. */
export async function noticesFor(ctx: ExecutionContext, env: Env, id: string, caller: Caller): Promise<Notices> {
  const { num, staff } = caller, face = await commonFor(env, id, caller);
  const all = !face ? await from(() => conferenceAt(env, id).notices(id, num, staff))
    : await (await near(ctx, nameOf(id, num, 'announcements'), face.v, KEPT, () => from(() => conferenceAt(env, id).notices(id, num === null ? null : ANYONE)))).json<Notices>();
  if (num === null || !all.rows.length) return all;
  const read = await from(() => personAt(env, num).noticesRead(num, id));
  return { ...all, rows: all.rows.map((r) => ({ ...r, unread: !read.includes(r.n) })) };
}
/** A post with what it answers. Everything in it was there before it, so its copy lives as long as that of the post. */
export async function aboveFor(ctx: ExecutionContext, env: Env, id: string, caller: Caller, n: number): Promise<Above> {
  const { num, staff } = caller, face = await commonFor(env, id, caller);
  if (!face) return from(() => conferenceAt(env, id).above(id, num, n, staff));
  return (await near(ctx, nameOf(id, num, `above:${n}`), face.w, KEPT, () => from(() => conferenceAt(env, id).above(id, num === null ? null : ANYONE, n)))).json<Above>();
}
/** One post. Its copy lives as long as no post that was already there changes. */
export async function postFor(ctx: ExecutionContext, env: Env, id: string, caller: Caller, n: number): Promise<Post> {
  const { num, staff } = caller, face = await commonFor(env, id, caller);
  if (!face) return from(() => conferenceAt(env, id).read(id, num, n, staff));
  return (await near(ctx, nameOf(id, num, `post:${n}`), face.w, KEPT, () => from(() => conferenceAt(env, id).read(id, num === null ? null : ANYONE, n)))).json<Post>();
}
