// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Refused } from '#hub-core/door/refusal';
import { personAt } from '../../workers/bbs/src/ask';
import { hold } from '../../workers/bbs/src/files/holds';
import { finish as finishParts } from '../../workers/bbs/src/files/parts';
import type { Upload } from '../../workers/bbs/src/shapes/files';
import { DAY, env, HOUR, member, ring, visitor, type Member } from '../kit';
import { bytes, fileOf, finish, keys, look, MIB, newId, play, png, print, put, rowsOf, send, start, storedOf, world, zip } from './play';

const PART = 5 * MIB, MINUTE = 60_000;
vi.setConfig({ testTimeout: 30_000 }); // many files, on a computer that is busy
beforeEach(() => { play(); for (const how of ['log', 'error', 'warn'] as const) vi.spyOn(console, how).mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
const later = (ms: number): void => void vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + ms });
const bytesOf = async (who: Member, up: Upload) => new Uint8Array(await (await who.fetch(up.file!.path)).arrayBuffer());
const sweep = (who: Member) => ring(personAt(env, who.num));
async function uploadOf(who: Member, id: string): Promise<string> {
  const going = await personAt(env, who.num).going(who.num, id);
  if ('refused' in going) throw new Error(going.refused);
  return going.upload!;
}
/** One visit of the end of an account to its files. */
const visitFiles = (who: Member) => runInDurableObject(personAt(env, who.num), (o) =>
  (o as unknown as { visits(): Record<string, (who: string, s: AbortSignal) => Promise<unknown>> }).visits().files!(who.num, new AbortController().signal));

