// follows: vault, door, undo
const text = new TextEncoder(), back = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** Something that must be there is missing: a secret, a key, a setting. It means « closed », and the door answers « try again ». */
export class Closed extends Error { override readonly name = 'Closed' }

/** This box is no box of ours, or it belongs to another owner or another job, or somebody changed it. Another try will not open it. */
export class Unopened extends Error { override readonly name = 'Unopened' }

const hex = (bytes: ArrayBuffer): string => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (bytes: Uint8Array): string => {
  let raw = '';
  // In pieces: one call that receives a whole long text as its arguments fails.
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

/** The SHA-256 print of a text or of bytes, in hexadecimal. */
export const sha256 = async (what: string | ArrayBuffer | Uint8Array): Promise<string> => hex(await crypto.subtle.digest('SHA-256', typeof what === 'string' ? text.encode(what) : what));

/** The first figures of a secret's print: enough to tell two values apart, and all that may be shown. A missing secret has no print. */
export async function fingerprint(secret: string | undefined): Promise<string> {
  if (!secret) throw new Closed('a missing secret has no print');
  return (await sha256(secret)).slice(0, 12);
}

/** Compares what was given with what is expected, in constant time. An expected value that is missing or empty is never the same. */
export async function same(given: string | null | undefined, expected: string | null | undefined): Promise<boolean> {
  const [a, b] = await Promise.all([given ?? '', expected ?? ''].map((s) => crypto.subtle.digest('SHA-256', text.encode(s))));
  return crypto.subtle.timingSafeEqual(a!, b!) && Boolean(expected);
}

export interface Ring {
  /** Closes a text for one owner and one job. It opens nowhere else. */
  seal(job: string, owner: string, value: string): Promise<string>;
  /** Throws Closed when the secret of that number is missing, and Unopened when the box will never open here. */
  open(job: string, owner: string, sealed: string): Promise<string>;
  sign(job: string, value: string): Promise<string>;
  verify(job: string, value: string, signature: string): Promise<boolean>;
  /** The print by which a value is found again without being kept. */
  print(job: string, value: string): Promise<string>;
  /** The prints under every number we still have, the newest first: how a record made with the first secret is found. */
  prints(job: string, value: string): Promise<string[]>;
}

/** The number that a sealed value, a signature or a print was made with. 0 when it was not made here. */
export const numberOf = (made: string): number => Number(/^[kv](\d{1,4})\./.exec(made)?.[1] ?? 0);

const LEAST = 32;
type Use = 'seal' | 'sign' | 'print';
// What a forgotten variable looks like once it is inside a name. Two owners would then share one key.
const nameless = (part: string): boolean => !part || part === 'undefined' || part === 'null';

/**
 * One secret of ours and its spare, by number: `secretRing('desk', { 1: env.SEAL_1, 2: env.SEAL_2 }, 1)`.
 * Everything new is made with the number `writes`, a setting that changes only when every running version can read it.
 * The worker and the job are part of the key: renaming one of them closes everything that was made under the old name.
 */
export function secretRing(worker: string, secrets: Readonly<Record<number, string | undefined>>, writes: number): Ring {
  if (nameless(worker) || worker.includes('/')) throw new RangeError('a ring takes the name of its Worker, with no « / »');
  const secret = (n: number): string => {
    const value = n >= 1 && n <= 9999 ? secrets[n] : undefined;
    // A line end that came with a paste makes another key than the spare's. It is refused before anything is written with it.
    if (typeof value !== 'string' || value.length < LEAST || value !== value.trim()) throw new Closed(`secret ${n} of « ${worker} » is missing, too short or badly pasted`);
    return value;
  };
  /** The numbers we read, the newest first. One up to `writes` must be there: records were made with it. One above is being prepared, and may be missing. */
  const held = (): number[] => {
    secret(writes);
    return Object.keys(secrets).map(Number).filter((n) => n <= writes || secrets[n]).sort((a, b) => b - a);
  };
  // One key for each job and each use, made from the secret and their names. What is signed for one job never passes for another.
  const derive = async (n: number, job: string, use: Use): Promise<CryptoKey> => {
    if (job.split('/').some(nameless)) throw new RangeError('a part of the job has no name');
    const root = await crypto.subtle.importKey('raw', text.encode(secret(n)), 'HKDF', false, ['deriveKey']);
    const how = { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: text.encode(`${worker}/${job}/${use}/v${n}`) };
    return use === 'seal'
      ? crypto.subtle.deriveKey(how, root, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      : crypto.subtle.deriveKey(how, root, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign', 'verify']);
  };
  const tied = (job: string, owner: string): Uint8Array => {
    if (owner.split('/').some(nameless)) throw new RangeError('a sealed value belongs to somebody');
    return text.encode(JSON.stringify([job, owner]));
  };
  const mark = async (n: number, job: string, value: string, use: Use): Promise<string> =>
    `v${n}.${b64(new Uint8Array(await crypto.subtle.sign('HMAC', await derive(n, job, use), text.encode(value))))}`;

  return {
    async seal(job, owner, value) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), additionalData = tied(job, owner);
      const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, await derive(writes, job, 'seal'), text.encode(value));
      return `k${writes}.${b64(iv)}.${b64(new Uint8Array(box))}`;
    },
    async open(job, owner, sealed) {
      const [, iv, box] = sealed.split('.'), n = numberOf(sealed), additionalData = tied(job, owner);
      if (!n || !iv || !box) throw new Unopened('no box of ours');
      const key = await derive(n, job, 'seal');
      try {
        return back.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData }, key, unb64(box)));
      } catch {
        throw new Unopened('not for this owner and this job, or changed');
      }
    },
    sign: (job, value) => mark(writes, job, value, 'sign'),
    async verify(job, value, signature) {
      const n = numberOf(signature);
      return held().includes(n) && same(signature, await mark(n, job, value, 'sign'));
    },
    print: (job, value) => mark(writes, job, value, 'print'),
    prints: async (job, value) => Promise.all(held().map((n) => mark(n, job, value, 'print'))),
  };
}
