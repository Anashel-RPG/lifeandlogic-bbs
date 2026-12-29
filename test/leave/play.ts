// follows: proof
// What the tests of the end and of the copy share: the clock, a member with an address, the ZIP read as any program reads it.
import { runInDurableObject } from 'cloudflare:test';
import { expect, vi } from 'vitest';
import { personAt } from '../../workers/bbs/src/ask';
import type { Person } from '../../workers/bbs/src/leave/person';
import type { ReceiptView } from '../../workers/bbs/src/shapes/leave';
import { crcOf } from '../../workers/bbs/src/leave/zip';
import type { Trace } from '../../workers/bbs/src/sign/person';
import { env, ringNow, visitor, type Member } from '../kit';

export const quiet = (): void => { vi.spyOn(console, 'log').mockImplementation(() => undefined); };
export const home = (num: string) => (): DurableObjectStub<Person> => personAt(env, num);
export const inside = <T>(num: string, work: (storage: DurableObjectStorage, person: Person) => T | Promise<T>): Promise<T> =>
  runInDurableObject(home(num)(), (person, { storage }) => work(storage, person));
/** What this member left elsewhere, as the layers write it. */
export const traced = (num: string, ...all: readonly (readonly [Trace, string])[]): Promise<void> =>
  inside(num, async (_, person) => { for (const [place, id] of all) await person.went(num, place, id); });
export const receiptOf = async (number: string): Promise<ReceiptView | null> => {
  const { status, body } = await visitor.ask('GET /api/receipts/:number', { number });
  return status === 200 ? body : null;
};
/** Rings the member's object, moving the clock from one alarm to the next, until this is true. */
export async function ringUntil(num: string, done: () => Promise<boolean>, most = 60): Promise<void> {
  for (let i = 0; i < most; i++) { if (await done()) return; await ringNow(home(num)); }
  throw new Error('it does not come');
}
/** The member leaves by the door, and the first round goes to its end. */
export async function leaves(who: Member): Promise<ReceiptView> {
  const { status, body } = await who.ask('POST /api/leave', {}, { sure: who.name });
  expect(status).toBe(200);
  await ringUntil(who.num, async () => (await receiptOf(body.number))?.ended != null);
  return (await receiptOf(body.number))!;
}
/** The second visit too, a day later, until nothing is owed. */
export async function gone(who: Member, number: string): Promise<ReceiptView> {
  await ringUntil(who.num, () => inside(who.num, (storage) => storage.kv.get(`erased:${who.num}`) !== undefined));
  return (await receiptOf(number))!;
}

/** The list at the end of a ZIP, as a program reads it: small or large form, each number from the field that holds it. `bytes` begin at `start` of the whole file. */
export function listOf(bytes: Uint8Array, start = 0): { rows: { path: string; size: number; crc: number; at: number }[]; large: boolean } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), end = bytes.length - 22, text = new TextDecoder('utf-8', { fatal: true }), rows = [];
  const u16 = (at: number): number => view.getUint16(at, true), u32 = (at: number): number => view.getUint32(at, true), u64 = (at: number): number => Number(view.getBigUint64(at, true));
  expect(u32(end)).toBe(0x06054b50);
  let [count, listed, from, last] = [u16(end + 10), u32(end + 12), u32(end + 16), end];
  const large = end >= 20 && u32(end - 20) === 0x07064b50;
  if (large) {
    last = u64(end - 12) - start;
    expect([u32(last), u64(last + 4), last + 56]).toEqual([0x06064b50, 44, end - 20]);
    expect(u64(last + 24)).toBe(u64(last + 32));
    for (const [short, full, long] of [[count, 0xffff, u64(last + 32)], [listed, 0xffffffff, u64(last + 40)], [from, 0xffffffff, u64(last + 48)]] as const) expect(short).toBe(Math.min(long, full));
    [count, listed, from] = [u64(last + 32), u64(last + 40), u64(last + 48)];
  } else expect([count === 0xffff, listed === 0xffffffff, from === 0xffffffff]).toEqual([false, false, false]);
  let at = from - start;
  for (let i = 0; i < count; i++) {
    // Written this way, a list of 70,000 rows is read in a moment.
    if (u32(at) !== 0x02014b50) throw new Error(`row ${i} has no head`);
    const long = u16(at + 28), more = u16(at + 30), name = at + 46;
    let extra = name + long + 4;
    if (more) expect([u16(extra - 4), u16(extra - 2) + 4, u16(at + 6)]).toEqual([1, more, 45]);
    const further = (short: number): number => { if (short !== 0xffffffff) return short; extra += 8; return u64(extra - 8); };
    const size = further(u32(at + 24)), packed = further(u32(at + 20));
    rows.push({ path: text.decode(bytes.subarray(name, name + long)), size, crc: u32(at + 16), at: further(u32(at + 42)) });
    if (packed !== size || extra !== name + long + (more || 4)) throw new Error(`row ${i} says two sizes`);
    at = name + long + more;
  }
  expect([at, at + start]).toEqual([last, from + listed]);
  return { rows, large };
}
/** Reads a whole ZIP from the list at its end, and checks each head and each sum. */
export function unzip(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), out = new Map<string, Uint8Array>(), text = new TextDecoder('utf-8', { fatal: true });
  for (const { path, size, crc, at } of listOf(bytes).rows) {
    const long = view.getUint16(at + 26, true), start = at + 30 + long;
    expect([view.getUint32(at, true), view.getUint32(at + 14, true), view.getUint32(at + 18, true), text.decode(bytes.subarray(at + 30, start))]).toEqual([0x04034b50, crc, size, path]);
    const file = bytes.subarray(start, start + size);
    expect(crcOf(file), path).toBe(crc);
    out.set(path, file);
  }
  return out;
}
export const textOf = (files: Map<string, Uint8Array>, name: string): string => new TextDecoder().decode(files.get(name));