describe('an upload', () => {
  it('that is cut goes on from where it stopped, and arrives the same byte for byte', async () => {
    const a = await member('Ada Lark'), id = newId(), all = zip(2 * PART + 77), { body: up } = await start(a, id, 'large.zip', all.length);
    expect(up).toMatchObject({ id, state: 'open', part: PART, have: [] });
    expect((await put(a, id, 1, all.slice(0, PART))).body.have).toEqual([1]);
    // The line breaks in the middle of the second part.
    let sent = 0;
    const half = new ReadableStream<Uint8Array>({ pull(c) { if (sent++ < 3) c.enqueue(all.slice(PART, PART + 1000)); else c.error(new Error('the line broke')); } });
    await put(a, id, 2, half).catch(() => undefined);
    expect((await finish(a, id)).body).toEqual({ error: 'CHANGED', why: 'changed' });
    const again = await start(a, id, 'large.zip', all.length);
    expect(again.body).toMatchObject({ state: 'open', have: [1] });
    const done = await send(a, 'large.zip', all, id);
    expect(done).toMatchObject({ state: 'ready', file: { id, name: 'large.zip', size: all.length, type: 'zip', print: await print(all) } });
    expect(await print(await bytesOf(a, done))).toBe(await print(all));
    expect(world.ready).toEqual([id]);
  });
  it('sent twice is one file: the start, a part and the end can each be repeated', async () => {
    const a = await member('Ada Twice'), id = newId(), all = png(), count = (await keys('files/')).length;
    await start(a, id, 'one.png', all.length);
    for (let i = 0; i < 2; i++) expect((await put(a, id, 1, all)).status).toBe(200);
    const [one, two] = await Promise.all([finish(a, id), finish(a, id)]), three = await finish(a, id), four = await start(a, id, 'one.png', all.length);
    for (const answer of [one, two, three, four]) expect(answer.body).toEqual(one.body);
    expect(one.body.state).toBe('ready');
    expect((await keys('files/')).length).toBe(count + 1);
    expect(world.ready).toEqual([id]);
    expect((await a.ask('GET /api/files')).body).toMatchObject({ used: all.length, most: 104_857_600, each: 26_214_400 });
  });
  it('whose end was cut before the note is finished by the next call', async () => {
    const a = await member('Ada Cut'), id = newId(), all = png();
    await start(a, id, 'one.png', all.length); await put(a, id, 1, all);
    const going = await personAt(env, a.num).going(a.num, id);
    if ('refused' in going) throw new Error(going.refused);
    await env.FILES.resumeMultipartUpload(going.key, going.upload!).complete([...going.parts]);
    expect((await finish(a, id)).body).toMatchObject({ state: 'ready', file: { print: await print(all) } });
  });
  it('that the bucket forgot says « changed », and starts again from its first part', async () => {
    const a = await member('Ada Forgot'), all = zip(PART + 77), part = (id: string, n: number) => put(a, id, n, all.slice((n - 1) * PART, n * PART));
    // Before the first part, between the two, and before the end.
    for (const came of [0, 1, 2]) {
      const id = newId();
      await start(a, id, 'large.zip', all.length);
      for (let n = 1; n <= came; n++) expect((await part(id, n)).body.have).toHaveLength(n);
      const going = await personAt(env, a.num).going(a.num, id);
      if ('refused' in going) throw new Error(going.refused);
      await env.FILES.resumeMultipartUpload(going.key, going.upload!).abort();
      expect(came < 2 ? await part(id, came + 1) : await finish(a, id), `after ${came}`).toMatchObject({ status: 409, body: { error: 'CHANGED', why: 'changed' } });
      expect((await start(a, id, 'large.zip', all.length)).body, `after ${came}`).toMatchObject({ state: 'open', have: [] });
      expect(await send(a, 'large.zip', all, id), `after ${came}`).toMatchObject({ state: 'ready', file: { print: await print(all) } });
    }
  });
  it('that started again takes no part of the one before it, and does not start a third time when an old part says that it was lost', async () => {
    const a = await member('Ada Late'), id = newId(), all = zip(PART + 77), at = personAt(env, a.num);
    await start(a, id, 'large.zip', all.length);
    const old = await uploadOf(a, id);
    expect(await at.forgotten(a.num, id, old)).toBe(true);
    await start(a, id, 'large.zip', all.length);
    expect((await put(a, id, 1, all.slice(0, PART))).body.have).toEqual([1]);
    expect(await at.came(a.num, id, old, 2, 'an old part')).toEqual({ refused: 'CHANGED', why: 'changed' });
    expect(await at.forgotten(a.num, id, old)).toBe(true);
    expect((await look(a, id)).body.have).toEqual([1]);
    expect(await send(a, 'large.zip', all, id)).toMatchObject({ state: 'ready', file: { print: await print(all) } });
  });
  it('whose number comes back with another size is refused, before the end and after it, and the first file stays as it was', async () => {
    const a = await member('Ada Number'), id = newId(), all = png(), other = async () => { const { status, body } = await start(a, id, 'one.png', all.length + 1); return [status, body]; };
    await start(a, id, 'one.png', all.length);
    expect(await other()).toEqual([409, { error: 'CHANGED', why: 'changed' }]);
    const up = await send(a, 'one.png', all, id);
    expect(await other()).toEqual([409, { error: 'CHANGED', why: 'changed' }]);
    expect([(await look(a, id)).body, await bytesOf(a, up)]).toEqual([up, all]);
  });
  it('takes no part of another length, and no part beyond the last', async () => {
    const a = await member('Ada Part'), id = newId();
    await start(a, id, 'one.zip', PART + 10);
    for (const [n, size] of [[1, 10], [2, 11], [3, 10]] as const) expect((await put(a, id, n, zip(size))).body).toEqual({ error: 'BAD_REQUEST', why: 'part' });
    expect((await look(a, id)).body.have).toEqual([]);
  });
  it('of another member does not exist, and nobody sends without an account', async () => {
    const a = await member('Ada Own'), b = await member('Bo Other'), s = await member('Cy Shut', { standing: 'suspended' }), id = newId(), all = png();
    await start(a, id, 'one.png', all.length);
    const tried = [await look(b, id), await finish(b, id), await b.ask('DELETE /api/files/:id', { id }), await put(b, id, 1, all)];
    for (const answer of tried) expect([answer.status, answer.body]).toEqual([404, { error: 'NOT_FOUND' }]);
    expect((await start(visitor, newId(), 'one.png', 9)).status).toBe(401);
    expect((await start(s, newId(), 'one.png', 9)).status).toBe(403);
    expect((await put(visitor, id, 1, all)).status).toBe(401);
    expect((await look(a, id)).body.have).toEqual([]);
  });
  it('with the id of somebody else is a file of its own, and neither one touches the other', async () => {
    const a = await member('Ada Same'), b = await member('Bo Same'), id = newId(), hers = png('hers'), his = png('his, longer');
    const one = await send(a, 'x.png', hers, id), two = await send(b, 'x.png', his, id);
    await b.ask('DELETE /api/files/:id', { id }); await sweep(b);
    expect(await bytesOf(a, one)).toEqual(hers);
    expect((await b.fetch(two.file!.path)).status).toBe(404);
  });
});

