// follows: record, ceiling, owner
import { failed } from '#hub-core/log';
import type { Step } from '#hub-core/steps';

/** 10 MiB. R2 wants 5 MiB at least, every part equal but the last, and 10,000 parts at most, so a file stops at 97 GiB. */
export const PART = 10 * 1024 * 1024;

/** What is known before the bytes come. What is left out is not compared. */
export interface Expected {
  /** The type we serve the file under. It is ours, and never the sender's word. */
  type: string;
  size?: number | null;
  /** SHA-256, in hex. */
  sha256?: string | null;
  /** Do the first bytes, 10 MiB at most, look like this kind of file? */
  is?: (first: Uint8Array) => boolean;
  /** What is already known to be wrong before the bytes are read, such as « answer ». */
  fault?: Fault | null;
  /** The last part of the file's name, when another file has it already. A new one is made without it. */
  name?: string;
}

/** What is wrong with a file that came: no byte, another size, another fingerprint, first bytes of another kind, an answer that says « failed », or a second content when one counts already. */
export type Fault = 'empty' | 'size' | 'fingerprint' | 'kind' | 'answer' | 'second';
/** One file that is whole in the bucket. With no fault, it is the file expected. */
export interface Sending { key: string; size: number; sha256: string; fault: Fault | null }

/** The size a sender announces. A compressed answer announces the size of its compressed bytes, which are not the ones we read. */
export function sizeSaid(headers: Headers): number | null {
  const said = headers.get('content-length');
  return said && /^\d+$/.test(said) && (headers.get('content-encoding') ?? 'identity') === 'identity' ? Number(said) : null;
}

/** Cuts a body into pieces of PART bytes, the last one shorter. One piece is in memory at a time, and the next one takes its place. */
async function* pieces(body: ReadableStream<Uint8Array>): AsyncGenerator<Uint8Array, void> {
  const reader = body.getReader(), piece = new Uint8Array(PART);
  let filled = 0, any = false;
  try {
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      for (let at = 0; at < next.value.length;) {
        const some = next.value.subarray(at, at + PART - filled);
        piece.set(some, filled);
        filled += some.length;
        at += some.length;
        if (filled === PART) { yield piece; filled = 0; any = true; }
      }
    }
    if (filled || !any) yield piece.subarray(0, filled);
  } finally {
    reader.cancel().catch(() => {});
  }
}

/** Reads a body to its end, gives each piece away, and says what came and what is wrong with it. */
async function measure(body: ReadableStream<Uint8Array>, expected: Expected, give: (piece: Uint8Array) => Promise<void>): Promise<Omit<Sending, 'key'>> {
  const digest = new crypto.DigestStream('SHA-256'), hash = digest.getWriter();
  let size = 0, looks = true;
  for await (const piece of pieces(body)) {
    if (!size) looks = expected.is?.(piece) ?? true;
    size += piece.length;
    await hash.write(piece);
    await give(piece);
  }
  await hash.close();
  const sha256 = Array.from(new Uint8Array(await digest.digest), (b) => b.toString(16).padStart(2, '0')).join('');
  const fault = expected.fault ? expected.fault
    : !size ? 'empty'
    : expected.size != null && expected.size !== size ? 'size'
    : expected.sha256 && expected.sha256.toLowerCase() !== sha256 ? 'fingerprint'
    : looks ? null : 'kind';
  return { size, sha256, fault };
}

/** The bucket can fail for a moment, and a body that was pushed to us cannot be asked for again. The third try comes more than a second after the first, because it takes one write a second for one name. */
export async function thrice<T>(write: () => Promise<T>): Promise<T> {
  for (let wait = 100; ; wait *= 11)
    try { return await write(); } catch (e) {
      if (wait > 1100) throw e;
      await new Promise((r) => setTimeout(r, wait));
    }
}

/**
 * Sends a body of any size to the bucket, under a name of its own in the folder `path`, and compares it with what was expected.
 * A file with a fault is kept, and the answer names the fault. When the body or the bucket breaks, it throws and no file is visible.
 */
export async function storeStream(bucket: R2Bucket, path: string, body: ReadableStream<Uint8Array>, expected: Expected): Promise<Sending> {
  const { type, size, sha256, fault, name } = expected, key = name ? `${path}/${name}` : `${path}/${crypto.randomUUID()}`;
  // What was expected stays on the file. A job that is cut before the note would take the reason of a fault away with it.
  const how = { httpMetadata: { contentType: type }, customMetadata: { ...(size != null && { size: `${size}` }), ...(sha256 && { sha256 }), ...(fault && { fault }) } };
  const parts: R2UploadedPart[] = [];
  let upload: R2MultipartUpload | undefined;
  try {
    const came = await measure(body, expected, async (piece) => {
      if (!upload && piece.length < PART) return void await thrice(() => bucket.put(key, piece, how));
      const sending = upload ??= await thrice(() => bucket.createMultipartUpload(key, how));
      parts.push(await thrice(() => sending.uploadPart(parts.length + 1, piece)));
    });
    // The answer of « complete » can be lost after it was done. The bucket then says if the file is there.
    const file = upload ? await thrice(() => upload!.complete(parts)).catch(() => bucket.head(key)) : await bucket.head(key);
    if (file?.size !== came.size) throw new Error(`the bucket holds ${file?.size ?? 'nothing'} where ${came.size} bytes were sent`);
    return { key, ...came };
  } catch (e) {
    await upload?.abort().catch(() => { /* the bucket forgets it by itself after 7 days */ });
    throw e;
  }
}

