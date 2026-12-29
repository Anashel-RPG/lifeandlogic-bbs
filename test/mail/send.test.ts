// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cut, holdAfter, holdClock, letGo, together } from '#hub-core/check/cut';
import { refuse } from '#hub-core/door/refusal';
import { personAt } from '../../workers/bbs/src/ask';
import type { Happened } from '../../workers/bbs/src/inside';
import { Person } from '../../workers/bbs/src/index';
import { DAY, env, HOUR, member, type Member } from '../kit';
import { box, draft, drafts, file, got, history, inside, marks, newId, place, playFiles, playRooms, ready, room, save, sendDraft, settle, to, uploads, wireOf, write } from './kit';

let a: Member, b: Member, c: Member;
beforeEach(async () => { holdClock(); playRooms(); [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]); });
afterEach(letGo);
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const open = async (m: Member, id: string) => (await m.ask('GET /api/mail/:id', { id }));

describe('a message that goes to a conference', () => {
  it('counts as read for the one who wrote it, on every device, and its History waits until they open it', async () => {
    room('c-harbour', 'Harbour Watch');
    await write(a, { to: [place('c-harbour')] });
    await settle(a);
    const read = async (m: Member) => (await m.ask('GET /api/desk')).body.marks;
    expect(await read(a)).toEqual([{ conference: 'c-harbour', upto: 1, read: [], unread: [] }]);
    expect(await read(b)).toEqual([]);
    expect(await personAt(env, a.num).firstRead(a.num, 'c-harbour', 1)).toBeNull();
  });
});

describe('one sending is one letter', () => {
  it('pressed twice, at once or after a lost answer, it is one letter for each side', async () => {
    const id = newId();
    await save(a, draft(id, { to: [to(b)] }));
    const all = await together(4, () => sendDraft(a, id));
    expect(new Set(all.map((r) => r.body.id)).size).toBe(1);
    await settle(a, b);
    expect((await sendDraft(a, id)).body).toMatchObject({ id: all[0]!.body.id, state: 'sent' });
    await settle(a, b);
    expect([(await got(b)).length, (await box(a)).filter((r) => r.way === 'out').length, (await drafts(a)).length]).toEqual([1, 1, 0]);
  });
  it('an object that stops after the letter arrived, before it knew, brings it once', async () => {
    const sent = await write(a, { to: [to(b)] }), real = Person.prototype.receive;
    vi.spyOn(Person.prototype, 'receive').mockImplementationOnce(function (this: Person, num, letter) { real.call(this, num, letter); throw new Error('the answer is lost'); });
    await settle(a, b);
    expect((await got(b))).toHaveLength(1);
    later(HOUR);
    await settle(a, b);
    expect((await got(b))).toHaveLength(1);
    expect(await history(a, sent.id)).toEqual(['created Ada Lark', 'sent Ada Lark', 'delivered Bo Finch']);
  });
  it('cut while a mark is on its way to the bucket, it arrives once with its file', async () => {
    await playFiles(a);
    const map = file('map');
    await ready(a, map);
    await write(a, { to: [to(b)], files: ['map'] });
    const bucket = holdAfter(env.FILES, 'put');
    await cut(runInDurableObject(personAt(env, a.num), (object) => object.alarm()), () => bucket.holding());
    bucket.release();
    later(HOUR);
    await settle(a, b);
    expect((await got(b))).toMatchObject([{ files: 1 }]);
    expect((await marks(map)).filter((m) => m.startsWith(b.num))).toHaveLength(1);
  });
  it('a draft that another device changed does not leave with the older text', async () => {
    const id = newId(), one = draft(id, { to: [to(b)] });
    await save(a, one); await save(a, { ...one, rev: 1, body: 'Newer' });
    expect((await sendDraft(a, id, 1)).body).toMatchObject({ error: 'CHANGED', why: 'changed' });
    // The other device writes after the door has looked: the object looks again.
    expect(await personAt(env, a.num).send(a.num, id, 1, { to: [to(b)], cc: [], bcc: [], staff: false })).toMatchObject({ refused: 'CHANGED', why: 'changed' });
    expect(await drafts(a)).toMatchObject([{ body: 'Newer' }]);
  });
});

