// follows: proof, view, ceiling
// A known night: the two buckets are filled by hand, the watch looks, and the pages must say what was put there.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Job } from '#hub-core/object/base';
import { newPerson } from '#hub-core/vault/person';
import { watchAt } from '../../workers/bbs/src/ask';
import { census } from '../../workers/bbs/src/ops/census';
import type { TelemetryFiles, TelemetryNight, TelemetryObjects } from '../../workers/bbs/src/shapes/ops';
import { DAY, env, type Env } from '../kit';

const bytes = (text: string, size = text.length): Uint8Array => { const all = new Uint8Array(size).fill(32); all.set(Uint8Array.from(text, (c) => c.charCodeAt(0))); return all; };
const PNG = '\x89PNG\r\n\x1a\n\0\0\0\rIHDR', [A, B] = [newPerson(), newPerson()].sort() as [string, string], key = (n: number): string => `files/0000000${n}-0000-4000-8000-000000000000`;
/** Each file with its size, its holders, and the pile where it must be. */
const FILES = [
  { why: 'posts', type: 'png', what: bytes(PNG, 5000), holders: [`${A}.uploads`, 'c-talk0001.7'] },
  { why: 'letters', type: 'txt', what: bytes('Good evening'), holders: [`${A}.letter-one`, `${B}.letter-two`] },
  { why: 'loose', type: 'pdf', what: bytes('%PDF-1.4', 90), holders: [`${A}.uploads`] },
  { why: 'loose', type: 'jpeg', what: bytes('\xff\xd8\xff', 30), holders: [] },
  { why: 'other', type: 'gif', what: bytes('GIF89a', 20), holders: ['ops.a-report'] },
  { why: 'letters', type: 'other', what: bytes('\0\x01\x02', 11), holders: ['ops.a-report', `${A}.uploads`, `${B}.letter-two`] },
  { why: 'posts', type: 'txt', what: bytes('Hello', 9000), holders: ['c-talk0001.9'] },
] as const;
const PAPERS = { 'shut/print-one': 0, [`late/${A}/00000000000001.x`]: 0, [`exports/${A}/one/0`]: 700, 'receipts/one.json': 40, 'strange/one': 3 };
const at = (days: number): string => new Date(Date.now() - days * DAY).toISOString();
const list = (entries: number, tables: Record<string, number>, leftOut: Record<string, number> = {}): string =>
  JSON.stringify({ v: 1, entries, tables: Object.entries(tables).map(([name, rows]) => ({ name, columns: [], rows })), leftOut, pages: [] });

type Rows = readonly TelemetryNight[];
const told: { day: string; rows: Rows }[] = [];
/** A listener that keeps what it hears, and a count of the questions to the buckets. */
function spied(more: Partial<Env> = {}): { env: Env; asked: string[] } {
  const asked: string[] = [], seen = (name: string, bucket: R2Bucket) => new Proxy(bucket, { get: (of, method: keyof R2Bucket) => {
    const real = Reflect.get(of, method) as unknown;
    return typeof real === 'function' ? (...given: unknown[]) => { asked.push(`${name}.${method}`); return (real as (...g: unknown[]) => unknown).apply(of, given); } : real;
  } });
  const TELEMETRY = { night: (day: string, rows: Rows) => { told.push({ day, rows }); return Promise.resolve(true); } } as unknown as Env['TELEMETRY'];
  return { asked, env: { ...env, FILES: seen('FILES', env.FILES), COPIES: seen('COPIES', env.COPIES), TELEMETRY, ...more } as Env };
}
/** The bucket gives three names at a time, so a small night has many pages. */
const short = (bucket: R2Bucket): R2Bucket => new Proxy(bucket, { get: (of, method: keyof R2Bucket) => (method === 'list' ? (how: R2ListOptions) => of.list({ ...how, limit: Math.min(3, how.limit ?? 3) })
  : (Reflect.get(of, method) as (...g: unknown[]) => unknown).bind(of)) });