/** The same judgement for a file that is already in the bucket and that nobody has judged, with what its sending knew. Null when there is no such file. */
export async function checkStored(bucket: R2Bucket, key: string, expected: Expected): Promise<Sending | null> {
  const file = await bucket.get(key);
  if (!file) return null;
  const { size, sha256, fault } = file.customMetadata ?? {};
  const known = { ...expected, size: expected.size ?? (size ? Number(size) : null), sha256: expected.sha256 ?? sha256, fault: expected.fault ?? (fault as Fault | undefined) };
  return { key, ...await measure(file.body, known, async () => {}) };
}

/** The owner's note: one row for each file that came. Put this step in the object's list. The index lets one file count for each path. */
export const SENDINGS: Step = {
  name: 'sendings',
  sql: `CREATE TABLE sendings (key TEXT PRIMARY KEY, path TEXT NOT NULL, state TEXT NOT NULL, size INTEGER NOT NULL, sha256 TEXT NOT NULL, fault TEXT, at INTEGER NOT NULL);
    CREATE INDEX sendings_path ON sendings (path, at); CREATE UNIQUE INDEX sendings_stored ON sendings (path) WHERE state = 'stored'`,
};
export type State = 'stored' | 'double' | 'to check' | 'set aside';
export type Noted = Sending & { state: State; at: number };

export const sendingsOf = (sql: SqlStorage, path: string): Noted[] =>
  sql.exec<Noted & Record<string, SqlStorageValue>>('SELECT key, state, size, sha256, fault, at FROM sendings WHERE path = ? ORDER BY at, key', path).toArray();

/** The file that counts, and the only one that a reader gets. */
export const storedFile = (sql: SqlStorage, path: string): Noted | null => sendingsOf(sql, path).find((s) => s.state === 'stored') ?? null;

/** Writes one sending in the note and says what it is. The first good one counts. The same content again is a double, and another content waits for a person. */
export function noteSending(sql: SqlStorage, path: string, sent: Sending): State {
  const all = sendingsOf(sql, path), known = all.find((s) => s.key === sent.key), counts = all.find((s) => s.state === 'stored');
  if (known) return known.state;
  const state = !counts && !sent.fault ? 'stored' : all.some((s) => s.sha256 === sent.sha256) ? 'double' : 'to check';
  sql.exec('INSERT INTO sendings (key, path, state, size, sha256, fault, at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    sent.key, path, state, sent.size, sent.sha256, sent.fault ?? (state === 'to check' ? 'second' : null), Date.now());
  return state;
}

/** A person has looked: this file counts now, and the others are set aside. It is also the way back to an earlier file. False when the note does not know it. */
export function chooseSending(sql: SqlStorage, path: string, key: string): boolean {
  if (!sendingsOf(sql, path).some((s) => s.key === key)) return false;
  sql.exec("UPDATE sendings SET state = 'set aside' WHERE path = ? AND state IN ('stored', 'to check')", path);
  sql.exec("UPDATE sendings SET state = 'stored' WHERE key = ?", key);
  return true;
}

// The runtime throws on an entity tag that is badly written, so only a good one is passed on.
const TAGS = /^(\*|(W\/)?"[^"]*"(\s*,\s*(W\/)?"[^"]*")*)$/;

/** Answers a player or a browser from the bucket, once the owner has said yes: the whole file, the part it asks for, or « not changed ». */
export async function serveFile(request: Request, bucket: R2Bucket, key: string, more: Record<string, string> = {}): Promise<Response> {
  const headers = new Headers({ 'accept-ranges': 'bytes', 'cache-control': 'private, no-cache', 'x-content-type-options': 'nosniff', ...more });
  const say = (status: number, body: BodyInit | null = null) => new Response(body, { status, headers });
  const asked = new Headers(), tags = request.headers.get('if-none-match'), range = request.headers.get('range'), had = request.headers.get('if-range');
  if (tags && TAGS.test(tags)) asked.set('if-none-match', tags);
  // A player that goes on with an older file gets the new one from its start.
  if (range && (!had || (await bucket.head(key))?.httpEtag === had)) asked.set('range', range);
  let file: R2Object | R2ObjectBody | null, past = false;
  try {
    file = request.method === 'HEAD' ? await bucket.head(key) : await bucket.get(key, { range: asked, onlyIf: asked });
  } catch (e) {
    if (!String(e).includes('(10039)')) throw e;
    file = await bucket.head(key);
    past = true;
  }
  if (!file) {
    failed('STORE_FAILED', new Error('the note names a file that is gone'), { kind: 'heavy' });
    return say(404);
  }
  if (past) {
    headers.set('content-range', `bytes */${file.size}`);
    return say(416);
  }
  file.writeHttpMetadata(headers);
  headers.set('etag', file.httpEtag);
  const body = 'body' in file ? (file as R2ObjectBody).body : null;
  if (!body && request.method !== 'HEAD') return say(304);
  const { offset = 0, length = file.size - offset } = (body && file.range ? file.range : {}) as { offset?: number; length?: number };
  headers.set('content-length', String(length));
  if (length < file.size) headers.set('content-range', `bytes ${offset}-${offset + length - 1}/${file.size}`);
  return say(length < file.size ? 206 : 200, body);
}