describe('a neighbour that is silent', () => {
  it('stops nobody else, and hears once when it is back', async () => {
    const real = Person.prototype.receive, harbour = room('c-harbour', 'Harbour Watch', { hears: 'silent' });
    let silent = true;
    vi.spyOn(Person.prototype, 'receive').mockImplementation(function (this: Person, num, letter) { if (silent && num === b.num) throw new Error('nobody answers');
      return real.call(this, num, letter); });
    const sent = await write(a, { to: [to(b), to(c), place('c-harbour')] });
    await settle(a, b, c);
    expect([(await got(b)).length, (await got(c)).length, harbour.posts.length]).toEqual([0, 1, 0]);
    expect(await history(a, sent.id)).toEqual(['created Ada Lark', 'sent Ada Lark', 'delivered Cy Wren']);
    silent = false; harbour.hears = 'yes';
    later(HOUR);
    await settle(a, b, c);
    later(HOUR);
    await settle(a, b, c);
    expect([(await got(b)).length, (await got(c)).length, harbour.posts.length]).toEqual([1, 1, 1]);
  });
  it('a door that gets no answer keeps the draft', async () => {
    const id = newId();
    vi.spyOn(Person.prototype, 'profile').mockImplementation(() => { throw new Error('nobody answers'); });
    await save(a, draft(id, { to: [to(b)] }));
    expect((await sendDraft(a, id)).status).toBe(503);
    expect((await drafts(a))).toHaveLength(1);
  });
});

describe('a right that is lost', () => {
  it('before the sending: refused with the reason, and the text stays as a draft', async () => {
    const id = newId();
    room('c-harbour', 'Harbour Watch', { post: false });
    await save(a, draft(id, { to: [place('c-harbour')] }));
    const answer = await sendDraft(a, id);
    expect([answer.status, answer.body.error, answer.body.why]).toEqual([403, 'CLOSED', 'reader']);
    expect((await a.ask('GET /api/drafts/:id', { id })).body.body).toBe('High water is at noon.');
  });
  it('between the sending and the arrival: the text and the files come back to that one address, and the others have theirs', async () => {
    await playFiles(a);
    const map = file('map'), harbour = room('c-harbour', 'Harbour Watch', { hears: refuse('CLOSED', 'reader') });
    await ready(a, map);
    const sent = await write(a, { to: [place('c-harbour'), to(b)], files: ['map'] });
    await settle(a, b);
    await settle(a, b);
    const [back] = await drafts(a);
    expect(back).toMatchObject({ to: [place('c-harbour')], cc: [], subject: 'Tides', body: 'High water is at noon.', returned: 'reader', attached: [{ id: 'map', ready: true }] });
    expect([(await got(b)).length, harbour.posts.length]).toEqual([1, 0]);
    expect((await marks(map)).map((m) => m.split('.')[0]).sort()).toEqual([a.num, a.num, a.num, b.num].sort());
    expect(await history(a, sent.id)).toContain('refused Harbour Watch reader');
  });
  it('a post that the operator refuses comes back once with the reason, and an approval is in the history', async () => {
    const harbour = room('c-harbour', 'Harbour Watch'), numberOf = (id: string) => harbour.posts.findIndex((p) => p.id === wireOf(id)) + 1;
    const one = await write(a, { to: [place('c-harbour')] }), two = await write(a, { to: [place('c-harbour')], subject: 'Rocks' });
    await settle(a);
    const said = { conference: 'c-harbour', name: 'Harbour Watch', by: { id: c.num, name: c.name }, at: Date.now() };
    for (let i = 0; i < 2; i++) await personAt(env, a.num).decided(a.num, { ...said, n: numberOf(one.id), state: 'refused', why: 'Off topic' });
    for (let i = 0; i < 2; i++) await personAt(env, a.num).decided(a.num, { ...said, n: numberOf(two.id), state: 'live', why: '' });
    expect((await drafts(a))).toMatchObject([{ subject: 'Tides', returned: 'Off topic', to: [place('c-harbour')] }]);
    expect((await history(a, one.id)).at(-1)).toBe('refused Cy Wren Harbour Watch: Off topic');
    expect((await history(a, two.id)).filter((h) => h.startsWith('approved'))).toEqual(['approved Cy Wren Harbour Watch']);
  });
  it('a member who left while the letter was on its way: it comes back, and their name leaves', async () => {
    const real = Person.prototype.receive;
    vi.spyOn(Person.prototype, 'receive').mockImplementation(function (this: Person, num, letter) { return num === b.num ? refuse('NOT_FOUND') : real.call(this, num, letter); });
    vi.spyOn(Person.prototype, 'met').mockReturnValue(refuse('NOT_FOUND'));
    const sent = await write(a, { to: [to(b)] });
    await settle(a);
    expect((await drafts(a))).toMatchObject([{ returned: 'who', to: [{ id: '', name: 'Former member' }] }]);
    expect((await open(a, sent.id)).body.to).toEqual([{ kind: 'person', id: '', name: 'Former member' }]);
    expect(JSON.stringify(await inside(a, (_, { storage }) => ['letters', 'copies', 'drafts', 'mail_history',
      'named'].map((t) => storage.sql.exec(`SELECT * FROM ${t}`).toArray())))).not.toContain(b.num);
  });
  it('the object itself refuses a member suspended a moment ago, and what waited leaves after the suspension', async () => {
    const sent = await write(a, { to: [to(b)] });
    await personAt(env, a.num).standing(a.num, 'suspended', 'why', null);
    await settle(a, b);
    expect((await got(b))).toEqual([]);
    expect(await personAt(env, a.num).saveDraft(a.num, draft(newId()))).toMatchObject({ refused: 'CLOSED' });
    await personAt(env, a.num).standing(a.num, 'member');
    later(HOUR + 1000);
    await settle(a, b);
    await settle(a, b);
    expect((await got(b))).toMatchObject([{ id: wireOf(sent.id) }]);
  });
});