const watch = () => watchAt(env), place = () => runInDurableObject(watch(), (_, { storage }) => storage.kv.get<{ told?: string; walk?: { at: string; after: string } }>('census'));
/** One run of the walk, on the storage of the watch, with the bindings that the test gives. */
const step = (e: Env, until = Date.now() + 40_000) => runInDurableObject(watch(), (_, { storage }) => census(e, storage, new AbortController().signal, until));
const walk = async (e: Env): Promise<number> => { for (let runs = 1; ; runs++) if (await step(e) === null) return runs; };
/** The job `look`, as the alarm runs it. `more` stands in for bindings. */
const look = (more: Partial<Env> = {}) => runInDurableObject(watch(), async (object) => {
  const inside = object as unknown as { env: Env; jobs(): Record<string, Job> }, real = inside.env;
  inside.env = { ...real, ...more };
  try { return await inside.jobs().look!.run(new AbortController().signal); } finally { inside.env = real; }
});
const sorted = (rows: Rows): string[] => rows.map(({ list, place, kind, n, held }) => `${list} ${place} ${kind} ${n} ${held}`).filter((line) => !line.includes('asked')).sort();
const night = (now = Date.now()): string => new Date(now - 10 * 3_600_000).toISOString().slice(0, 10);

beforeEach(async () => {
  told.length = 0;
  for (const bucket of [env.FILES, env.COPIES]) await bucket.delete((await bucket.list()).objects.map((one) => one.key));
  await runInDurableObject(watch(), (_, { storage }) => { storage.kv.delete('census'); });
  await Promise.all(FILES.flatMap(({ what, holders }, n) => [env.FILES.put(key(n), what), ...holders.map((holder) => env.FILES.put(`holds/${key(n)}/${holder}`, ''))]));
  await Promise.all(Object.entries(PAPERS).map(([name, size]) => env.FILES.put(name, new Uint8Array(size))));
  // One object with two copies, one that has no list yet, one that ended twenty days ago, one with a search index, one unreadable, and the papers of two drills.
  for (const [name, text] of [
    [`${A}/Person/${A}/${at(3)}/list.json`, list(1, { letters: 500 })], [`${A}/Person/${A}/${at(1)}/00000.json`, 'x'.repeat(100)], [`${A}/Person/${A}/${at(1)}/list.json`, list(2, { letters: 40, words: -1, sqlite_sequence: 1 }, { sessions: 3 })],
    [`${B}/Person/${B}/${at(1)}/00000.json`, 'x'.repeat(10)], [`c-old00001/Conference/c-old00001/${at(20)}/list.json`, list(9, { posts: 900 })],
    [`c-talk0001/Conference/c-talk0001/${at(15)}/list.json`, list(4, { posts: 6 })], [`desk/Desk/desk/${at(0)}/list.json`, '{}'],
  ] as const) await env.COPIES.put(`copies/${name}`, text);
  await env.COPIES.put('drills/Person/one.json', '12345');
  await env.COPIES.put('drills/failed/Room/one.json', '123');
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('tells the pages « Files » and « Objects » what the buckets have, once the watch has looked', async () => {
  while (!(await place())?.told) await look();
  const files = (await env.TELEMETRY!.view('files', 'hour')) as TelemetryFiles, objects = (await env.TELEMETRY!.view('objects', 'hour')) as TelemetryObjects;
  const pile = (all: TelemetryFiles['types']) => Object.fromEntries(all.map(({ name, n, bytes: size }) => [name, [n, size]]));
  expect([files.night, objects.night]).toEqual([night(), night()]);
  expect(pile(files.purposes)).toEqual({ posts: [2, 14_000], letters: [2, 23], loose: [2, 120], marks: [12, 0], accounts: [1, 700], receipts: [1, 40], other: [2, 23] });
  expect(pile(files.types)).toEqual({ png: [1, 5000], txt: [2, 9012], pdf: [1, 90], jpeg: [1, 30], gif: [1, 20], other: [1, 11] });
  const [own, copies] = await Promise.all([env.FILES, env.COPIES].map(async (bucket) => (await bucket.list()).objects));
  const whole = (all: R2Object[]) => [all.length, all.reduce((sum, one) => sum + one.size, 0)];
  expect(pile(files.buckets)).toEqual({ files: whole(own!), copies: whole(copies!) });
  expect(pile(files.copies)).toEqual(Object.fromEntries(['Person', 'Conference', 'Desk', 'Room'].map((name) => [name, whole(copies!.filter((one) => one.key.includes(`/${name}/`)))])));
  expect(files.nights).toEqual([{ day: night(), files: own!.length, copies: copies!.length, filesBytes: whole(own!)[1], copiesBytes: whole(copies!)[1] }]);
  const many = Object.fromEntries(objects.classes.map((one) => [one.name, [one.many, one.held]]));
  const held = await runInDurableObject(watch(), (_, { storage }) => ['once', 'alerts', 'letters'].reduce((n, table) => n + storage.sql.exec(`SELECT * FROM ${table}`).toArray().length, 0));
  expect(many).toMatchObject({ Person: [1, 45], Conference: [1, 10], Desk: [1, 0], Room: [0, 0], PrintIndex: [null, null], Tries: [null, null], Access: [1, expect.any(Number) as number] });
  expect(many.Watch![1]).toBeGreaterThanOrEqual(held + 2);
  expect(JSON.stringify([files, objects])).not.toMatch(/p_|c-talk|0000-4000|letter-|ops\./);
});

it('goes on where it was after a cut, and says the same as a walk that nothing cut', async () => {
  const whole = spied();
  await walk(whole.env);
  const [{ rows: expected } = { rows: [] }] = told.splice(0);
  await runInDurableObject(watch(), (_, { storage }) => { storage.kv.delete('census'); });

  const { env: slow, asked } = spied(), broken = { ...slow, COPIES: short(slow.COPIES), FILES: short(slow.FILES) }, after: string[] = [];
  let runs = 0;
  for (; runs < 60 && !told.length; runs++) {
    // Each run is cut at its third or fourth question to a bucket, in the middle of a page.
    let left = 3 + (runs % 2);
    const cut = (bucket: R2Bucket): R2Bucket => new Proxy(bucket, { get: (of, method: keyof R2Bucket) => (...given: unknown[]) => {
      if (method === 'list' && left === 3 + (runs % 2)) after.push((given[0] as R2ListOptions).startAfter ?? '');
      if (left-- <= 0) throw new Error('the network fell');
      return (Reflect.get(of, method) as (...g: unknown[]) => unknown)(...given);
    } });
    // The last runs are not cut: a page that needs more questions than that would never end.
    await step(runs % 3 === 2 ? broken : { ...broken, COPIES: cut(broken.COPIES), FILES: cut(broken.FILES) }).catch(() => undefined);
  }
  expect(runs).toBeGreaterThan(3);
  expect(after.filter((one) => !one)).toHaveLength(1);
  expect(asked.length).toBeGreaterThan(20);
  expect(sorted(told[0]!.rows)).toEqual(sorted(expected));
});

it('finds the purpose of a file behind a thousand marks', async () => {
  const many = `holds/${key(1)}/`;
  for (let i = 0; i < 1100; i += 100) await Promise.all(Array.from({ length: 100 }, (_, n) => env.FILES.put(`${many}p_${String(i + n).padStart(6, '0')}.letter`, '')));
  await walk(spied().env);
  expect(sorted(told[0]!.rows).filter((line) => line.startsWith('files posts') || line.startsWith('files letters'))).toEqual(['files letters other 1 11', 'files letters txt 1 12', 'files posts png 1 5000', 'files posts txt 1 9000']);
}, 60_000);

it('counts a file that nobody can read under a type that says so', async () => {
  const get = (one: string, how: R2GetOptions) => { if (one === key(0)) throw new Error('the bucket is silent'); return env.FILES.get(one, how); };
  const FILES_ = new Proxy(env.FILES, { get: (of, method: keyof R2Bucket) => (method === 'get' ? get : (Reflect.get(of, method) as (...g: unknown[]) => unknown).bind(of)) });
  await walk(spied({ FILES: FILES_ }).env);
  expect(sorted(told[0]!.rows)).toContain('files posts unread 1 5000');
});

it('does nothing without a listener, and nothing more in the same night', async () => {
  const none = spied({ TELEMETRY: undefined } as unknown as Partial<Env>);
  expect(await step(none.env)).toBeNull();
  expect([none.asked, await place()]).toEqual([[], undefined]);
  await walk(spied().env);
  const again = spied();
  expect(await step(again.env)).toBeNull();
  expect([again.asked, told.length]).toEqual([[], 1]);
});

it('waits until the copies of the night are made', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-01-05T10:01:00Z') });
  await walk(spied().env);
  vi.setSystemTime(Date.parse('2027-01-06T09:59:00Z'));
  const early = spied();
  expect(await step(early.env)).toBeNull();
  expect([early.asked, told.length]).toEqual([[], 1]);
  vi.setSystemTime(Date.parse('2027-01-06T10:01:00Z'));
  await walk(spied().env);
  expect(told.map(({ day }) => day)).toEqual(['2027-01-05', '2027-01-06']);
});

it('keeps its sums when the listener is silent, and the alerts are written first', async () => {
  await runInDurableObject(watch(), (_, { storage }) => { storage.kv.put('began', Date.now() - 4 * DAY); });
  const before = Date.now(), silent = { night: () => Promise.reject(new Error('silent')) } as unknown as NonNullable<Env['TELEMETRY']>, next = await look({ TELEMETRY: silent });
  expect(next! - before).toBeGreaterThan(9 * 60_000);
  expect(next! - before).toBeLessThan(12 * 60_000);
  expect((await watch().now('watch') as { what: string }[]).map((one) => one.what)).toContainEqual(expect.stringContaining('copy.Board'));
  expect((await place())?.walk?.at).toBe('tell');
  const well = spied();
  expect(await step(well.env)).toBeNull();
  expect([well.asked, told.length, told[0]!.rows.length > 10]).toEqual([[], 1, true]);
});

it('keeps no name once the buckets are read, while the listener is silent', async () => {
  await look({ TELEMETRY: { night: () => Promise.reject(new Error('silent')) } as unknown as NonNullable<Env['TELEMETRY']> });
  const kept = JSON.stringify(await place());
  expect((await place())?.walk).toMatchObject({ at: 'tell', after: '', newest: null });
  for (const name of [A, B, key(0), 'files/']) expect(kept).not.toContain(name);
});

it('leaves no name behind when nobody listens any more', async () => {
  const cut = spied({ FILES: short(env.FILES), COPIES: short(env.COPIES) });
  await runInDurableObject(watch(), (_, { storage }) => { storage.kv.put('census', { told: '2026-12-01' }); });
  await step({ ...cut.env, FILES: new Proxy(env.FILES, { get: () => () => { throw new Error('cut'); } }) } as Env).catch(() => null);
  expect((await place())?.walk).toBeDefined();
  expect(await step(spied({ TELEMETRY: undefined } as unknown as Partial<Env>).env)).toBeNull();
  expect(await place()).toEqual({ told: '2026-12-01' });
});

it('puts the second census of a day in the place of the first, and takes in no word that is not ours', async () => {
  const desk = env.TELEMETRY!, day = '2027-03-01', files = async () => (await desk.view('files', 'hour')) as TelemetryFiles;
  await desk.night(day, [{ list: 'files', place: 'posts', kind: 'png', n: 5, held: 50 }, { list: 'files', place: 'letters', kind: 'gif', n: 1, held: 1 }]);
  await desk.night(day, [{ list: 'files', place: 'posts', kind: 'png', n: 6, held: 60 }, { list: 'copies', place: 'copies', kind: 'Somebody', n: 1, held: 7 }, { list: 'objects', place: 'copies', kind: 'Person', n: 2, held: 9 }]);
  const seen = await files();
  expect([seen.night, seen.types, seen.copies]).toEqual([day, [{ name: 'png', n: 6, bytes: 60 }], [{ name: 'other', n: 1, bytes: 7 }]]);
  const good = { list: 'files', place: 'posts', kind: 'png', n: 1, held: 1 };
  for (const wrong of [{ list: 'people' }, { place: 'c-talk0001' }, { kind: 'a letter.txt' }, { n: -1 }, { n: 1.5 }, { held: '7 pages' }, { held: null }, { list: 'objects' }, { list: 'copies', place: 'copies', kind: 'a b' }])
    expect([wrong, await desk.night(day, [good, { ...good, ...wrong }] as unknown as Rows)]).toEqual([wrong, { refused: 'BAD_REQUEST', why: expect.any(String) as string }]);
  expect(await desk.night('2027-02-30', [good] as Rows)).toMatchObject({ refused: 'BAD_REQUEST' });
  expect(await files()).toEqual(seen);
});
