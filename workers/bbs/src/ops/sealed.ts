// follows: vault, intake, door
// The one copy of a sealed item, for the police: a tar file made as it leaves. It is read twice, first for its SHA-256 and then for the operator, and it is never whole in memory.
import { Refused } from '#hub-core/door/refusal';
import type { Stored } from '../inside';
import type { Addressee, At, Num, PersonRef, Target } from '../shapes/base';
import type { Reason } from '../shapes/ops';
import { deskAt, from } from '../ask';
import type { CaseRow } from './cases';
import type { Unsealed } from './desk';

type Env = Cloudflare.Env;
/** The desk uses the same purpose and case ID to seal the box and to open it again. */
export const BOX = 'ops/sealed';
/** What a box holds: all that the case knew of the item in clear. */
export interface Boxed {
  readonly target: Target; readonly about: PersonRef; readonly to: readonly Addressee[]; readonly at: At | null; readonly item: { readonly title: string; readonly text: string } | null;
  readonly notes: readonly { readonly by: Num; readonly at: At; readonly reason: Reason; readonly note: string }[];
  /** The names of the files and the words under them. `reported`: this file was reported, and the others are the ones around it. */
  readonly names: readonly { readonly id: string; readonly name: string; readonly about?: string; readonly reported?: true }[];
  /** What the desk already had of the same thing, in this case and in older ones, which leaves them in the same write. */
  /** What brings all of it back when the report was a mistake. The copy for the police never has it. `own`: the files of the item itself. */
  readonly back?: { readonly reason: Reason; readonly wanted: CaseRow['wanted']; readonly own: readonly string[];
    readonly others: readonly { readonly id: string; readonly item: string | null; readonly wanted: CaseRow['wanted']; readonly files: readonly Stored[] }[] };
  readonly others?: readonly { readonly number: string; readonly target: Target; readonly item: { readonly title: string; readonly text: string } | null }[];
}

const BLOCK = 512, text = new TextEncoder();
/** The head of one file, in the oldest form of tar, which every computer opens. */
function head(name: string, size: number, at: At): Uint8Array {
  const block = new Uint8Array(BLOCK), put = (value: string, place: number): void => block.set(text.encode(value), place);
  const octal = (n: number, digits: number): string => n.toString(8).padStart(digits, '0');
  put(name, 0); put('0000600', 100); put('0000000', 108); put('0000000', 116); put(octal(size, 11), 124); put(octal(Math.floor(at / 1000), 11), 136);
  put(' '.repeat(8), 148); put('0', 156); put('ustar', 257); put('00', 263);
  put(`${octal(block.reduce((sum, n) => sum + n, 0), 6)}\0 `, 148);
  return block;
}
const rest = (size: number): Uint8Array => new Uint8Array((BLOCK - (size % BLOCK)) % BLOCK);

/** The same bytes each time: the names, the order and the date come from the case. A file that is not in the bucket any more is named in the list, and has no bytes. */
async function* tarOf(files: R2Bucket, { number, at, text: clear, files: stored }: Unsealed): AsyncGenerator<Uint8Array> {
  const here = await Promise.all(stored.map(async (one, i) => ({ ...one, as: `file-${i + 1}.${one.type}`, size: (await files.head(one.key))?.size ?? null })));
  const { names = [], back: _, ...said } = JSON.parse(clear) as Partial<Boxed>; // a box of before has no names
  const list = here.map(({ id, as, type, size, print }) => {
    const { name, about, reported } = names.find((one) => one.id === id) ?? {};
    return { name: as, original: name, words: about, reported: reported ?? false, type, size, sha256: print, here: size !== null };
  });
  const note = text.encode(`${JSON.stringify({ case: number, ...said, files: list }, null, 2)}\n`);
  yield head(`${number}/item.json`, note.length, at); yield note; yield rest(note.length);
  for (const { as, key, size } of here) {
    if (size === null) continue;
    const object = await files.get(key);
    if (object?.size !== size) throw new Error('a sealed file changed while it was read');
    yield head(`${number}/${as}`, size, at);
    for await (const piece of object.body) yield piece as Uint8Array;
    yield rest(size);
  }
  yield new Uint8Array(2 * BLOCK);
}

/**
 * Gives the copy once. The line of the log and the SHA-256 are written before the first byte leaves, so a copy that left without its line does not exist.
 * When the download breaks, the same operator asks again within the hour: the same bytes, and one more line.
 */
export async function giveCopy(env: Env, who: Num, id: string, why: string): Promise<Response> {
  const sealed = await from(() => deskAt(env).unseal('desk', who, id), 10), digest = new crypto.DigestStream('SHA-256'), into = digest.getWriter();
  let size = 0;
  try { for await (const piece of tarOf(env.FILES, sealed)) { size += piece.length; await into.write(piece); } } catch (e) {
    await into.abort(e).catch(() => undefined);
    throw new Refused('TRY_AGAIN');
  }
  await into.close();
  const print = [...new Uint8Array(await digest.digest)].map((n) => n.toString(16).padStart(2, '0')).join('');
  await from(() => deskAt(env).gave('desk', who, id, print, why));
  const { readable, writable } = new FixedLengthStream(size), out = writable.getWriter();
  void (async () => {
    try { for await (const piece of tarOf(env.FILES, sealed)) await out.write(piece); await out.close(); } catch (e) { await out.abort(e).catch(() => undefined); }
  })();
  return new Response(readable, { headers: {
    'content-type': 'application/x-tar', 'content-disposition': `attachment; filename="${sealed.number}.tar"`, 'x-sha256': print,
    'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff',
  } });
}