describe('what is refused', () => {
  it('a file dressed as another, by its bytes, and nothing of it stays', async () => {
    const a = await member('Ada Dress'), before = await keys('files/');
    const html = bytes('<!DOCTYPE html><html><script>1</script></html>'), svg = bytes('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
    const dressed = [['photo.png', html], ['photo.png', svg], ['page.html', html], ['drawing.svg', svg], ['notes.txt', html],
      ['photo.jpg', bytes('MZ\x90\0 a program')], ['x.pdf', bytes('%!PS not a pdf')], ['cut.png', png().slice(0, 6)]] as const;
    for (const [name, all] of dressed) {
      const id = newId(), up = await send(a, name, all, id);
      expect([name, up.state, up.why, up.file]).toEqual([name, 'refused', 'type', undefined]);
      expect((await finish(a, id)).body.why).toBe('type');
      expect((await storedOf(a, id)).files).toEqual([]);
    }
    await sweep(a);
    expect(await keys('files/')).toEqual(before);
    expect((await a.ask('GET /api/files')).body.used).toBe(0);
    // Two were refused by their name alone. A letter that waits for one of the others hears that it will not come.
    expect(world.ready).toHaveLength(6);
  });
  it('a picture named as another kind of picture is kept under its true name', async () => {
    expect((await fileOf(await member('Ada Jpeg'), 'sea.png', bytes([0xff, 0xd8, 0xff, 0xe0], 'JFIF'))).name).toBe('sea.jpg');
  });
  it('a file above 25 MB, an empty one, and what passes the 100 MB of a member', async () => {
    const a = await member('Ada Full'), most = 26_214_400;
    expect((await start(a, newId(), 'big.zip', most + 1)).body).toMatchObject({ state: 'refused', why: 'size' });
    expect((await start(a, newId(), 'none.txt', 0)).body).toEqual({ error: 'BAD_REQUEST', why: 'empty' });
    const four = [newId(), newId(), newId(), newId()];
    for (const id of four) expect((await start(a, id, 'big.zip', most)).body.state).toBe('open');
    const fifth = newId();
    expect((await start(a, fifth, 'one.txt', 1)).body).toMatchObject({ state: 'refused', why: 'room' });
    await a.ask('DELETE /api/files/:id', { id: four[0]! });
    expect((await start(a, fifth, 'one.txt', 1)).body.state).toBe('open');
  });
  it('uploads that never received anything give their room to another file after ten minutes, the oldest first', async () => {
    const a = await member('Ada Closed'), most = 26_214_400, small = () => start(a, newId(), 'one.png', 1000), films = [newId(), newId(), newId(), newId()];
    for (const id of films) { await start(a, id, 'film.mp4', most); later(1000); }
    expect((await small()).body).toMatchObject({ state: 'refused', why: 'room' });
    later(9 * MINUTE);
    // The oldest one goes on: its part is noted, and a slow line that says it is alive counts too.
    await personAt(env, a.num).came(a.num, films[0]!, await uploadOf(a, films[0]!), 1, 'etag');
    await personAt(env, a.num).heard(a.num, films[1]!);
    later(2 * MINUTE);
    expect((await small()).body.state).toBe('open');
    expect(await Promise.all(films.map(async (id) => (await look(a, id)).status))).toEqual([200, 200, 404, 200]);
    // The page that comes back starts it again from its first part, and the next one that is silent makes room. The two that go on stay, whatever comes.
    expect((await start(a, films[2]!, 'film.mp4', most)).body).toMatchObject({ state: 'open', have: [] });
    expect((await start(a, films[3]!, 'film.mp4', most)).body).toMatchObject({ state: 'refused', why: 'room' });
    expect(await Promise.all(films.map(async (id) => (await look(a, id)).status))).toEqual([200, 200, 200, 404]);
  });
  it('an upload that never received a part ends after an hour, and one that did goes on for a week', async () => {
    const a = await member('Ada Hour'), none = newId(), some = newId(), slow = newId(), before = await keys('files/');
    for (const id of [none, some, slow]) await start(a, id, 'film.mp4', 12 * MIB);
    await put(a, some, 1, zip(PART));
    later(50 * MINUTE); await personAt(env, a.num).heard(a.num, slow);
    later(11 * MINUTE); await sweep(a);
    expect([await rowsOf(a), (await a.ask('GET /api/files')).body.used]).toEqual([expect.arrayContaining([{ id: some, state: 'open' }, { id: slow, state: 'open' }]), 24 * MIB]);
    expect(await rowsOf(a)).toHaveLength(2);
    later(HOUR); await sweep(a);
    expect(await rowsOf(a)).toEqual([{ id: some, state: 'open' }]);
    later(6 * DAY); await sweep(a);
    expect((await look(a, some)).body).toMatchObject({ state: 'open', have: [1] });
    later(DAY); await sweep(a);
    expect([await rowsOf(a), await keys('files/')]).toEqual([[], before]);
  });
  it('two uploads that start together cannot both take the last place', async () => {
    const a = await member('Ada Race'), most = 26_214_400;
    for (let i = 0; i < 3; i++) await start(a, newId(), 'big.zip', most);
    const both = await Promise.all([start(a, newId(), 'x.zip', most), start(a, newId(), 'y.zip', most)]);
    expect(both.map((x) => x.body.state).sort()).toEqual(['open', 'refused']);
  });
});

describe('what leaves', () => {
  it('an upload that nobody used, after 7 days, and one that a draft or a letter has stays', async () => {
    const a = await member('Ada Week'), [idle, drafted, sent, open] = [newId(), newId(), newId(), newId()];
    for (const id of [idle, drafted, sent]) await send(a, 'x.png', png(id), id);
    await start(a, open, 'late.zip', PART + 100); await put(a, open, 1, zip(PART));
    world.drafts.add(drafted);
    const { files } = await storedOf(a, sent);
    await hold(env.FILES, files, `${a.num}.letter-1`);
    later(6 * DAY); await sweep(a);
    expect(await rowsOf(a)).toHaveLength(4);
    vi.useRealTimers(); later(7 * DAY + 1000); await sweep(a);
    expect((await rowsOf(a)).map((r) => r.id).sort()).toEqual([drafted, sent].sort());
    expect((await storedOf(a, idle)).files).toEqual([]);
    expect(await env.FILES.head(files[0]!.key)).not.toBe(null);
  });
  it('what only somebody else still has no longer counts, and they keep it', async () => {
    const a = await member('Ada Gone'), up = await send(a, 'x.png', png()), { files } = await storedOf(a, up.id);
    await hold(env.FILES, files, 'p_somebody.letter-1');
    later(7 * DAY + 1000); await sweep(a);
    expect((await a.ask('GET /api/files')).body.used).toBe(0);
    expect(await env.FILES.head(files[0]!.key)).not.toBe(null);
  });
  it('a file that the member takes away, once no draft names it', async () => {
    const a = await member('Ada Drop'), up = await send(a, 'x.png', png()), { files } = await storedOf(a, up.id);
    world.drafts.add(up.id);
    expect((await a.ask('DELETE /api/files/:id', { id: up.id })).body).toEqual({ ok: true });
    await sweep(a);
    expect((await storedOf(a, up.id)).files).toHaveLength(1);
    world.drafts.clear(); later(3_700_000); await sweep(a);
    expect([await env.FILES.head(files[0]!.key), await rowsOf(a)]).toEqual([null, []]);
  });
  it('everything at the end of the account, and what a letter of somebody else has stays', async () => {
    const a = await member('Ada Leaves'), mine = await send(a, 'x.png', png('mine')), given = await send(a, 'y.png', png('given')), open = newId();
    await start(a, open, 'z.zip', 100);
    const { files: [own, theirs] } = await storedOf(a, mine.id, given.id);
    await hold(env.FILES, [theirs!], 'p_somebody.letter-1');
    expect(await visitFiles(a)).toEqual({ gone: 3, more: false });
    expect(await visitFiles(a)).toEqual({ gone: 0, more: false });
    expect([await env.FILES.head(own!.key), (await env.FILES.head(theirs!.key))?.key]).toEqual([null, theirs!.key]);
    expect((await keys('holds/')).filter((k) => k.includes(a.num))).toEqual([]);
  });
  it('the bytes of an upload that ends while the account does', async () => {
    const a = await member('Ada Between'), id = newId(), all = png(), before = await keys('files/');
    await start(a, id, 'x.png', all.length); await put(a, id, 1, all);
    const going = await personAt(env, a.num).going(a.num, id);
    if ('refused' in going) throw new Error(going.refused);
    const judged = vi.spyOn((await import('../../workers/bbs/src/index')).Person.prototype, 'judged');
    // The member stops it just before the note is written.
    judged.mockImplementation(async function (this: { drop(num: string, id: string): unknown }, num: string, one: string) { this.drop(num, one); return { refused: 'NOT_FOUND' as const }; });
    expect((await finish(a, id)).status).toBe(404);
    expect(await keys('files/')).toEqual(before);
  });
  it('the bytes that land after the end, whatever word stopped them, and nothing of a member who only signed out', async () => {
    const a = await member('Ada Race'), id = newId(), all = png(), before = await keys('files/'), out = async () => { throw new Refused('SIGN_IN'); };
    await start(a, id, 'x.png', all.length); await put(a, id, 1, all);
    // Signed out in the middle: the upload is still theirs, and the next call finishes it.
    await expect(finishParts(env, a.num, id, out)).rejects.toMatchObject({ word: 'SIGN_IN' });
    expect((await finish(a, id)).body.state).toBe('ready');
    const other = newId();
    await start(a, other, 'y.png', all.length); await put(a, other, 1, all);
    const going = await personAt(env, a.num).going(a.num, other);
    if ('refused' in going) throw new Error(going.refused);
    // The account ends while the bucket makes one file of the parts: the visit has passed, and then the file is there.
    await expect(finishParts(env, a.num, other, async () => { await visitFiles(a); await env.FILES.put(going.key, all); return out(); })).rejects.toMatchObject({ word: 'SIGN_IN' });
    expect(await keys('files/')).toEqual(before);
  });
  it('what lands after the first visit of an end is found by the second one', async () => {
    const a = await member('Ada Second'), id = newId(), all = png();
    await start(a, id, 'x.png', all.length); await put(a, id, 1, all);
    const going = await personAt(env, a.num).going(a.num, id);
    if ('refused' in going) throw new Error(going.refused);
    expect(await visitFiles(a)).toEqual({ gone: 1, more: false });
    // The Worker that asked was cut, so nobody cleans behind it. The object is empty by then: only the bucket remembers.
    await env.FILES.put(going.key, all);
    expect(await visitFiles(a)).toEqual({ gone: 0, more: false });
    later(DAY);
    expect([await visitFiles(a), await env.FILES.head(going.key), (await keys('late/')).filter((k) => k.includes(a.num))]).toEqual([{ gone: 1, more: false }, null, []]);
    expect(await visitFiles(a)).toEqual({ gone: 0, more: false });
  });
  it('gives each file to the copy of the account', async () => {
    const a = await member('Ada Copy'), up = await send(a, 'x.png', png());
    const part = await runInDurableObject(personAt(env, a.num), (o) => (o as unknown as { parts(): Record<string, (n: string | null) => Promise<unknown>> }).parts().files!(null));
    // The layer of the copy puts each file beside its row.
    expect(part).toMatchObject({ rows: [{ kind: 'file', value: { id: up.id, name: 'x.png', type: 'png' }, files: [{ id: up.id }] }], next: null });
  });
});
