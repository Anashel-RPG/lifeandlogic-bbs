// follows: proof, queue, need
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alarmNow, cut, holdAfter, holdClock, letGo } from '#hub-core/check/cut';
import type { Part, Stored } from '../../workers/bbs/src/inside';
import { Conference, Person, Room } from '../../workers/bbs/src/index';
import { Person as Own } from '../../workers/bbs/src/leave/person';
import { personAt } from '../../workers/bbs/src/ask';
import { headSize, pathFor } from '../../workers/bbs/src/leave/zip';
import { DAY, env, HOUR, member, visitor, type Member } from '../kit';
import { home, inside, listOf, quiet, ringUntil, textOf, traced, unzip } from './play';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 }); // many rings, on a computer that is busy
beforeEach(() => { holdClock(); quiet(); });
afterEach(letGo);

type Parts = Record<string, (next: string | null) => Promise<Part>>;
/** The layers are played: the member's own object gives these parts and no other. The posts, the lines and the reports still come from their own objects. */
const played = (parts: Parts): void => {
  const real = Object.getPrototypeOf(Own.prototype) as { parts: () => Parts };
  vi.spyOn(real, 'parts').mockReturnValue({ files: async () => page([]), profile: async () => page([]), ...parts });
};
const page = (rows: Part['rows'], next: string | null = null, files: readonly Stored[] = []): Part => ({ rows, files, next });
const file = async (id: string, name: string, bytes: string | Uint8Array): Promise<Stored> => {
  const key = `files/${id}`;
  await env.FILES.put(key, bytes);
  return { id, key, name, size: bytes.length, type: 'png', print: '' };
};
const state = async (who: Member) => (await who.ask('GET /api/export')).body;
async function ready(who: Member) { await ringUntil(who.num, async () => (await state(who)).state !== 'making'); return state(who); }
const under = async (num: string): Promise<string[]> => (await env.FILES.list({ prefix: `exports/${num}/` })).objects.map((o) => o.key);
const downloaded = async (who: Member, path: string): Promise<Uint8Array> => new Uint8Array(await (await who.fetch(path)).arrayBuffer());

