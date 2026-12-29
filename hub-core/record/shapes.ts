// follows: shape, record, undo
import { words } from '#hub-core/log';
const { failed } = words({ codes: ['RECORD_UNREAD'] });

export type Fields = Record<string, unknown>;

/** One kind of record. T is today's shape, and the rest of the code knows no other. */
export interface Kind<T extends Fields> {
  name: string;
  /** steps[0] goes from shape 1 to 2, steps[1] from 2 to 3. A released step never changes. */
  steps: readonly ((old: Fields) => Fields)[];
  /** Is this today's shape? It accepts a field it does not know. */
  is: (fields: Fields) => fields is T;
  /** From today's shape to the one before. While this line is here, files are written in the shape before. */
  back?: (record: T) => Fields;
}

export type Newer = { state: 'newer'; v: number };
export type Unreadable = { state: 'unreadable'; why: string };
export type Lifted<T> = { state: 'ok'; v: number; record: T } | Newer | Unreadable;
export type Changed<T> = { state: 'saved'; record: T } | { state: 'same' } | Newer | Unreadable;

const isFields = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Brings what was stored or sent to today's shape, in memory. It writes nothing and never throws. */
export function lift<T extends Fields>(kind: Kind<T>, stored: unknown): Lifted<T> {
  if (!isFields(stored)) return { state: 'unreadable', why: 'not a record' };
  const { v = 1, ...rest } = stored;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) return { state: 'unreadable', why: 'its number is not a number of shape' };
  if (v > kind.steps.length + 1) return { state: 'newer', v };
  let fields: Fields = rest;
  try {
    for (const step of kind.steps.slice(v - 1)) fields = step(fields);
    if (kind.is(fields)) return { state: 'ok', v, record: fields };
  } catch { /* a step met something its shape never held: the answer is the same */ }
  return { state: 'unreadable', why: `it says shape ${v} and does not hold it` };
}

/** The same for what sits in a file or in a message, still in text. A text that does not parse is « unreadable ». */
export function liftText<T extends Fields>(kind: Kind<T>, text: string): Lifted<T> {
  let stored: unknown;
  try { stored = JSON.parse(text); } catch { /* it stays undefined, which is no record */ }
  return lift(kind, stored);
}

/** Equal field by field, whatever their order. A date, a map or NaN comes back from a file as something else, so it is never equal. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  return Object.keys({ ...a, ...b }).every((k) => same((a as Fields)[k], (b as Fields)[k]));
}

/** The only place that writes « v ». `was` is the number the record was read with: a record never goes down. Throws when the shape loses something. */
export function textOf<T extends Fields>(kind: Kind<T>, record: T, was = 1): string {
  const today = kind.steps.length + 1, v = Math.max(was, kind.back ? today - 1 : today);
  const text = JSON.stringify({ ...(kind.back && v < today ? kind.back(record) : record), v });
  const again = liftText(kind, text);
  if (again.state !== 'ok' || !same(again.record, record)) throw new Error(`shape ${v} of « ${kind.name} » cannot hold this record, nothing was written`);
  return text;
}

async function load<T extends Fields>(files: R2Bucket, key: string, kind: Kind<T>) {
  const file = await files.get(key);
  if (!file) return { file, read: { state: 'none' } as const };
  const read = liftText(kind, await file.text());
  if (read.state !== 'ok') failed('RECORD_UNREAD', undefined, { kind: kind.name, why: read.state }); // its path can name a person, so no line holds it
  return { file, read };
}

export async function readRecord<T extends Fields>(files: R2Bucket, key: string, kind: Kind<T>): Promise<Lifted<T> | { state: 'none' }> {
  return (await load(files, key, kind)).read;
}

/** The bucket takes one write a second for one file, and 10058 says that it did not write. After any other failure it may have written. */
function tooSoon(e: unknown): null {
  if (String(e).includes('(10058)')) return null;
  throw e;
}

/**
 * The only function that writes a file of this kind. `change` gets today's shape, or null when there is no file, and gives back the
 * whole record, or null to write nothing. It only computes: it runs again when somebody else saved first.
 */
export async function changeRecord<T extends Fields>(files: R2Bucket, key: string, kind: Kind<T>, change: (now: T | null) => T | null): Promise<Changed<T>> {
  for (let i = 1; i <= 6; i++) {
    const { file, read } = await load(files, key, kind);
    if (read.state === 'newer' || read.state === 'unreadable') return read;
    const record = change(read.state === 'ok' ? read.record : null);
    if (!record) return { state: 'same' };
    const saved = await files.put(key, textOf(kind, record, read.state === 'ok' ? read.v : 1), {
      onlyIf: file ? { etagMatches: file.etag } : { etagDoesNotMatch: '*' },
      httpMetadata: file?.httpMetadata ?? { contentType: 'application/json' },
      customMetadata: file?.customMetadata,
    }).catch(tooSoon);
    if (saved) return { state: 'saved', record };
    await new Promise((go) => setTimeout(go, 1000 + Math.random() * 500 * i));
  }
  throw new Error(`« ${key} » changed too many times, nothing was written`);
}
