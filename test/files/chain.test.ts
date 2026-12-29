// follows: proof
// The files through the mail and the conferences as they are, and nobody played.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boardAt, conferenceAt, personAt, wordsAt } from '../../workers/bbs/src/ask';
import { Conference } from '../../workers/bbs/src/leave/conference';
import { Person } from '../../workers/bbs/src/leave/person';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import type { Addressee } from '../../workers/bbs/src/shapes/base';
import { DAY, env, member, ring, visitor, type Member } from '../kit';
import { bytes, fileOf, finish, keys, newId, png, put, start, storedOf } from './play';

vi.setConfig({ testTimeout: 30_000 }); // many files, on a computer that is busy
beforeEach(() => { for (const how of ['log', 'error', 'warn'] as const) vi.spyOn(console, how).mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
const later = (ms: number): void => void vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + ms });
const at = (...who: Member[]) => who.map((w) => personAt(env, w.num));

/** One message with these files, from its draft to its places. */
async function write(from: Member, to: Addressee, files: string[], subject = 'The tide'): Promise<string> {
  const id = newId(), draft = { id, rev: 0, to: [to], cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject, body: 'At six.', files, parent: null, priority: 'normal', at: 0 } as const;
  const { body: view } = await from.ask('PUT /api/drafts/:id', { id }, draft), { body: sent } = await from.ask('POST /api/drafts/:id/send', { id }, { rev: view.rev });
  if (!sent.id) throw new Error(JSON.stringify([view, sent]));
  return sent.id;
}
const inbox = async (who: Member) => (await who.ask('GET /api/mail', {}, { folder: 'mailbox' })).body.rows.filter((r) => r.way === 'in');

describe('a file in a letter', () => {
  it('goes to who receives the letter, tells the sender once, and ends with the last of the two', async () => {
    const a = await member('Ada Harbour'), b = await member('Bo Harbour'), c = await member('Cy Harbour');
    const file = await fileOf(a, 'tide.png', png()), key = (await storedOf(a, file.id)).files[0]!.key;
    const sent = await write(a, { kind: 'person', id: b.num, name: b.name }, [file.id]);
    await ring(...at(a, b, a));
    const [row] = await inbox(b), open = await b.ask('GET /api/mail/:id', { id: row!.id }), [attached] = open.body.attached;
    expect(attached).toMatchObject({ name: 'tide.png', type: 'png', size: png().length });
    expect(JSON.stringify(open.body)).not.toContain(key);
    for (let i = 0; i < 2; i++) expect((await b.fetch(attached!.path)).status).toBe(200);
    expect([(await c.fetch(attached!.path)).status, (await visitor.fetch(attached!.path)).status]).toEqual([404, 401]);
    await ring(...at(b, a));
    const { body: { rows } } = await a.ask('GET /api/mail/:id/history', { id: sent });
    expect(rows.filter((h) => h.act === 'downloaded')).toMatchObject([{ who: { name: b.name }, note: 'tide.png' }]);

    await a.ask('DELETE /api/files/:id', { id: file.id }); await a.ask('POST /api/mail/delete', {}, { ids: [sent] });
    later(31 * DAY); await ring(...at(a));
    later(31 * DAY); await ring(...at(a));
    expect((await keys('holds/')).filter((k) => k.includes(a.num))).toEqual([]);
    // The session of the computer ended long ago. The object of the member still has the file, and lets it go.
    expect(await personAt(env, b.num).fileOf(b.num, { letter: row!.id }, file.id, false)).toMatchObject({ key });
    await personAt(env, b.num).toTrash(b.num, [row!.id]);
    later(31 * DAY); await ring(...at(b));
    expect([await env.FILES.head(key), (await keys('holds/')).filter((k) => k.includes(key))]).toEqual([null, []]);
  });
  it('that is still on its way holds the letter, which leaves when it is there', async () => {
    const a = await member('Ada Waiting'), b = await member('Bo Waiting'), id = newId(), all = png();
    await start(a, id, 'late.png', all.length);
    await write(a, { kind: 'person', id: b.num, name: b.name }, [id]); await ring(...at(a, b));
    expect(await inbox(b)).toEqual([]);
    await put(a, id, 1, all); await finish(a, id); await ring(...at(a, b));
    expect((await inbox(b)).length).toBe(1);
  });
  it('that is refused gives the letter back, and nothing left', async () => {
    const a = await member('Ada Back'), b = await member('Bo Back'), id = newId(), all = png();
    await start(a, id, 'late.pdf', all.length);
    await write(a, { kind: 'person', id: b.num, name: b.name }, [id]);
    await put(a, id, 1, all); await finish(a, id); await ring(...at(a, b));
    expect([(await inbox(b)).length, (await a.ask('GET /api/drafts')).body.rows.length]).toEqual([0, 1]);
  });
});

