// follows: edge, view
// Each machine spaces requests to the board at least a second apart for the face and for the tree. Pages share a face for three seconds and look up trees by version.
import { Refused } from '#hub-core/door/refusal';
import { BOARD, boardAt, from } from '../ask';
import { keyOf } from '../near';
import type { Tree } from '../shapes/conf';
import { veiled } from '../veil';
import type { Face } from './board';
import { forVisitors, readable } from './tree';

export type { Face };
type Env = Cloudflare.Env;
/** Seconds that a face serves. */
export const FRESH = 3;
/** The tree as text, whole and for somebody with no account. */
export interface TreeCopy { readonly v: number; readonly tree: Tree; readonly shown: Tree; readonly all: string; readonly open: string }
interface FaceCopy { readonly at: number; readonly face: Face }

const SECOND = 1000, faceKey = (): string => keyOf('board/face');
export const treeKey = (v: number): string => keyOf(`board/tree/${v}`);
/** A request checks this Worker's memory before the edge cache. Keeping just one face and one tree prevents old versions from filling memory. */
const faces = new Map<'face', FaceCopy>(), trees = new Map<'tree', TreeCopy>();
/** When this machine last asked the board for each one. */
const asking = new Map<string, number>();

/** One question a second to the board from this machine, and the others wait for its answer. Nobody holds the promise of another request, which the platform would cut. */
async function alone(name: string, done: () => boolean, make: () => Promise<void>): Promise<void> {
  for (const began = Date.now(); !done();) {
    const now = Date.now(), wait = (asking.get(name) ?? 0) + SECOND - now;
    if (now - began > 4 * SECOND) throw new Refused('TRY_AGAIN');
    if (wait > 0 && wait <= SECOND) { await scheduler.wait(Math.min(wait, 25)); continue; }
    asking.set(name, now);
    return make();
  }
}
const found = async (key: string): Promise<string | undefined> => (await caches.default.match(key).catch(() => undefined))?.text();
const keep = (ctx: ExecutionContext, key: string, text: string, seconds: number): void =>
  ctx.waitUntil(caches.default.put(key, new Response(text, { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${seconds}` } })).catch(() => undefined));

/** The face, at this version of the tree or a newer one. A version that nobody has yet costs one question, and gives the newest. */
async function faceAt(ctx: ExecutionContext, env: Env, v: number): Promise<Face> {
  const arrived = Date.now(), at = (): number => faces.get('face')?.at ?? 0;
  const good = (): boolean => { const held = faces.get('face'); return held !== undefined && held.face.v >= v && Date.now() - held.at < FRESH * SECOND; };
  if (!good()) {
    const text = await found(faceKey()), city = text ? JSON.parse(text) as FaceCopy : null;
    if (city && city.at > at()) faces.set('face', city);
  }
  // An answer that was asked for after this call began holds all that this page has heard.
  await alone('face', () => good() || at() >= arrived, async () => {
    const asked = Date.now(), copy: FaceCopy = { at: asked, face: await from(() => boardAt(env).face(BOARD)) };
    faces.set('face', copy);
    keep(ctx, faceKey(), JSON.stringify(copy), FRESH);
  });
  return faces.get('face')!.face;
}
const copyOf = (whole: Tree, all = JSON.stringify(whole)): TreeCopy => ({ v: whole.v, tree: readable(whole), shown: whole, all, open: JSON.stringify(veiled(null, forVisitors(whole))) });

/** The tree, at the version that the page heard on its line or a newer one. */
export async function treeCopy(ctx: ExecutionContext, env: Env, heard = 0): Promise<TreeCopy> {
  const { v } = await faceAt(ctx, env, heard), held = (): number => trees.get('tree')?.v ?? 0, good = (): boolean => held() >= v;
  if (!good()) {
    // Only a version that the board itself gave is the name of a copy.
    const text = await found(treeKey(v));
    if (text && !good()) trees.set('tree', copyOf(JSON.parse(text) as Tree, text));
  }
  await alone('tree', good, async () => {
    const now = copyOf(await from(() => boardAt(env).tree(BOARD)));
    if (now.v >= held()) trees.set('tree', now);
    keep(ctx, treeKey(now.v), now.all, 3600);
  });
  return trees.get('tree')!;
}
export const faceNow = (ctx: ExecutionContext, env: Env): Promise<Face> => faceAt(ctx, env, 0);
/** This shared tree omits cards for boards that require a request to join. Use shownNow for those cards and the open copy for visitors. */
export const treeNow = async (ctx: ExecutionContext, env: Env): Promise<Tree> => (await treeCopy(ctx, env)).tree;
/** What the page of every member shows, the cards too. For the name of a thing alone, and never for a right. */
export const shownNow = async (ctx: ExecutionContext, env: Env): Promise<Tree> => (await treeCopy(ctx, env)).shown;
/** Drops the copies, here and in this city. For a test that changes the board and reads it at once. */
export async function forgetCopies(): Promise<void> {
  const v = trees.get('tree')?.v;
  faces.clear();
  trees.clear();
  asking.clear();
  await caches.default.delete(faceKey());
  if (v !== undefined) await caches.default.delete(treeKey(v));
}
