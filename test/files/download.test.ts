// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt, personAt } from '../../workers/bbs/src/ask';
import { hold, letGo } from '../../workers/bbs/src/files/holds';
import { Person } from '../../workers/bbs/src/leave/person';
import { env, member, visitor, type Member } from '../kit';
import { bytes, fileOf, newId, play, png, storedOf, world, type APost } from './play';

vi.setConfig({ testTimeout: 30_000 }); // many files, on a computer that is busy
beforeEach(() => { play(); for (const how of ['log', 'error', 'warn'] as const) vi.spyOn(console, how).mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

/** A letter from one member to another, as the mail leaves it: one copy each, and one mark each. */
async function letter(from: Member, to: Member, name: string, all: Uint8Array<ArrayBuffer>): Promise<{ id: string; path: string; key: string }> {
  const id = newId(), ref = await fileOf(from, name, all), { files } = await storedOf(from, ref.id);
  for (const who of [from, to]) {
    world.letters.set(`${who.num} ${id}`, { from: { id: from.num, name: from.name }, files });
    await hold(env.FILES, files, `${who.num}.${id}`);
  }
  return { id, path: `/files/mail/${id}/${ref.id}`, key: files[0]!.key };
}

describe('the file of a letter', () => {
  it('comes whole to who has the letter, in a closed box, and its direct link gives a stranger nothing', async () => {
    const a = await member('Ada Sends'), b = await member('Bo Gets'), c = await member('Cy Stranger'), shut = await member('Di Shut', { standing: 'suspended' });
    const { path } = await letter(a, b, 'chart.png', png());
    const got = await b.fetch(path), h = got.headers;
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(png());
    const names = ['content-type', 'content-disposition', 'x-content-type-options', 'cross-origin-resource-policy', 'cache-control'];
    expect(Object.fromEntries(names.map((n) => [n, h.get(n)]))).toEqual({
      'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="chart.png"; filename*=UTF-8\'\'chart.png', 'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin', 'cache-control': 'private, no-store, no-transform',
    });
    const policy = h.get('content-security-policy')!;
    for (const rule of ['sandbox;', "default-src 'none'", "frame-ancestors 'none'"]) expect(policy).toContain(rule);
    expect(policy).not.toContain('allow-scripts');
    // Even the sender opens it by a letter that has it, and by no other number.
    expect((await a.fetch(`/files/mail/${newId()}/${path.split('/').at(-1)}`)).status).toBe(404);
    const nothing = await (await c.fetch(`/files/mail/${newId()}/${newId()}`)).text();
    for (const show of ['', '?show=1']) {
      const no = await c.fetch(path + show);
      expect([no.status, await no.text()]).toEqual([404, nothing]);
      expect((await visitor.fetch(path + show)).status).toBe(401);
      expect((await shut.fetch(path + show)).status).toBe(403);
    }
  });
  it('is « downloaded » when it is taken, and not when it is looked at, asked about, or gone on with', async () => {
    const a = await member('Ada Tells'), b = await member('Bo Takes'), { id, path } = await letter(a, b, 'chart.png', png()), file = path.split('/').at(-1);
    await b.fetch(`${path}?show=1`); await b.fetch(path, { method: 'HEAD' }); await b.fetch(path, { headers: { range: 'bytes=9-' } });
    expect(world.downloaded).toEqual([]);
    await b.fetch(path); await b.fetch(path, { headers: { range: 'bytes=0-' } });
    expect(new Set(world.downloaded)).toEqual(new Set([`${b.num} ${id} ${file}`]));
    expect(world.downloaded).toHaveLength(2); // the layer of the mail writes it once
  });
  it('plays by pieces, and only a picture, a sound or a film shows in a window', async () => {
    const a = await member('Ada Plays'), all = png('0123456789'), { path } = await letter(a, a, 'p.png', all), text = await letter(a, a, 'n.txt', bytes('Plain <b>words</b>.'));
    const some = await a.fetch(`${path}?show=1`, { headers: { range: 'bytes=2-5' } });
    const h = some.headers;
    expect([h.get('content-type'), some.status, h.get('content-range'), h.get('content-disposition')?.slice(0, 6)]).toEqual(['image/png', 206, `bytes 2-5/${all.length}`, 'inline']);
    expect(new Uint8Array(await some.arrayBuffer())).toEqual(all.slice(2, 6));
    const same = await a.fetch(path, { headers: { 'if-none-match': some.headers.get('etag')! } });
    expect(same.status).toBe(304);
    const words = await a.fetch(`${text.path}?show=1`);
    expect([words.headers.get('content-type'), words.headers.get('content-disposition')?.slice(0, 10), await words.text()]).toEqual(['application/octet-stream', 'attachment', 'Plain <b>words</b>.']);
  });
  it('keeps any name, and no name writes a header', async () => {
    const a = await member('Ada Names'), { path } = await letter(a, a, '<b onclick=x>"été"; x\r\nset-cookie: y.txt', bytes('words'));
    const { headers } = await a.fetch(path), said = headers.get('content-disposition')!;
    expect(headers.has('set-cookie')).toBe(false);
    expect(said).toMatch(/^attachment; filename="[\w. -]*"; filename\*=UTF-8''[\w.!~%*-]+$/);
    expect(decodeURIComponent(said.split("''")[1]!)).toBe('<b onclick=x>"été"; x set-cookie: y.txt');
  });
  it('stays until the last holder leaves, and then it is gone', async () => {
    const a = await member('Ada First'), b = await member('Bo Last'), { id, path, key } = await letter(a, b, 'x.png', png()), file = path.split('/').at(-1)!, held = [{ id: file, key }];
    await letGo(env.FILES, held, `${a.num}.uploads`); await letGo(env.FILES, held, `${a.num}.${id}`); await letGo(env.FILES, held, `${a.num}.${id}`);
    expect((await b.fetch(path)).status).toBe(200);
    await letGo(env.FILES, held, `${b.num}.${id}`);
    expect(await env.FILES.head(key)).toBe(null);
    expect([(await b.fetch(path)).status, (await env.FILES.list({ prefix: `holds/${key}/` })).objects]).toEqual([404, []]);
  });
  it('two letters of one member are two holders', async () => {
    const a = await member('Ada Two'), one = await letter(a, a, 'x.png', png()), held = [{ id: 'x', key: one.key }];
    await hold(env.FILES, held, `${a.num}.other`); await letGo(env.FILES, held, `${a.num}.uploads`); await letGo(env.FILES, held, `${a.num}.${one.id}`);
    expect(await env.FILES.head(one.key)).not.toBe(null);
  });
});

describe('the file of a draft, and the picture of a profile', () => {
  it('a draft shows its file to its owner alone', async () => {
    const a = await member('Ada Drafts'), b = await member('Bo Drafts'), { path } = await fileOf(a, 'x.png', png());
    expect([(await a.fetch(path)).status, (await b.fetch(path)).status, (await visitor.fetch(path)).status]).toEqual([200, 404, 401]);
  });
  it('the picture of the profile is for every member, and no other upload of this person is', async () => {
    const a = await member('Ada Face'), b = await member('Bo Looks'), face = await fileOf(a, 'face.png', png()), other = await fileOf(a, 'private.png', png('private'));
    vi.spyOn(Person.prototype, 'profile').mockReturnValue({ picture: face } as never);
    const ask = async (who: Member, id: string) => (await who.fetch(`/files/people/${a.num}/${id}?show=1`)).status;
    expect([await ask(b, face.id), await ask(b, other.id), await ask(visitor, face.id)]).toEqual([200, 404, 401]);
  });
});

describe('the file of a post', () => {
  const ALL = ['list', 'read', 'download'], CONF = 'c-harbour0001';
  async function post(from: Member, state: APost['state'], n = 1): Promise<string> {
    const ref = await fileOf(from, 'tide.png', png()), { files } = await storedOf(from, ref.id);
    world.posts.set(n, { from: { id: from.num, name: from.name }, at: Date.now(), subject: 'The tide', body: 'At six.', files, state });
    return `/files/c/${CONF}/${n}/${ref.id}`;
  }
  it('asks for the account and for the right in the conference, at each download', async () => {
    const a = await member('Ada Posts'), b = await member('Bo Reads'), c = await member('Cy None'), path = await post(a, 'live');
    world.rights.set(b.num, ALL).set('visitor', ALL);
    expect([(await b.fetch(path)).status, (await visitor.fetch(path)).status, (await c.fetch(path)).status]).toEqual([200, 401, 404]);
    world.rights.set(b.num, ['list']);
    expect((await b.fetch(path)).status).toBe(403);
    world.rights.delete(b.num);
    expect((await b.fetch(`${path}?show=1`)).status).toBe(404);
  });
  it('opens for its author and who approves while it waits, and for the readers after the yes', async () => {
    const a = await member('Ada Waits'), b = await member('Bo Approves'), c = await member('Cy Plain'), path = await post(a, 'pending');
    world.rights.set(a.num, ALL).set(b.num, [...ALL, 'approve']).set(c.num, ALL);
    const all = async () => [(await a.fetch(path)).status, (await b.fetch(path)).status, (await c.fetch(path)).status];
    expect(await all()).toEqual([200, 200, 404]);
    const row = async (who: Member) => (await who.ask('GET /api/conferences/:id/library', { id: CONF })).body.rows[0]!;
    expect(await row(c)).toMatchObject({ pending: true, about: '', file: { name: 'The tide', print: '', size: 0, type: 'txt' } });
    expect(await row(b)).toMatchObject({ pending: true, about: 'At six.', file: { name: 'tide.png' } });
    world.posts.get(1)!.state = 'live';
    expect(await all()).toEqual([200, 200, 200]);
    world.posts.get(1)!.state = 'removed';
    expect(await all()).toEqual([404, 404, 404]);
  });
  it('counts each download, and keeps no name of who took it', async () => {
    const a = await member('Ada Counts'), b = await member('Bo Counts'), path = await post(a, 'live', 7), at = conferenceAt(env, CONF);
    world.rights.set(a.num, ALL).set(b.num, ALL).set('visitor', ['list', 'read']);
    for (let i = 0; i < 2; i++) await b.fetch(path);
    await a.fetch(path); await b.fetch(`${path}?show=1`);
    const list = await visitor.ask('GET /api/conferences/:id/library', { id: CONF }), said = JSON.stringify(list.body);
    expect(list.body.rows.find((r) => r.n === 7)).toMatchObject({ downloads: 3, by: a.name, about: 'At six.' });
    expect(said).not.toContain('files/files');
    expect(said).not.toContain('"key"');
    const kept = await runInDurableObject(at, (_, state) => state.storage.sql.exec('SELECT * FROM download_counts WHERE n = 7').toArray());
    expect(kept).toEqual([{ n: 7, file: path.split('/').at(-1), times: 3 }]);
  });
  it('the library goes on page by page, and a conference that is closed to me has none', async () => {
    const a = await member('Ada Pages');
    await post(a, 'live', 1);
    const one = world.posts.get(1)!;
    for (let n = 2; n <= 60; n++) world.posts.set(n, one);
    world.rights.set(a.num, ALL);
    const first = (await a.ask('GET /api/conferences/:id/library', { id: CONF })).body, second = (await a.ask('GET /api/conferences/:id/library', { id: CONF }, { next: first.next! })).body;
    expect([first.rows.length, first.rows[0]!.n, second.rows.length, second.next]).toEqual([50, 60, 10, null]);
    expect((await visitor.ask('GET /api/conferences/:id/library', { id: CONF })).body).toEqual({ error: 'NOT_FOUND' });
  });
});

describe('an object', () => {
  it('answers for its own member alone', async () => {
    const a = await member('Ada Bound'), b = await member('Bo Bound'), up = await fileOf(a, 'x.png', png());
    const hers = personAt(env, a.num), said = [await hers.fileOf(b.num, { draft: 'mine' }, up.id, false), await hers.upload(b.num, up.id), await hers.picture(b.num, up.id)];
    for (const one of said) expect(one).toMatchObject({ refused: 'NOT_FOUND' });
  });
});