describe('the copy of an account', () => {
  it('is one ZIP that a person and a program read, with each file as it was', async () => {
    const a = await member('Ada Harbour'), picture = await file('f-1', 'boat.png', new Uint8Array([137, 80, 78, 71, 0, 255]));
    played({
      letters: async (next) => (next === null
        ? page([{ kind: 'letter', value: { id: 'l1', subject: 'Hello <b>', from: { id: 'x', name: 'Bo' }, to: [{ kind: 'person', id: a.num, name: 'Ada' }],
          body: '<script>alert(1)</script> & more', at: Date.now(), attached: [{ id: 'f-1', path: '/files/mail/l1/f-1' }] }, files: [picture] }], '1')
        : page([{ kind: 'letter', value: { id: 'l2', subject: 'Second', body: 'the second page', at: Date.now(), attached: [] } }])),
      drafts: async () => page([]),
    });
    expect((await state(a)).state).toBe('none');
    expect((await a.ask('POST /api/export')).body).toMatchObject({ state: 'making', path: null });
    const done = await ready(a);
    expect(done).toMatchObject({ state: 'ready', path: expect.stringMatching(/^\/files\/export\/[a-f0-9-]{36}$/) });
    const answer = await a.fetch(done.path!), bytes = new Uint8Array(await answer.arrayBuffer()), files = unzip(bytes);
    expect([Number(answer.headers.get('content-length')), bytes.length]).toEqual([done.size, done.size]);
    expect(['cache-control', 'content-security-policy', 'content-disposition', 'x-content-type-options'].map((name) => answer.headers.get(name))).toEqual([
      expect.stringContaining('no-store'), expect.stringMatching(/^sandbox;/), expect.stringMatching(/^attachment; filename="[a-z-]+\d{4}-\d\d-\d\d\.zip"/), 'nosniff']);
    expect([...files.keys()]).toEqual(['index.html', 'data.json', 'files/0001 boat.png']);
    expect([...files.get('files/0001 boat.png')!]).toEqual([137, 80, 78, 71, 0, 255]);
    const data = JSON.parse(textOf(files, 'data.json')) as Record<string, { value: { id: string; attached: { path: string }[] } }[]>;
    expect(data.letters!.map((r) => r.value.id)).toEqual(['l1', 'l2']);
    expect(data.letters![0]!.value.attached[0]!.path).toBe('files/0001 boat.png');
    expect([data.drafts, data.posts, data.talk]).toEqual([[], [], []]);
    const html = textOf(files, 'index.html');
    expect(html).not.toContain('<script');
    expect(html).toContain('&#60;script&#62;alert(1)&#60;/script&#62; &#38; more');
    expect(html).toContain('href="files/0001%20boat.png"');
    expect(html).toContain('the second page');
  });

  it('is one ZIP whose long page has several pieces', async () => {
    const a = await member('Ada Long'), long = 'word '.repeat(120_000);
    played({ letters: async (next) => { const n = Number(next ?? 0);
      return page([{ kind: 'letter', value: { id: `l${n}`, subject: `Letter ${n}`, body: long, at: Date.now(), attached: [] } }], n < 5 ? String(n + 1) : null); } });
    await a.ask('POST /api/export');
    const files = unzip(await downloaded(a, (await ready(a)).path!));
    expect((await under(a.num)).length).toBeGreaterThan(7);
    expect((JSON.parse(textOf(files, 'data.json')) as { letters: unknown[] }).letters).toHaveLength(6);
  });

  it('gives each letter and each post its own file, when two members chose the same number for theirs, or a word that a program could trip on', async () => {
    const a = await member('Ada Same'), said: [name: string, id: string][] = [['l1', 'same'], ['l2', 'same'], ['l3', 'priority'], ['l4', 'constructor'], ['l5', '__proto__'], ['l6', 'subject']];
    const stored = new Map(await Promise.all([...said, ['p1', 'same'] as const, ['p2', 'priority'] as const].map(async ([name, id]) =>
      [name, { ...await file(`k-${name}`, 'contract.png', `the file of ${name}`), id }] as const)));
    const letter = ([name, id]: readonly [string, string]) => ({ kind: 'letter', files: [stored.get(name)!],
      value: { id: name, subject: `Letter ${name}`, body: '', at: Date.now(), priority: 'normal', attached: [{ id, name: 'contract.png', path: `/files/mail/${name}/${id}` }] } });
    played({ letters: async () => page([...said.map(letter),
      { kind: 'letter', value: { id: 'l7', subject: 'Letter l7', body: 'same priority constructor', at: Date.now(), priority: 'normal', attached: [] } }]) });
    vi.spyOn(Conference.prototype, 'copyFor').mockReturnValue(page(['p1',
      'p2'].map((name) => ({ kind: 'post', files: [stored.get(name)!], value: { conference: 'c-aaaa', name: 'Harbour', subject: `Post ${name}`, body: '' } }))));
    await traced(a.num, ['conference', 'c-aaaa']);
    await a.ask('POST /api/export');
    const zip = unzip(await downloaded(a, (await ready(a)).path!)), html = textOf(zip, 'index.html');
    const data = JSON.parse(textOf(zip, 'data.json')) as Record<'letters' | 'posts', { value: { attached?: { path: string }[] }; files?: string[] }[]> & { attached: { path: string }[] };
    const names = [...said.map(([name]) => name), 'l7'], words = (paths: readonly string[] = []): string[] => paths.map((path) => textOf(zip, path));
    expect(data.letters.map((r) => words(r.value.attached!.map((f) => f.path)))).toEqual(names.map((name) => (name === 'l7' ? [] : [`the file of ${name}`])));
    expect([...data.letters, ...data.posts].map((r) => words(r.files))).toEqual([...names, 'p1', 'p2'].map((name) => (name === 'l7' ? [] : [`the file of ${name}`])));
    const shown = html.split('<article>').slice(1).map((one) => [/(?:Letter|Post) (\w\d)/.exec(one)![1], words([...one.matchAll(/href="([^"#]+)"/g)].map((m) => decodeURIComponent(m[1]!)))]);
    expect(shown).toEqual([...names, 'p1', 'p2'].map((name) => [name, name === 'l7' ? [] : [`the file of ${name}`]]));
    expect(new Set(data.attached.map((f) => f.path)).size).toBe(8);
  });

  it('writes a hundred long letters as they come, and never holds two pages of them', async () => {
    const a = await member('Ada Hundred'), long = `\u2019${'x'.repeat(199_999)}`,
      rows = Array.from({ length: 100 }, (_, i) => ({ kind: 'letter', value: { id: `l${i}`, subject: `Letter ${i}`, body: long, at: Date.now() } }));
    played({ letters: async () => page(rows) });
    const put = vi.spyOn(env.FILES, 'put');
    await a.ask('POST /api/export');
    const done = await ready(a), sizes = put.mock.calls.filter(([key]) => key.startsWith('exports/')).map(([, bytes]) => (bytes as Uint8Array).length);
    expect(sizes.length).toBeGreaterThan(30);
    expect(Math.max(...sizes)).toBeLessThan(1_500_000);
    expect((JSON.parse(textOf(unzip(await downloaded(a, done.path!)), 'data.json')) as { letters: { value: { id: string } }[] }).letters.map((r) => r.value.id)).toEqual(rows.map((r) => r.value.id));
  });

  it('goes past 4 GB: 200 films of 25 MB in one ZIP, whose download says its whole length', async () => {
    // The films were never made. The rows say their sizes, as after the step of the files.
    const a = await member('Ada Films'), films = Array.from({ length: 200 }, (_, i) => ({ path: pathFor(i + 1, 'film.mp4'), size: 26_214_400, crc: i + 1 }));
    played({});
    await a.ask('POST /api/export');
    await inside(a.num, ({ sql, kv }) => {
      const piece = (spot: number, size: number): unknown => sql.exec('INSERT INTO copy_pieces (spot, key, size) VALUES (?, ?, ?)', spot, `exports/${a.num}/x/${spot}`, size);
      films.forEach(({ path, size, crc }, i) => {
        sql.exec("INSERT INTO copy_files (id, key, name, type, print, size, crc) VALUES (?, ?, 'film.mp4', 'mp4', '', ?, ?)", `f${i}`, `files/f${i}`, size, crc);
        piece(3_000_000_001 + i, size + headSize({ path, size, crc }));
      });
      piece(1_000_000_001, 10); piece(2_000_000_001, 20);
      kv.put('copy', { ...kv.get<object>('copy'), step: 'tail', html: { size: 10, crc: 0, pieces: 1 }, json: { size: 20, crc: 0, pieces: 1 } });
    });
    const done = await ready(a), keys = (await under(a.num)).filter((key) => /\/9\d{9}$/.test(key)).sort(),
      end = await Promise.all(keys.map(async (key) => new Uint8Array(await (await env.FILES.get(key))!.arrayBuffer())));
    const list = new Uint8Array(await new Blob(end).arrayBuffer()), { rows, large } = listOf(list, done.size! - list.length);
    expect([done.size! > 200 * 26_214_400, large]).toEqual([true, true]);
    expect(rows.slice(2).map(({ path, size, crc }) => ({ path, size, crc }))).toEqual(films);
    for (const [i, one] of rows.entries()) if (i) expect(one.at).toBe(rows[i - 1]!.at + headSize(rows[i - 1]!) + rows[i - 1]!.size);
    expect((await a.fetch(done.path!, { method: 'HEAD' })).headers.get('content-length')).toBe(String(done.size));
  });

  it('is made again by itself an hour after somebody whom it names has left: once for two ends, with its last day, no second letter, and the old one leaves the bucket', async () => {
    const a = await member('Ada Friend'), b = await member('Bo Leaves'), c = await member('Cy Leaves'),
      sent = vi.spyOn(Person.prototype as unknown as { letter: () => Promise<string> }, 'letter').mockResolvedValue('sent');
    const names = [b.name, c.name];
    let made = 0;
    played({ letters: async () => { made++; return page(names.map((name, i) =>
      ({ kind: 'letter', value: { id: `l${i}`, subject: 'Hello', from: { id: null, name }, body: '', at: Date.now() } }))); } });
    await traced(a.num, ['person', b.num], ['person', c.num]);
    await a.ask('POST /api/export');
    const first = await ready(a);
    await ringUntil(a.num, () => Promise.resolve(sent.mock.calls.length === 1));
    vi.setSystemTime(Date.now() + 2 * HOUR);
    for (const [i, who] of [b, c].entries()) { names[i] = 'Former member'; expect(await personAt(env, a.num).forget(a.num, who.num)).toMatchObject({ gone: 1 }); }
    // The second visit finds nothing, so it asks for nothing.
    const asked = Date.now(), states = new Set<string>();
    expect(await state(a)).toEqual(first);
    await ringUntil(a.num, async () => { const now = await state(a); states.add(now.state); return now.state === 'ready' && now.path !== first.path; });
    const again = await state(a), html = textOf(unzip(await downloaded(a, again.path!)), 'index.html');
    expect([again.until, [...states].filter((one) => !['making', 'ready'].includes(one)), made]).toEqual([first.until, [], 2]);
    expect(Date.now() - asked).toBeGreaterThanOrEqual(HOUR);
    expect(Date.now() - asked).toBeLessThan(HOUR + 10 * 60_000);
    expect([html.includes('Former member'), html.includes(b.name), html.includes(c.name)]).toEqual([true, false, false]);
    expect((await a.fetch(first.path!)).status).toBe(404);
    expect((await under(a.num)).filter((key) => !key.includes(again.path!.split('/').at(-1)!))).toEqual([]);
    expect(await personAt(env, a.num).forget(a.num, b.num)).toMatchObject({ gone: 0 });
    await ringUntil(a.num, async () => (await state(a)).state === 'none');
    expect([made, sent.mock.calls.length, Date.now() >= first.until!, await under(a.num)]).toEqual([2, 1, true, []]);
  });

  it('is made again when somebody leaves while it is being made', async () => {
    const a = await member('Ada Midway'), b = await member('Bo Midway');
    let name = b.name, made = 0;
    const post = Person.prototype as unknown as { letter: () => Promise<string> };
    vi.spyOn(post, 'letter').mockResolvedValue('sent');
    played({ letters: async (next) => {
      if (next === null) { made++; return page([{ kind: 'letter', value: { id: 'l1', subject: name, body: '' } }], '1'); }
      if (made === 1) { name = 'Former member'; await traced(a.num, ['person', b.num]); await inside(a.num, (_, person) => { person.forget(a.num, b.num); }); }
      return page([]);
    } });
    await a.ask('POST /api/export');
    await ringUntil(a.num, async () => made === 2 && (await state(a)).state === 'ready');
    expect(textOf(unzip(await downloaded(a, (await state(a)).path!)), 'data.json')).not.toContain(b.name);
  });

  it('is opened by its owner alone, signed in for less than 12 hours', async () => {
    const a = await member('Ada Owner'), b = await member('Bo Other');
    played({ account: async () => page([]) });
    await a.ask('POST /api/export');
    const { path } = await ready(a);
    expect((await b.fetch(path!)).status).toBe(404);
    expect((await visitor.fetch(path!)).status).toBe(401);
    expect((await a.fetch(`/files/export/${crypto.randomUUID()}`)).status).toBe(404);
    expect((await a.fetch(path!, { method: 'HEAD' })).status).toBe(200);
    vi.setSystemTime(Date.now() + 12 * HOUR);
    const old = await a.fetch(path!);
    expect([old.status, await old.json()]).toEqual([403, { error: 'CLOSED', why: 'recent' }]);
  });

  it('ends when something that its owner wrote is sealed for the law, and one in the making begins again', async () => {
    const a = await member('Ada Sealed'), seal = () => personAt(env, a.num).sealed(a.num), made = () => inside(a.num, (s) => s.kv.get<{ id: string; state: string }>('copy')!);
    played({ account: async () => page([]) });
    expect([await seal(), (await state(a)).state]).toEqual([true, 'none']);
    await a.ask('POST /api/export');
    const { path } = await ready(a);
    await seal();
    expect([(await state(a)).state, (await a.fetch(path!)).status]).toEqual(['none', 404]);
    await a.ask('POST /api/export');
    const before = await made();
    await seal();
    const after = await made();
    expect([before.state, after.state, after.id === before.id]).toEqual(['making', 'making', false]);
    expect((await ready(a)).state).toBe('ready');
  });

  it('is made once for two requests, and a suspended member has it too', async () => {
    const a = await member('Ada Twice', { standing: 'suspended', why: 'spam', until: null });
    played({ account: async () => page([]) });
    await a.ask('POST /api/export');
    const { id } = await inside(a.num, (s) => s.kv.get<{ id: string }>('copy')!);
    await a.ask('POST /api/export');
    const one = await ready(a), again = (await a.ask('POST /api/export')).body;
    expect([one.path, again.path]).toEqual([`/files/export/${id}`, one.path]);
    expect((await a.fetch(one.path!)).status).toBe(200);
  });

  it('goes on after a stop in the middle, and gives the same file as if nothing had happened', async () => {
    const a = await member('Ada Stopped'), files = await Promise.all([1, 2, 3].map((n) => file(`s-${n}`, `s${n}.png`, new Uint8Array(3_500_000).fill(n))));
    played({ files: async () => page(files.map(({ id, name }) => ({ kind: 'file', value: { id, name } })), null, files) });
    await a.ask('POST /api/export');
    const answer = holdAfter(env.FILES, 'put');
    await cut(alarmNow<Person>(home(a.num)), answer.holding);
    answer.release(); vi.restoreAllMocks(); quiet();
    played({ files: async () => page(files.map(({ id, name }) => ({ kind: 'file', value: { id, name } })), null, files) });
    const done = await ready(a), zip = unzip(await downloaded(a, done.path!));
    expect([...zip.keys()]).toEqual(['index.html', 'data.json', 'files/0001 s1.png', 'files/0002 s2.png', 'files/0003 s3.png']);
    expect([1, 2, 3].map((n) => new Set(zip.get(`files/000${n} s${n}.png`)))).toEqual([new Set([1]), new Set([2]), new Set([3])]);
  });

  it('names a file that left while the copy was being made, and goes on', async () => {
    const a = await member('Ada Missing'), kept = await file('m-1', 'kept.png', 'kept'), lost = await file('m-2', 'lost.png', 'lost');
    played({ files: async () => page([], null, [lost, kept]) });
    await env.FILES.delete(lost.key);
    await a.ask('POST /api/export');
    const zip = unzip(await downloaded(a, (await ready(a)).path!));
    expect([...zip.keys()]).toEqual(['index.html', 'data.json', 'files/0002 kept.png']);
    expect(textOf(zip, 'index.html')).toContain('lost.png');
  });

  it('takes from the conferences and the rooms what this member wrote there, a page at a time, and passes over those that are gone', async () => {
    const a = await member('Ada Writer'), asked: string[] = [];
    played({});
    vi.spyOn(Conference.prototype, 'copyFor').mockImplementation((id, who, next) => {
      asked.push(`${id} ${next}`);
      expect(who).toBe(a.num);
      if (id === 'c-gone') return { refused: 'NOT_FOUND' };
      return page([{ kind: 'post', value: { conference: id, name: 'Harbour', subject: `${id} ${next}`, body: '' } }], id === 'c-aaaa' && next === null ? 'p 2' : null);
    });
    vi.spyOn(Room.prototype, 'copyFor').mockReturnValue(page([{ kind: 'line', value: { text: 'said here', name: 'The bar' } }]));
    await traced(a.num, ['conference', 'c-aaaa'], ['conference', 'c-gone'], ['conference', 'c-zzzz'], ['room', 'r-aaaa']);
    await a.ask('POST /api/export');
    const data = JSON.parse(textOf(unzip(await downloaded(a, (await ready(a)).path!)), 'data.json')) as Record<string, { value: { subject: string; text: string } }[]>;
    expect(asked).toEqual(['c-aaaa null', 'c-aaaa p 2', 'c-gone null', 'c-zzzz null']);
    expect(data.posts!.map((r) => r.value.subject)).toEqual(['c-aaaa null', 'c-aaaa p 2', 'c-zzzz null']);
    expect(data.talk!.map((r) => r.value.text)).toEqual(['said here']);
  });

  it('says that it failed after an hour of a silent neighbour, and leaves nothing behind', async () => {
    const a = await member('Ada Silent');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    played({ letters: () => Promise.reject(new Error('silent')) });
    await a.ask('POST /api/export');
    const from = Date.now();
    expect((await ready(a)).state).toBe('failed');
    expect(Date.now() - from).toBeGreaterThanOrEqual(HOUR);
    await ringUntil(a.num, async () => (await under(a.num)).length === 0);
    expect((await state(a)).state).toBe('failed');
    played({ letters: async () => page([]) });
    await a.ask('POST /api/export');
    expect((await ready(a)).state).toBe('ready');
  });

  it('takes the hours that a large account needs, when each try goes a little further', async () => {
    const a = await member('Ada Slow');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let done = 0, turn = 0;
    // Every other try, the neighbour is silent. Every page is long, so what was written is kept.
    played({ letters: async (next) => {
      if (turn++ % 2) throw new Error('silent');
      done = Number(next ?? 0) + 1;
      vi.setSystemTime(Date.now() + 20 * 60_000);
      return page([{ kind: 'letter', value: { id: `l${done}`, body: 'word '.repeat(220_000) } }], done < 8 ? String(done) : null);
    } });
    await a.ask('POST /api/export');
    const from = Date.now();
    expect((await ready(a)).state).toBe('ready');
    expect(Date.now() - from).toBeGreaterThan(2 * HOUR);
  });

  it('ends after seven days: its pieces, its rows and its link', async () => {
    const a = await member('Ada Week');
    played({ account: async () => page([]) });
    await a.ask('POST /api/export');
    const { path, until } = await ready(a), pieces = () => personAt(env, a.num).copyPieces(a.num, path!.split('/').at(-1)!);
    expect(until! - Date.now()).toBeGreaterThan(6 * DAY);
    expect(await pieces()).toHaveProperty('pieces');
    expect((await under(a.num)).length).toBeGreaterThan(3);
    await ringUntil(a.num, async () => (await under(a.num)).length === 0);
    expect(Date.now()).toBeGreaterThanOrEqual(until!);
    expect(await inside(a.num, (s) => [s.kv.get('copy'), s.sql.exec('SELECT * FROM copy_pieces').toArray(), s.sql.exec('SELECT * FROM copy_files').toArray()])).toEqual([undefined, [], []]);
    expect(await pieces()).toMatchObject({ refused: 'NOT_FOUND' });
  });

  it('tells the member by one letter, once', async () => {
    const a = await member('Ada Letter'), post = Person.prototype as unknown as { letter: (...given: unknown[]) => Promise<string> };
    const sent = vi.spyOn(post, 'letter').mockResolvedValueOnce('later').mockResolvedValue('sent');
    played({ account: async () => page([]) });
    await a.ask('POST /api/export');
    await ready(a);
    await ringUntil(a.num, () => Promise.resolve(sent.mock.calls.length === 2));
    await alarmNow<Person>(home(a.num));
    expect(sent.mock.calls.map(([name, values, key]) => [name, (values as { name: string }).name, key])).toEqual(Array.from({ length: 2 },
      () => ['copyReady', 'Ada Letter', expect.stringMatching(/^copy:/)]));
  });
});