describe('a blind copy', () => {
  it('is seen by its author and by that person, and by nobody else, in the letter and in the history', async () => {
    const sent = await write(a, { to: [to(a), to(c)], bcc: [to(b)] }), id = wireOf(sent.id);
    await settle(a, b, c);
    for (const m of [a, b, c]) await m.ask('POST /api/mail/:id/read', { id }, { read: true });
    await settle(a, b, c);
    expect((await open(a, sent.id)).body.bcc).toEqual([to(b)]);
    expect((await open(b, id)).body.bcc).toEqual([to(b)]);
    const third = await open(c, id), own = await open(a, id);
    expect([third.body.bcc, own.body.bcc]).toEqual([[], []]);
    for (const text of [JSON.stringify(third.body), JSON.stringify(await history(c, id)), JSON.stringify(await history(a, id))]) { expect(text).not.toContain(b.num);
      expect(text).not.toContain('Bo Finch'); }
    // Not even in the tables of the third one, but for the list of the objects that the end of their account visits: no page shows it.
    expect(JSON.stringify(await inside(c, (_, { storage }) => ['letters', 'named', 'mail_history',
      'correspondents'].map((t) => storage.sql.exec(`SELECT * FROM ${t}`).toArray())))).not.toContain(b.num);
    expect(await history(a, sent.id)).toEqual(expect.arrayContaining(['delivered Bo Finch', 'read Bo Finch']));
  });
  it('is one copy for somebody named twice', async () => {
    const sent = await write(a, { to: [to(b)], cc: [to(b)], bcc: [to(b)] });
    await settle(a, b);
    expect((await got(b))).toHaveLength(1);
    expect((await open(a, sent.id)).body).toMatchObject({ to: [to(b)], cc: [], bcc: [] });
  });
});

