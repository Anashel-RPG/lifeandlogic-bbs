// follows: proof
// The picture that fills the welcome of a BBS: who chooses it, who sees it, who takes it away, and what is left of it. Nobody is played here.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt, personAt } from '../../workers/bbs/src/ask';
import type { Part, Shut } from '../../workers/bbs/src/inside';
import type { ConferenceView } from '../../workers/bbs/src/shapes/conf';
import type { DressChange, Entry } from '../../workers/bbs/src/shapes/home';
import { DAY, env, member, ring, visitor, type Member } from '../kit';
import { bytes, fileOf, keys, newId, png, storedOf } from './play';

vi.setConfig({ testTimeout: 60_000 });
let a: Member, b: Member, c: Member;
beforeEach(async () => {
  for (const how of ['log', 'error', 'warn'] as const) vi.spyOn(console, how).mockImplementation(() => {});
  [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const later = (ms: number): void => void vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + ms });
const settle = (id: string, ...who: Member[]) => ring(conferenceAt(env, id), ...who.map((one) => personAt(env, one.num)));
async function build(by: Member, entry: Entry = 'open'): Promise<string> {
  const { status, body } = await by.ask('POST /api/homes', {}, { name: 'The Lark Nest', about: 'Birds and radios', entry, theme: 'forest', art: 'icon' });
  expect([status, body.error]).toEqual([200, undefined]);
  await settle(body.id, by);
  return body.id;
}
const dress = (who: Member, id: string, more: Partial<DressChange>) => who.ask('PUT /api/homes/:id/dress', { id }, { theme: 'forest', art: 'icon', ...more });
/** Sends a picture and puts it in the welcome. `key` is where its bytes are. */
async function hang(who: Member, id: string, name = 'nest.png'): Promise<{ readonly file: string; readonly key: string; readonly path: string; readonly view: ConferenceView }> {
  const file = await fileOf(who, name, png(name)), { status, body } = await dress(who, id, { picture: file.id });
  expect([status, body.error]).toEqual([200, undefined]);
  return { file: file.id, key: (await storedOf(who, file.id)).files[0]!.key, path: body.home!.picture!.path, view: body };
}
const marks = async (key: string, id: string) => (await keys(`holds/${key}/`)).filter((k) => k.includes(`/${id}.`));
const shows = async (who: Member, id: string) => (await who.ask('GET /api/homes/:id', { id })).body.home?.picture?.id ?? null;
const shut = (id: string, how: Shut, file?: string) => conferenceAt(env, id).shut(id, 0, how, '', file);

describe('who sees it', () => {
  it('stands at the door and in the view, and opens for every member who finds the door, never for a visitor', async () => {
    const id = await build(a), { file, path, view } = await hang(a, id);
    expect(view.home).toMatchObject({ theme: 'forest', art: 'icon', picture: { id: file, name: 'nest.png', type: 'png', path: `/files/c/${id}/0/${file}` } });
    expect(JSON.stringify(view)).not.toContain('"key"');
    expect([await shows(a, id), await shows(b, id)]).toEqual([file, file]);
    const seen = await b.fetch(`${path}?show=1`);
    expect([seen.status, seen.headers.get('content-type'), seen.headers.get('x-content-type-options')]).toEqual([200, 'image/png', 'nosniff']);
    expect(new Uint8Array(await seen.arrayBuffer())).toEqual(png('nest.png'));
    expect([(await visitor.fetch(path)).status, (await b.fetch(`/files/c/${id}/0/${newId()}`)).status]).toEqual([401, 404]);
  });
  it('is part of the card of a BBS that asks first, and one by invitation says nothing of it', async () => {
    const id = await build(a, 'ask'), { file, path } = await hang(a, id);
    expect([await shows(b, id), (await b.fetch(path)).status]).toEqual([file, 200]);
    expect((await a.ask('PUT /api/conferences/:id', { id }, { entry: 'invite' })).status).toBe(200);
    expect([(await b.ask('GET /api/homes/:id', { id })).status, (await b.fetch(path)).status, (await a.fetch(path)).status]).toEqual([404, 404, 200]);
    expect((await a.ask('PUT /api/conferences/:id/rights', { id }, { person: b.num, role: 'reader' })).status).toBe(200);
    expect((await b.fetch(path)).status).toBe(200);
  });
});

describe('who chooses it', () => {
  it('whoever runs the BBS, with a picture of their own', async () => {
    const id = await build(a), { file } = await hang(a, id), his = await fileOf(b, 'mine.png', png('mine')), words = await fileOf(a, 'words.txt', bytes('At six in the morning.'));
    expect((await b.ask('POST /api/homes/:id/join', { id })).body.state).toBe('in');
    expect((await dress(b, id, { picture: his.id })).status).toBe(403);
    // The number of the file of somebody else, one that was never sent, and a file that is no picture.
    for (const picture of [his.id, newId(), words.id]) expect((await dress(a, id, { picture })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'type' });
    for (const picture of ['../x', 7]) expect((await dress(a, id, { picture: picture as string })).status).toBe(400);
    expect(await shows(b, id)).toBe(file);
  });
  it('stays when the colours change, and null takes it away', async () => {
    const id = await build(a), { file, key, path } = await hang(a, id);
    expect((await dress(a, id, { theme: 'plum' })).body.home).toMatchObject({ theme: 'plum', picture: { id: file } });
    const { body } = await dress(a, id, { picture: null });
    expect([body.home!.theme, body.home!.picture]).toEqual(['forest', undefined]);
    await settle(id);
    expect([await shows(b, id), (await b.fetch(path)).status, await marks(key, id)]).toEqual([null, 404, []]);
  });
});

describe('what is left of it', () => {
  it('the file of before leaves when another one takes its place, and the new one stays without its upload', async () => {
    const id = await build(a), one = await hang(a, id, 'one.png'), two = await hang(a, id, 'two.png');
    await settle(id, a);
    expect([await shows(b, id), (await b.fetch(one.path)).status, (await marks(one.key, id)).length, (await marks(two.key, id)).length]).toEqual([two.file, 404, 0, 1]);
    for (const { file } of [one, two]) await a.ask('DELETE /api/files/:id', { id: file });
    for (let i = 0; i < 2; i++) { await settle(id, a); later(8 * DAY); }
    await settle(id, a);
    expect([await env.FILES.head(one.key), (await env.FILES.head(two.key))?.key]).toEqual([null, two.key]);
  });
  it('a BBS that did not take it holds nothing a day later, and one that took it keeps it', async () => {
    const id = await build(a), { key } = await hang(a, id);
    const lost = await fileOf(b, 'lost.png', png('lost')), at = (await storedOf(b, lost.id)).files[0]!.key;
    expect((await dress(b, id, { picture: lost.id })).status).toBe(403);
    expect(await marks(at, id)).toHaveLength(1);
    later(DAY + 60_000);
    await settle(id, a, b);
    expect([(await marks(at, id)).length, (await marks(key, id)).length]).toEqual([0, 1]);
  });
  it('leaves with the BBS', async () => {
    const id = await build(a), { key, path } = await hang(a, id);
    expect((await a.ask('DELETE /api/conferences/:id', { id }, { sure: true })).body.done).toBe(true);
    await settle(id, a);
    expect([(await a.fetch(path)).status, await marks(key, id)]).toEqual([404, []]);
  });
  it('goes in the copy of the account of who chose it, and leaves with that account', async () => {
    const id = await build(a), { file, key } = await hang(a, id), copy = async (who: Member) => (await conferenceAt(env, id).copyFor(id, who.num, null)) as unknown as Part;
    expect((await a.ask('PUT /api/conferences/:id/rights', { id }, { person: b.num, role: 'controller' })).status).toBe(200);
    expect((await copy(a)).rows).toMatchObject([{ kind: 'welcome', value: { name: 'The Lark Nest' }, files: [{ id: file }] }]);
    expect((await copy(b)).rows).toEqual([]);
    expect(await conferenceAt(env, id).forget(id, b.num)).toMatchObject({ more: false });
    expect(await shows(c, id)).toBe(file);
    await conferenceAt(env, id).forget(id, a.num);
    await settle(id);
    expect([await shows(c, id), await marks(key, id)]).toEqual([null, []]);
  });
  it('is held again when an older copy of the BBS comes back', async () => {
    const id = await build(a), { key } = await hang(a, id), at = conferenceAt(env, id);
    await env.FILES.delete((await marks(key, id))[0]!);
    await runInDurableObject(at, (one) => { (one as unknown as { write(work: () => void): void; owe(kind: string, target: string, ref: string): void }).write(function (this: void) {
      (one as unknown as { owe(kind: string, target: string, ref: string): void }).owe('conf:hold', '0', '');
    }); });
    await settle(id);
    expect(await marks(key, id)).toHaveLength(1);
  });
});

describe('what the operator decides', () => {
  it('folds it, opens it again, holds it and takes it away, and touches no other picture', async () => {
    const id = await build(a), { file, path } = await hang(a, id), now = async () => [await shows(b, id), (await b.fetch(path)).status, (await a.fetch(path)).status];
    expect(await shut(id, 'fold', file)).toBe(true);
    expect(await now()).toEqual([null, 404, 404]);
    expect((await conferenceAt(env, id).postFor(id, 0, b.num))).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await conferenceAt(env, id).postFor(id, 0)).toMatchObject({ title: 'The Lark Nest', text: 'Birds and radios', about: { id: a.num, name: 'Ada Lark' }, files: [{ id: file }] });
    await shut(id, 'open', file);
    expect(await now()).toEqual([file, 200, 200]);
    await shut(id, 'hold', file);
    expect(await shut(id, 'open', file)).toMatchObject({ refused: 'CHANGED' });
    expect(await now()).toEqual([null, 404, 404]);
    await shut(id, 'free', file);
    expect(await now()).toEqual([file, 200, 200]);
    // The decision is about the picture that was reported. Another one took its place since.
    const next = await hang(a, id, 'next.png');
    expect(await shut(id, 'remove', file)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await shows(b, id)).toBe(next.file);
    expect(await shut(id, 'remove', next.file)).toBe(true);
    expect(await shows(b, id)).toBeNull();
  });
  it('a fold stays under a hold', async () => {
    const id = await build(a), { file } = await hang(a, id);
    for (const how of ['fold', 'hold', 'free'] as const) await shut(id, how, file);
    expect(await shows(b, id)).toBeNull();
    await shut(id, 'open', file);
    expect(await shows(b, id)).toBe(file);
  });
});
