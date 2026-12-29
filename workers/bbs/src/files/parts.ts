// follows: intake, record, ceiling
// The bytes of an upload, in the Worker. The member's object keeps the note, and never holds a byte.
import { Refused } from '#hub-core/door/refusal';
import { checkStored, sizeSaid } from '#hub-core/record/heavy';
import { from, personAt } from '../ask';
import type { FileType, Num } from '../shapes/base';
import type { Upload } from '../shapes/files';
import { letGo } from './holds';
import { nameFor, typeOf } from './kinds';
import { isShut } from './shut';

type Env = Cloudflare.Env;
/** 5 MiB, the least that the bucket takes for a part that is not the last. */
export const PART = 5 * 1024 * 1024;
const MINUTE = 60_000;
/** What the note says to the Worker. `upload` is the bucket's own number, null once the file is whole. */
export interface Going { readonly view: Upload; readonly key: string; readonly upload: string | null; readonly parts: readonly { readonly partNumber: number; readonly etag: string }[] }

/** The bucket no longer has this upload, or not these parts. */
export const isGone = (e: unknown): boolean => /\((10024|10025)\)/.test(String(e));
export const partsOf = (size: number, part: number): number => Math.ceil(size / part);

/** The bucket forgot the upload. The page still has its copy: it hears « changed », asks again and sends every part. */
async function orForgotten<T>(env: Env, num: Num, id: string, upload: string, work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (e) {
    if (!isGone(e)) throw e;
    await from(() => personAt(env, num).forgotten(num, id, upload));
    throw new Refused('CHANGED', 'changed');
  }
}

/** One part, streamed. Its length is known before it comes, so half of a part is never noted. The same part again takes the place of the first. */
export async function takePart(env: Env, num: Num, id: string, n: number, request: Request, still: () => Promise<void>): Promise<Upload> {
  const { view, key, upload } = await from(() => personAt(env, num).going(num, id));
  if (view.state !== 'open') return view;
  if (!upload) throw new Refused('CHANGED', 'changed');
  const last = partsOf(view.size, view.part), length = n === last ? view.size - view.part * (last - 1) : view.part, said = sizeSaid(request.headers);
  if (n > last || !request.body || (said !== null && said !== length)) throw new Refused('BAD_REQUEST', 'part');
  // A slow line can take many minutes for one part. The object hears that it goes on, once a minute at most, so it never ends an upload that is alive.
  let told = Date.now();
  const heard = new TransformStream<Uint8Array, Uint8Array>({
    transform(bytes, out) {
      out.enqueue(bytes);
      if (Date.now() - told < MINUTE) return;
      told = Date.now();
      void personAt(env, num).heard(num, id).then(() => undefined, () => undefined); // the next minute says it again
    },
  });
  const body = request.body.pipeThrough(heard).pipeThrough(new FixedLengthStream(length));
  const { etag } = await orForgotten(env, num, id, upload, () => env.FILES.resumeMultipartUpload(key, upload).uploadPart(n, body)).catch((e: unknown) => {
    // More bytes than the part has, or fewer, from a sender who did not say how many.
    if (/FixedLengthStream/.test(String(e))) throw new Refused('BAD_REQUEST', 'part');
    throw e;
  });
  await still();
  return from(() => personAt(env, num).came(num, id, upload, n, etag));
}

/** Makes one file of the parts, reads it to its end, and tells the member's object what it is. Asked again, it goes on from where it was cut. */
export async function finish(env: Env, num: Num, id: string, still: () => Promise<void>): Promise<Upload> {
  const { view, key, upload, parts } = await from(() => personAt(env, num).going(num, id));
  if (view.state !== 'open') return view;
  if (!upload || parts.length < partsOf(view.size, view.part)) throw new Refused('CHANGED', 'changed');
  try { return await whole(env, num, id, { view, key, upload, parts }, still); } catch (e) {
    // Whatever stopped it, a session that ended included. When the object of the member no longer knows this upload (it was stopped, or the account ended), its bytes have no row, so they leave now.
    const known = await from(() => personAt(env, num).going(num, id)).then((now) => now.key === key, (why: unknown) => !(why instanceof Refused && why.word === 'NOT_FOUND'));
    if (!known) await letGo(env.FILES, [{ id, key }], `${num}.uploads`);
    throw e;
  }
}
async function whole(env: Env, num: Num, id: string, { view, key, upload, parts }: Going & { readonly upload: string }, still: () => Promise<void>): Promise<Upload> {
  await orForgotten(env, num, id, upload, async () => {
    // The answer of « complete » can be lost after it was done. The bucket then says if the file is there.
    try { await env.FILES.resumeMultipartUpload(key, upload).complete([...parts]); } catch (e) { if (!await env.FILES.head(key)) throw e; }
  });
  let type: FileType | null = null;
  const file = await checkStored(env.FILES, key, { type: 'application/octet-stream', size: view.size, is: (first) => (type = typeOf(first, first.length === view.size)) !== null });
  // Another call finished it, or the member stopped it: the note says which.
  if (!file) return (await from(() => personAt(env, num).going(num, id))).view;
  await still();
  // The bytes of a sealed file are refused like a kind that the board does not take: nobody learns why.
  const name = type && nameFor(view.name, type), good = !file.fault && type && name && !await isShut(env.FILES, file.sha256) ? { type, name, print: file.sha256 } : null;
  return from(() => personAt(env, num).judged(num, id, key, good), 20);
}