describe('the history', () => {
  it('the author sees created, sent, first read once and downloaded, each with its time, and no other receiver does', async () => {
    await playFiles(a, b);
    await ready(a, file('map', 'map.txt'));
    const sent = await write(a, { to: [to(b), to(c)], files: ['map'] }), id = wireOf(sent.id);
    await settle(a, b, c);
    later(1000);
    for (const read of [true, false, true]) await b.ask('POST /api/mail/:id/read', { id }, { read });
    later(1000);
    for (let i = 0; i < 2; i++) await inside(b, (object) => { (object as unknown as { downloaded(l: string, f: string): void }).downloaded(id, 'map'); });
    await settle(b, a);
    const { rows } = (await a.ask('GET /api/mail/:id/history', { id: sent.id })).body;
    expect(rows.map((r) => `${r.act} ${r.who.name}`)).toEqual(['created Ada Lark', 'sent Ada Lark', ...rows.slice(2, 4).map((r) => `delivered ${r.who.name}`), 'read Bo Finch', 'downloaded Bo Finch']);
    expect(rows.slice(2, 4).map((r) => r.who.name).sort()).toEqual(['Bo Finch', 'Cy Wren']);
    expect(rows.at(-1)!.note).toBe('map.txt');
    expect(rows.at(-1)!.at - rows.at(-2)!.at).toBe(1000);
    const other = await history(c, id);
    expect(other).toEqual(['sent Ada Lark', 'delivered Cy Wren']);
    expect((await c.ask('GET /api/mail/:id/history', { id: sent.id })).status).toBe(404);
  });
  it('somebody who never received the letter writes nothing in its history', async () => {
    const sent = await write(a, { to: [to(b)] }), news: Happened = { id: wireOf(sent.id), act: 'read', who: { id: c.num, name: c.name }, at: Date.now() };
    await settle(a, b);
    expect(await personAt(env, a.num).happened(a.num, news)).toBe(true);
    expect(await history(a, sent.id)).not.toContain('read Cy Wren');
  });
  it('an answer is in the history of both, and only when it goes to the author', async () => {
    const sent = await write(a, { to: [to(b)] }), id = wireOf(sent.id), parent = { kind: 'letter', id } as const;
    await settle(a, b);
    await write(b, { to: [to(c)], parent });
    await settle(b, a);
    expect(await history(a, sent.id)).not.toContain('replied Bo Finch');
    await write(b, { to: [to(a)], parent });
    await settle(b, a);
    expect((await history(a, sent.id)).filter((h) => h === 'replied Bo Finch')).toHaveLength(1);
    expect((await history(b, id)).filter((h) => h === 'replied Bo Finch')).toHaveLength(2);
  });
});

describe('unsend', () => {
  it('a copy that is not filed goes, one that is filed stays, and the author sees it person by person', async () => {
    const sent = await write(a, { to: [to(a), to(b), to(c)] }), id = wireOf(sent.id);
    await settle(a, b, c);
    const folder = (await b.ask('POST /api/mail/folders', {}, { name: 'Boats', parent: null })).body.id;
    await b.ask('POST /api/mail/move', {}, { ids: [id], folder });
    const first = await a.ask('POST /api/mail/:id/unsend', { id: sent.id });
    expect(first.body.rows.map((r) => [r.who.name, r.result])).toEqual([['Ada Lark', 'gone'], ['Bo Finch', 'kept'], ['Cy Wren', 'gone']]);
    expect([(await open(a, id)).status, (await open(b, id)).status, (await open(c, id)).status, (await open(a, sent.id)).status]).toEqual([404, 200, 404, 200]);
    expect((await got(c))).toEqual([]);
    expect(await inside(c, (object) => (object.glance!() as { unread: number }).unread)).toBe(0);
    expect((await a.ask('POST /api/mail/:id/unsend', { id: sent.id })).body).toEqual(first.body);
    expect((await b.ask('POST /api/mail/:id/unsend', { id })).status).toBe(404);
  });
  it('a letter taken back before it arrived never appears, whatever comes after', async () => {
    const real = Person.prototype.receive;
    const spy = vi.spyOn(Person.prototype, 'receive').mockImplementation(() => { throw new Error('nobody answers'); });
    const sent = await write(a, { to: [to(b)] });
    await settle(a, b);
    expect((await a.ask('POST /api/mail/:id/unsend', { id: sent.id })).body.rows).toMatchObject([{ result: 'gone' }]);
    spy.mockImplementation(function (this: Person, num, letter) { return real.call(this, num, letter); });
    later(HOUR);
    await settle(a, b);
    // The first sending was on its way all this time.
    await personAt(env, b.num).receive(b.num, { id: wireOf(sent.id), from: { id: a.num, name: a.name }, to: [to(b)], cc: [], subject: '', body: '', files: [], parent: null, priority: 'normal',
      at: Date.now() });
    expect((await got(b))).toEqual([]);
  });
  it('somebody silent is « waiting », then the answer is there', async () => {
    const sent = await write(a, { to: [to(b)] }), harbour = room('c-harbour', 'Harbour Watch');
    await settle(a, b);
    const spy = vi.spyOn(Person.prototype, 'recall').mockImplementation(() => { throw new Error('nobody answers'); });
    expect((await a.ask('POST /api/mail/:id/unsend', { id: sent.id })).body.rows).toMatchObject([{ result: 'waiting' }]);
    spy.mockRestore();
    later(HOUR);
    await settle(a, b);
    expect((await a.ask('POST /api/mail/:id/unsend', { id: sent.id })).body.rows).toMatchObject([{ result: 'gone' }]);
    const post = await write(a, { to: [place('c-harbour')] });
    await settle(a);
    expect(harbour.posts).toHaveLength(1);
    expect((await a.ask('POST /api/mail/:id/unsend', { id: post.id })).body.rows).toMatchObject([{ who: { name: 'Harbour Watch' }, result: 'gone' }]);
    expect(harbour.back).toEqual([wireOf(post.id)]);
  });
});

