// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { personAt, roomAt } from '../../workers/bbs/src/ask';
import { Board } from '../../workers/bbs/src/board/board';
import { Person } from '../../workers/bbs/src/index';
import type { Part } from '../../workers/bbs/src/inside';
import { env, type Member } from '../kit';
import { asks, due, enter, inRoom, known, later, make, plant, settled, SOON, talk } from './kit';

let a: Member, b: Member, room: string;
beforeEach(async () => {
  for (const how of ['log', 'error'] as const) vi.spyOn(console, how).mockImplementation(() => undefined);
  [a, b, room] = [await known('Alma'), await known('Bruno'), await plant()];
});
afterEach(() => vi.restoreAllMocks());
const at = (id = room) => roomAt(env, id);
/** All that a room keeps, but the mark of who was erased. */
const stored = (id: string) => inRoom(id, (_, s) => JSON.stringify([
  ...['lines', 'members', 'asks', 'here', 'owed'].map((t) => s.storage.sql.exec(`SELECT * FROM ${t}`).toArray()), [...s.storage.kv.list()].filter(([key]) => !key.startsWith('erased:')),
]));

describe('a reported line', () => {
  it('shows what surrounds it in a room that everybody can read, and the line alone in a private one', async () => {
    for (const text of ['one', 'two', 'three']) await talk(a, room, text);
    expect(await at().lineFor(room, 2, b.num)).toMatchObject({
      about: { id: a.num, name: 'Alma' }, title: 'Public Chat', text: 'two', around: [{ who: 'Alma', text: 'one' }, { who: 'Alma', text: 'three', after: true }], files: [],
    });
    const secret = await make(a, 'Secret'); await talk(a, secret.id, 'one'); await talk(a, secret.id, 'two');
    expect(await at(secret.id).lineFor(secret.id, 2, a.num)).toMatchObject({ text: 'two', around: [] });
    expect(await at(secret.id).lineFor(secret.id, 2, b.num)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await at().lineFor(room, 99, b.num)).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('shows the five lines before it and the five after it, and reads no more of a long talk', async () => {
    const around = async (n: number) => ((await at().lineFor(room, n, b.num)) as unknown as { around: { text: string; after?: true }[] }).around.map((l) => (l.after ? `then ${l.text}` : l.text));
    await inRoom(room, (_, s) => {
      for (let n = 1; n <= 2000; n++) s.storage.sql.exec("INSERT INTO lines (n, id, who, name, text, at, kind) VALUES (?, ?, ?, 'X', ?, 1, 'said')", n, `i${n}`, a.num, `t${n}`);
    });
    expect(await around(1000)).toEqual([995, 996, 997, 998, 999, 1001, 1002, 1003, 1004, 1005].map((n) => `${n > 1000 ? 'then ' : ''}t${n}`));
    // Counted in one stretch, in the room alone. The lobbies of the board can make their tables at this moment, and what they read is not the room's.
    const rows = await inRoom(room, (it, s) => {
      const read = vi.spyOn(Object.getPrototypeOf(s.storage.sql) as SqlStorage, 'exec');
      try { it.lineFor(room, 1000, b.num); return read.mock.results.reduce((sum, { value }) => sum + (value as SqlStorageCursor<Record<string, SqlStorageValue>>).rowsRead, 0); } finally { read.mockRestore(); }
    });
    expect(rows).toBeGreaterThan(10); expect(rows).toBeLessThan(100);
    expect(await around(2)).toEqual(['t1', 'then t3', 'then t4', 'then t5', 'then t6', 'then t7']);
  });
  it('leaves every page when the operator folds it, comes back in its place when they open it, and never after a seal', async () => {
    const open = await enter(b, room), { n } = (await talk(a, room, 'to be judged')).body, read = async () => (await b.ask('GET /api/rooms/:id', { id: room })).body.lines.find((l) => l.n === n);
    expect(await at().shut(room, n, 'fold')).toBe(true); await settled(open);
    expect(open.words().at(-1)).toEqual({ say: 'gone', n });
    expect(await read()).toMatchObject({ kind: 'gone', text: '', who: { id: null } });
    expect(await at().shut(room, n, 'open')).toBe(true); await settled(open);
    expect(open.words().at(-1)).toMatchObject({ say: 'lines', lines: [{ n, text: 'to be judged' }] });
    expect(await at().shut(room, n, 'seal')).toBe(true);
    expect(await at().shut(room, n, 'open')).toMatchObject({ refused: 'CHANGED' });
    expect(await read()).toMatchObject({ kind: 'gone', text: '' });
    expect(await at().lineFor(room, n)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(((await at().copyFor(room, a.num, null)) as unknown as Part).rows).toEqual([]);
  });
});

describe('the end of an account', () => {
  it('takes the words, the name and the place of the member, and the lines keep their numbers', async () => {
    const mine = await enter(a, room), theirs = await enter(b, room);
    await talk(a, room, 'my words'); await talk(b, room, 'the words of Bruno');
    const secret = await make(a, 'Secret', false);
    expect(await at().forget(room, a.num)).toEqual({ gone: 3, more: false }); // came, said, here
    expect(await at().forget(room, a.num)).toEqual({ gone: 0, more: false });
    await vi.waitFor(() => { expect(mine.closed).toEqual([4401]); }, SOON);
    await settled(theirs);
    expect(theirs.names()).toEqual(['Bruno']);
    const { body } = await b.ask('GET /api/rooms/:id', { id: room });
    expect(JSON.stringify(body)).not.toMatch(new RegExp(`Alma|my words|${a.num}`));
    expect(await inRoom(room, (_, s) => JSON.stringify(s.storage.sql.exec('SELECT * FROM lines').toArray()))).not.toMatch(new RegExp(`Alma|my words|${a.num}`));
    expect(body.lines.map((l) => [l.n, l.kind])).toEqual([[1, 'gone'], [2, 'came'], [3, 'gone'], [4, 'said']]);
    // What they send after this hears « not found », and nothing of them is written again.
    expect(await at().say(room, { id: a.num, name: 'Alma' }, { id: 'line-late', text: 'still here' })).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await at(secret.id).forget(secret.id, a.num)).toEqual({ gone: 1, more: false });
    expect(await inRoom(secret.id, (_, s) => JSON.stringify(s.storage.kv.get('about')))).not.toMatch(new RegExp(`Alma|${a.num}`));
    expect((await b.ask('GET /api/rooms/:id', { id: secret.id })).body).toMatchObject({ name: 'Secret', mine: false });
  });
  it('finds each room and each person: the numbers are written before anything is kept there', async () => {
    const secret = await make(a, 'Secret', true, [b]);
    await due(secret.id);
    const traces = (who: Member) => runInDurableObject(personAt(env, who.num), (_, s) =>
      s.storage.sql.exec<{ place: string; id: string }>('SELECT place, id FROM traces').toArray().map((t) => `${t.place} ${t.id}`));
    expect(await traces(a)).toEqual(expect.arrayContaining([`room ${secret.id}`, `person ${b.num}`]));
    expect(await traces(b)).toEqual(expect.arrayContaining([`room ${secret.id}`, `person ${a.num}`]));
    await enter(b, room);
    expect(await traces(b)).toContain(`room ${room}`);
    // Bruno never answered. His number leaves the room with him, and the invitation of Alma leaves his object with her.
    expect(await at(secret.id).forget(secret.id, b.num)).toEqual({ gone: 1, more: false });
    const drops = () => runInDurableObject(personAt(env, b.num), (o) => (o as unknown as { drops(who: string): { gone: number; more: boolean } }).drops(a.num));
    expect((await drops()).gone).toBeGreaterThan(0); // the mail and the dates count theirs in the same sum
    expect(await drops()).toEqual({ gone: 0, more: false });
    expect((await b.ask('GET /api/invitations')).body.rows).toEqual([]);
  });
  it('takes the description that the maker wrote, from the room and from the board\'s list, and leaves the name of the room to who is in it', async () => {
    const told = vi.spyOn(Board.prototype, 'room').mockImplementation(() => true);
    const make = async (hidden: boolean) => (await a.ask('POST /api/rooms', {}, { name: 'Garden', about: 'Words of a maker', hidden, invite: [b.num] })).body.id;
    const open = await make(false);
    for (const id of [await make(true), open]) {
      await due(id);
      const [one] = (await b.ask('GET /api/invitations')).body.rows.filter((row) => row.room === id);
      await b.ask('POST /api/invitations/:id', { id: one!.id }, { yes: true });
      const mine = await enter(a, id), theirs = await enter(b, id); await settled(mine, theirs);
      await talk(a, id, 'hello');
      expect((await b.ask('GET /api/rooms/:id', { id })).body.about).toBe('Words of a maker');
      expect((await at(id).forget(id, a.num) as { gone: number }).gone).toBeGreaterThan(0);
      expect(await at(id).forget(id, a.num)).toEqual({ gone: 0, more: false });
      const { body } = await b.ask('GET /api/rooms/:id', { id });
      expect(body).toMatchObject({ name: 'Garden', about: '', mine: false, here: [{ id: b.num, name: 'Bruno' }] });
      expect(await stored(id)).not.toMatch(/Alma|Words of a maker|hello/);
      expect(await stored(id)).toContain('Bruno');
    }
    later(4000); await due(open);
    // The rooms of the other tests write to the same list.
    await vi.waitFor(() => { expect(told.mock.calls.filter(([, id]) => id === open).at(-1)![2]).toMatchObject({ name: 'Garden', about: '' }); }, SOON);
  });
  it('what the member sends at the moment of the end is erased or refused, whichever comes first', async () => {
    const id = (await make(b, 'Garden', false)).id, me = { id: a.num, name: 'Alma' };
    await enter(a, id);
    const line = (n: number) => at(id).say(id, me, { id: `line-late-${n}`, text: `late words ${n}` });
    const said = await Promise.all([
      line(1), line(2), at(id).invite(id, me, b.num), at(id).forget(id, a.num),
      line(3), at(id).invite(id, me, b.num), at(id).join(id, me), asks(a, id).then((r) => r.status),
    ]);
    expect(said.slice(0, 3)).toMatchObject([{ n: 2 }, { n: 3 }, true]);
    expect(said.slice(4, 7)).toMatchObject(Array(3).fill({ refused: 'NOT_FOUND' }));
    expect(said[7]).toBe(404);
    await due(id);
    expect(await stored(id)).not.toMatch(/Alma|late words/);
    expect((await b.ask('GET /api/invitations')).body.rows).toEqual([]);
  });
  it('an invitation that was on its way while its sender left does not stay with the one who receives it', async () => {
    const asked = Person.prototype.asked, late = vi.spyOn(Person.prototype, 'asked').mockImplementation(async function (this: Person, ...[num, invitation]: Parameters<typeof asked>) {
      await at(invitation.room).forget(invitation.room, a.num);
      await personAt(env, b.num).forget(b.num, a.num);
      return asked.call(this, num, invitation);
    } as unknown as typeof asked);
    const { id } = await make(a, 'Garden', true, [b]);
    await due(id);
    expect(late).toHaveBeenCalled();
    expect(await runInDurableObject(personAt(env, b.num), (_, s) => s.storage.sql.exec('SELECT * FROM invitations').toArray())).toEqual([]);
  });
  it('a room whose maker left under an earlier release loses the text that was still there', async () => {
    const { id } = await make(b, 'Garden', false);
    await inRoom(id, (_, s) => { s.storage.kv.put('about', { ...s.storage.kv.get<object>('about')!, about: 'Words of a maker', by: { id: null, name: '' } }); });
    expect((await at(id).forget(id, a.num) as { gone: number }).gone).toBe(1);
    expect(await inRoom(id, (_, s) => s.storage.kv.get('about'))).toMatchObject({ name: 'Garden', about: '', by: { id: null, name: 'Former member' } });
  });
  it('erases a long talk page by page, and the copy of an account gives its own lines page by page', async () => {
    await inRoom(room, (_, s) => {
      for (let n = 1; n <= 1100; n++) s.storage.sql.exec("INSERT INTO lines (n, id, who, name, text, at, kind) VALUES (?, ?, ?, 'X', ?, 1, 'said')", n, `i${n}`, n % 11 ? a.num : b.num, `t${n}`);
      s.storage.kv.put('last', 1100);
    });
    const kept: unknown[] = []; let next: string | null = null;
    do { const part = (await at().copyFor(room, a.num, next)) as unknown as Part; kept.push(...part.rows); next = part.next; } while (next);
    expect(kept).toHaveLength(1000);
    expect(kept[0]).toEqual({ kind: 'line', value: { room, name: 'Public Chat', n: 1, text: 't1', at: 1 } });
    expect([await at().forget(room, a.num), await at().forget(room, a.num), await at().forget(room, a.num)]).toEqual([{ gone: 500, more: true }, { gone: 500, more: true }, { gone: 0, more: false }]);
  });
  it('a copy that comes back gives no number twice, and those who left since leave again', async () => {
    await talk(a, room, 'my words'); await talk(b, room, 'other words'); await enter(b, room);
    await inRoom(room, (object, s) => {
      (object as unknown as { opening(after: { erased: string[]; highest: number }): void }).opening({ erased: [a.num], highest: 900 });
      expect(s.storage.sql.exec('SELECT COUNT(*) AS n FROM here').one().n).toBe(0);
    });
    const { body } = await b.ask('GET /api/rooms/:id', { id: room });
    expect(JSON.stringify(body)).not.toContain('my words');
    expect((await talk(b, room, 'next')).body.n).toBeGreaterThan(900);
  });
});