describe('a letter that never arrives', () => {
  const marks = async (key: string, who: string) => (await keys(`holds/${key}/`)).filter((k) => k.includes(`/${who}.`));
  const silent = () => vi.spyOn(Person.prototype, 'receive').mockImplementation(() => { throw new Error('no answer'); });
  /** The end of the account, to its second visit. */
  const leaves = async (who: Member) => {
    expect((await who.ask('POST /api/leave', {}, { sure: who.name })).status).toBe(200);
    for (let i = 0; i < 4; i++) { await ring(...at(who)); later(DAY + 60_000); }
    await ring(...at(who));
  };
  it('leaves no file behind when its author ends the account, and takes nothing from who has theirs', async () => {
    const a = await member('Ada Never'), b = await member('Bo Never'), c = await member('Cy Never');
    const lost = await fileOf(a, 'lost.png', png('lost')), both = await fileOf(a, 'both.png', png('both')), { files: [gone, stays] } = await storedOf(a, lost.id, both.id);
    await write(a, { kind: 'person', id: c.num, name: c.name }, [both.id]); await ring(...at(a, c));
    const mute = silent(), first = await write(a, { kind: 'person', id: b.num, name: b.name }, [lost.id, both.id]);
    await ring(...at(a));
    expect([(await marks(gone!.key, b.num)).length, (await marks(stays!.key, b.num)).length, (await marks(stays!.key, c.num)).length]).toEqual([1, 1, 1]);
    await leaves(a);
    mute.mockRestore();
    expect([await env.FILES.head(gone!.key), await marks(gone!.key, b.num), await marks(stays!.key, b.num)]).toEqual([null, [], []]);
    // Who received the letter still opens the file, which has no other holder now.
    const [row] = (await runInDurableObject(personAt(env, c.num), (_, { storage }) => storage.sql.exec<{ files: string }>("SELECT files FROM letters WHERE way = 'in'").toArray()));
    expect([row!.files.includes(stays!.key), (await env.FILES.head(stays!.key))?.key, await marks(stays!.key, c.num)]).toEqual([true, stays!.key, [expect.any(String)]]);
    // The letter that was on its way all this time arrives at last. It is not taken, since its files left.
    expect(await personAt(env, b.num).hasLetter(b.num, first.replace(/^s-/, 'l-'), false)).toBe(false);
    const late = {
      id: first.replace(/^s-/, 'l-'), from: { id: a.num, name: a.name }, to: [{ kind: 'person', id: b.num, name: b.name }], cc: [],
      subject: 'Late', body: '', files: [gone!], parent: null, priority: 'normal', at: 1,
    };
    expect(await personAt(env, b.num).receive(b.num, late as never)).toBe('kept');
    expect(await runInDurableObject(personAt(env, b.num), (_, { storage }) => storage.sql.exec('SELECT 1 FROM letters').toArray().length)).toBe(0);
  });
  it('keeps its mark while it can still leave, and loses it a day after it was taken back', async () => {
    const a = await member('Ada Back'), b = await member('Bo Back'), file = await fileOf(a, 'x.png', png()), { files: [{ key } = { key: '' }] } = await storedOf(a, file.id);
    const mute = silent(), sent = await write(a, { kind: 'person', id: b.num, name: b.name }, [file.id]);
    await ring(...at(a)); later(DAY + 60_000); await ring(...at(a));
    expect(await marks(key, b.num)).toHaveLength(1);
    mute.mockRestore();
    expect((await a.ask('POST /api/mail/:id/unsend', { id: sent })).body.rows).toMatchObject([{ result: 'gone' }]);
    for (let i = 0; i < 2; i++) { later(DAY + 60_000); await ring(...at(a, b)); }
    expect([await marks(key, b.num), (await env.FILES.head(key))?.key]).toEqual([[], key]);
  });
  it('waits for a holder who is silent, and asks again', async () => {
    const a = await member('Ada Asks'), b = await member('Bo Asks'), file = await fileOf(a, 'x.png', png()), { files: [{ key } = { key: '' }] } = await storedOf(a, file.id);
    await write(a, { kind: 'person', id: b.num, name: b.name }, [file.id]); await ring(...at(a, b));
    const mute = vi.spyOn(Person.prototype, 'hasLetter').mockImplementation(() => { throw new Error('no answer'); });
    await leaves(a);
    expect(await marks(key, b.num)).toHaveLength(1);
    mute.mockRestore();
    for (let i = 0; i < 4; i++) { later(DAY + 60_000); await ring(...at(a)); }
    expect([(await marks(key, b.num)).length, (await env.FILES.head(key))?.key, (await keys(`holds/${key}/`)).length]).toEqual([1, key, 1]);
  });
  it('to a conference leaves none either', async () => {
    const a = await member('Ada Post'), b = await member('Bo Post'), file = await fileOf(a, 'x.png', png()), { files: [{ key } = { key: '' }] } = await storedOf(a, file.id);
    const { body: { id } } = await b.ask('POST /api/conferences', {}, { name: 'Silent quay', about: '', parent: null, hidden: false, supervised: false });
    const mute = vi.spyOn(Conference.prototype, 'post').mockImplementation(() => { throw new Error('no answer'); });
    await write(a, { kind: 'conference', id, name: 'Silent quay' }, [file.id]); await ring(...at(a));
    expect(await marks(key, id)).toHaveLength(1);
    await leaves(a); mute.mockRestore();
    expect([await env.FILES.head(key), await keys(`holds/${key}/`)]).toEqual([null, []]);
  });
});