describe('what waits', () => {
  it('a letter leaves when its last file is there, and says meanwhile that it waits', async () => {
    await playFiles(a);
    uploads.open.add('film');
    await ready(a, file('map'));
    const sent = await write(a, { to: [to(b)], files: ['map', 'film'] });
    expect(sent).toMatchObject({ state: 'waiting' });
    expect(sent.leaves).toBeUndefined();
    expect((await box(a)).find((r) => r.id === sent.id)).toMatchObject({ leaves: null, files: 2 });
    await settle(a, b);
    expect((await got(b))).toEqual([]);
    expect(await inside(a, (object) => object.usesFile!('film'))).toBe(true);
    await ready(a, file('film'));
    await inside(a, (object, { storage }) => storage.transactionSync(() => object.fileReady!('film')));
    await settle(a, b);
    expect((await got(b))).toMatchObject([{ files: 2 }]);
    expect((await box(a)).find((r) => r.id === sent.id)!.leaves).toBeUndefined();
    expect(await inside(a, (object) => object.usesFile!('film'))).toBe(false);
  });
  it('a file that cannot be kept gives the whole message back', async () => {
    await playFiles(a);
    uploads.open.add('film');
    const id = newId();
    await save(a, draft(id, { to: [to(b)], bcc: [to(c)], files: ['film'] }));
    await sendDraft(a, id);
    uploads.open.delete('film');
    await inside(a, (object, { storage }) => storage.transactionSync(() => object.fileReady!('film')));
    expect((await drafts(a))).toMatchObject([{ returned: 'type', to: [to(b)], bcc: [to(c)], body: 'High water is at noon.', files: [] }]);
    expect((await box(a)).filter((r) => r.way === 'out')).toEqual([]);
    expect((await sendDraft(a, id)).body).toMatchObject({ error: 'CHANGED', why: 'closed' });
  });
  it('past the pace of the first day, a letter waits its turn with its time, then leaves by itself', async () => {
    const { burst, seconds } = env.LIMITS.posts.first, all = [];
    for (let i = 0; i <= burst; i++) all.push(await write(a, { to: [to(a)], subject: String(i) }));
    const last = all.at(-1)!;
    expect(all.filter((s) => s.state === 'waiting')).toEqual([last]);
    expect(last.leaves! - Date.now()).toBeLessThanOrEqual(seconds * 1000);
    expect((await box(a)).find((r) => r.id === last.id)!.leaves).toBe(last.leaves);
    await settle(a);
    expect((await got(a))).toHaveLength(burst);
    later(seconds * 1000);
    await settle(a);
    expect((await got(a))).toHaveLength(burst + 1);
    expect((await box(a)).find((r) => r.id === last.id)!.leaves).toBeUndefined();
  });
  it('a member of less than a week writes to ten new people a day, and to the people who wrote to them without a count', async () => {
    const strangers = await Promise.all(Array.from({ length: 11 }, (_, i) => member(`Guest ${String.fromCharCode(65 + i)}`)));
    await write(b, { to: [to(a)] });
    await settle(b, a);
    const sent = await write(a, { to: [...strangers.map(to), to(b)] });
    expect([sent.state, sent.leaves! - Date.now()]).toEqual(['waiting', DAY]);
    await settle(a, b, ...strangers);
    expect((await got(b)).length).toBe(1);
    expect((await Promise.all(strangers.map(got))).map((g) => g.length)).toEqual([...Array.from({ length: 10 }, () => 1), 0]);
    expect(await inside(a, (object) => (object.glance!() as { waiting: number }).waiting)).toBe(1);
    later(DAY);
    await settle(a, strangers[10]!);
    expect((await got(strangers[10]!))).toHaveLength(1);
  });
});