describe('a file in a conference', () => {
  it('is in the library, for who may enter, and nobody reads who took it', async () => {
    const a = await member('Ada Library'), b = await member('Bo Library'), file = await fileOf(a, 'tide.png', png());
    const { body: { id } } = await a.ask('POST /api/conferences', {}, { name: 'Harbour charts', about: '', parent: null, hidden: false, supervised: false });
    expect(id).toMatch(/^c-/);
    await a.ask('PUT /api/conferences/:id', { id }, { everyone: 'none', visitors: 'none' });
    await write(a, { kind: 'conference', id, name: 'Harbour charts' }, [file.id]); await ring(...at(a), conferenceAt(env, id));
    const { body: { rows: [row] } } = await a.ask('GET /api/conferences/:id/library', { id });
    expect(row).toMatchObject({ file: { name: 'tide.png' }, about: 'At six.', by: a.name, downloads: 0, pending: false });
    expect([(await b.fetch(row!.file.path)).status, (await b.ask('GET /api/conferences/:id/library', { id })).status]).toEqual([404, 404]);
    await a.ask('PUT /api/conferences/:id/rights', { id }, { person: b.num, role: 'reader' }); await ring(...at(a, b), conferenceAt(env, id));
    expect((await b.fetch(row!.file.path)).status).toBe(200);
    const { body: { rows } } = await a.ask('GET /api/conferences/:id/posts/:n/history', { id, n: String(row!.n) });
    expect([rows.length > 0, JSON.stringify(rows).includes(b.name)]).toEqual([true, false]);
    expect((await a.ask('GET /api/conferences/:id/library', { id })).body.rows[0]!.downloads).toBe(1);
  });
  it('gives no print to a visitor, in the library, the post and the search, and hides from them what waits', async () => {
    const a = await member('Ada Prints'), file = await fileOf(a, 'my number.txt', bytes('514-555-0134')), { print } = file;
    const id = 'c-printpier', made = { name: 'Print pier', about: '', parent: null, hidden: false, supervised: false, visitors: 'reader' } as const;
    await conferenceAt(env, id).open(id, { id: a.num, name: a.name }, made); await ring(conferenceAt(env, id), boardAt(env));
    await write(a, { kind: 'conference', id, name: 'Print pier' }, [file.id], 'Lantern'); await ring(...at(a), conferenceAt(env, id), wordsAt(env));
    const raw = async (who: Member, path: string) => { const r = await who.fetch(path); expect(r.status, path).toBe(200); return r.text(); };
    expect(print).toMatch(/^[0-9a-f]{64}$/);
    for (const path of ['/library', '/posts', '/posts/1'].map((p) => `/api/conferences/${id}${p}`)) expect(await raw(visitor, path), path).not.toContain(print);
    await forgetCopies();
    const found = await raw(visitor, '/api/search?q=lantern&where=conferences');
    expect([found.includes('Lantern'), found.includes(print)]).toEqual([true, false]);
    for (const path of ['/library', '/posts/1']) expect(await raw(a, `/api/conferences/${id}${path}`), path).toContain(print);
    expect(await raw(visitor, `/api/conferences/${id}/library`)).toContain('my number.txt');

    await a.ask('PUT /api/conferences/:id', { id }, { supervised: true });
    const b = await member('Bo Prints'), c = await member('Cy Prints'), own = await fileOf(b, 'secret.png', png('secret'));
    await write(b, { kind: 'conference', id, name: 'Print pier' }, [own.id], 'A title that waits'); await ring(...at(b), conferenceAt(env, id));
    const [seen, plain, author] = await Promise.all([visitor, c, b].map((who) => raw(who, `/api/conferences/${id}/library`)));
    expect([seen!.includes('A title that waits'), plain!.includes('A title that waits'), plain!.includes('secret.png'), plain!.includes(own.print), author!.includes('secret.png')])
      .toEqual([false, true, false, false, true]);
  });
});
