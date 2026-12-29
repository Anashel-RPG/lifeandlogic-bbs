// follows: proof, owner, door
import { runInDurableObject } from 'cloudflare:test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { refuse } from '#hub-core/door/refusal';
import { drill, insideObject } from '#hub-core/check/kept';
import { personAt } from '../../workers/bbs/src/ask';
import register from '../../workers/bbs/stores.txt?raw';
import { Board, Conference, Person, Room } from '../../workers/bbs/src/index';
import type { Part, Place } from '../../workers/bbs/src/inside';
import type { Branch } from '../../workers/bbs/src/shapes/conf';
import { env, member, ring, visitor, type Member } from '../kit';

const OPEN = 'c-openharbour', CLOSED = 'c-closedcove', NEVER = 'c-neverwasthere';
const branch: Branch = { id: OPEN, name: 'Harbour Watch', parent: null, about: '', icon: 'board', kind: 'talk', open: true, last: 7, at: 1, order: 1 };
const cove: Place = { conference: CLOSED, name: 'The Cove', parent: OPEN, last: 3, hidden: true, role: 'reader' };
/** The members who have a place in the closed conference, played until each test says otherwise. */
let allowed = new Set<string>();
beforeEach(() => {
  vi.restoreAllMocks();
  allowed = new Set();
  vi.spyOn(Board.prototype, 'tree').mockReturnValue({ v: 1, conferences: [branch], rooms: [] });
  vi.spyOn(Conference.prototype, 'last').mockImplementation((id, who) => (id === CLOSED && allowed.has(who) ? { last: 9, at: 5 } : refuse('NOT_FOUND')));
});
interface Inner {
  says(words: unknown): void; owe(kind: string, target: string, ref: string): void; drops(who: string): { gone: number; more: boolean };
  parts(): Record<string, (next: string | null) => Promise<Part>>;
}
const inner = (object: unknown) => object as Inner;
/** What every page of this member hears while `act` runs. */
async function heard(who: Member, act: () => Promise<unknown>): Promise<string[]> {
  const out: string[] = [], spy = vi.spyOn(Person.prototype as unknown as Inner, 'says');
  spy.mockImplementation(function (this: { num: string }, words) { if (this.num === who.num) out.push((words as { say: string }).say); });
  await act();
  spy.mockRestore();
  return out;
}
const deskOf = async (who: Member) => (await who.ask('GET /api/desk')).body;

describe('the doors of the Desktop', () => {
  it('are closed to a visitor, to a new person and to a suspended one', async () => {
    const fresh = await member('', { standing: 'new' }), out = await member('Bo Heron', { standing: 'suspended' });
    for (const [who, closed] of [[visitor, 401], [fresh, 403], [out, 403]] as const) {
      const all = [await who.ask('GET /api/desk'), await who.ask('PUT /api/desk/settings', {}, { single: true }), await who.ask('PUT /api/desk/layout', {}, { key: 'stripes-wide', layout: {} }),
        await who.ask('POST /api/desk/marks', {}, { conference: OPEN, all: 1 }), await who.ask('DELETE /api/desk/shortcuts/:id', { id: 'x' })];
      expect(all.map(({ status }) => status)).toEqual(all.map(() => closed));
    }
  });
  it('the object itself refuses a member who was suspended a moment ago, and another number', async () => {
    const a = await member('Ada Lark', { standing: 'suspended' }), b = await member('Bo Heron');
    expect(await personAt(env, a.num).settle(a.num, { single: true })).toEqual({ refused: 'CLOSED' });
    expect(await personAt(env, a.num).mark(b.num, { conference: OPEN, all: 1 })).toEqual({ refused: 'NOT_FOUND' });
    expect(await personAt(env, a.num).places(b.num)).toEqual({ refused: 'NOT_FOUND' });
  });
});

describe('the settings', () => {
  it('follow the member to another computer, and those of somebody else do not move', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron');
    const said = await heard(a, async () => {
      const { body } = await a.ask('PUT /api/desk/settings', {}, { icons: 'enamel', single: true, autoplay: true, remember: false, lang: 'fr' });
      expect(body).toMatchObject({ icons: 'enamel', single: true, autoplay: true, remember: false, lang: 'fr', look: 'stripes' });
    });
    expect(said).toEqual(['desk']);
    expect((await deskOf(a)).settings).toMatchObject({ icons: 'enamel', single: true, lang: 'fr', zone: 'America/Toronto' });
    expect((await deskOf(b)).settings).toMatchObject({ icons: 'workshop', single: false, autoplay: false, ownLook: false, remember: true, lang: 'en' });
  });
  it('the same change twice is told once, and a wrong value changes nothing', async () => {
    const a = await member('Ada Lark'), put = (change: object) => a.ask('PUT /api/desk/settings', {}, change);
    expect(await heard(a, async () => { await put({ look: 'early' }); await put({ look: 'early' }); })).toEqual(['desk']);
    expect(await put({ look: 'office', textSize: 9 })).toMatchObject({ status: 400, body: { error: 'BAD_REQUEST', why: 'textSize' } });
    expect((await deskOf(a)).settings.look).toBe('early');
  });
  it('the layer above hears what was and what is', async () => {
    const a = await member('Ada Lark'), spy = vi.spyOn(Person.prototype as unknown as { settled(was: object, now: object): void }, 'settled');
    await a.ask('PUT /api/desk/settings', {}, { listed: true });
    expect(spy.mock.calls).toEqual([[expect.objectContaining({ listed: false }), expect.objectContaining({ listed: true })]]);
  });
});

describe('the windows', () => {
  const layout = { mail: { rect: [1, 2, 300, 200], zoomed: true, open: 0, kind: 'mail' } } as const;
  it('are kept by look and size of screen, for this member alone', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron');
    for (const key of ['stripes-wide', 'early-phone']) expect((await a.ask('PUT /api/desk/layout', {}, { key, layout })).status).toBe(200);
    expect((await deskOf(a)).layouts).toEqual({ 'stripes-wide': layout, 'early-phone': layout });
    expect((await deskOf(b)).layouts).toEqual({});
    expect((await a.ask('PUT /api/desk/layout', {}, { key: 'mine', layout })).status).toBe(400);
  });
  it('a layout that is far too big is trimmed and kept', async () => {
    const a = await member('Ada Lark'), big = Object.fromEntries(Array.from({ length: 900 }, (_, i) => [`w-${i}`, { rect: [1, 2, 300, 200] as const, zoomed: false, given: { id: 'x'.repeat(300) } }]));
    expect((await a.ask('PUT /api/desk/layout', {}, { key: 'office-wide', layout: big })).status).toBe(200);
    const kept = Object.keys((await deskOf(a)).layouts['office-wide']!);
    expect([kept.length > 30, kept.length <= 80, kept.at(-1)]).toEqual([true, true, 'w-899']);
  });
  it('the other sessions hear it, and the one that wrote it does not', async () => {
    const a = await member('Ada Lark');
    const told = await runInDurableObject(personAt(env, a.num), async (object, state) => {
      const { lines } = object as unknown as { lines: { take(request: Request): Response } }, got: string[] = [];
      for (const person of ['one', 'two']) {
        const seat = { account: a.num, person, rights: ['member'], until: Date.now() + 60_000 };
        const line = lines.take(new Request('https://object/line?at=0', { headers: { upgrade: 'websocket', 'x-seat': JSON.stringify(seat) } })).webSocket!;
        line.accept();
        line.addEventListener('message', ({ data }) => { if (String(data).includes('"desk"')) got.push(person); });
      }
      expect(state.getWebSockets()).toHaveLength(2);
      object.arrange(a.num, 'stripes-wide', layout, 'one');
      object.arrange(a.num, 'stripes-wide', layout, 'one');
      await new Promise((done) => { setTimeout(done, 50); });
      return got;
    });
    expect(told).toEqual(['two']);
  });
});

describe('a window that names a member', () => {
  const box = { rect: [1, 2, 300, 200], zoomed: false } as const;
  const on = (num: string, left = 1) => ({ person: { ...box, rect: [left, 2, 300, 200] as const, open: 0, kind: 'person', given: { id: num } } });
  const put = (who: Member, layout: object, key = 'stripes-wide') => who.ask('PUT /api/desk/layout', {}, { key, layout } as never);
  const traces = (num: string) => runInDurableObject(personAt(env, num), (_, state) => state.storage.sql.exec("SELECT id FROM traces WHERE place = 'person'").toArray().map(({ id }) => id));
  const keeps = (who: Member, num: string) => runInDurableObject(personAt(env, who.num), (_, state) => JSON.stringify(insideObject('Person', state.storage)).includes(num));
  it('leaves a trace on both sides, and twenty saves make one call', async () => {
    const gil = await member('Gil Tern'), dana = await member('Dana Reed'), went = vi.spyOn(Person.prototype, 'went');
    for (let i = 1; i <= 20; i++) { expect((await put(gil, on(dana.num, i))).status).toBe(200); if (i % 5 === 0) await ring(personAt(env, gil.num)); }
    // A save that comes while the first call is on its way asks for it once more. Nothing after that does.
    expect([1, 2]).toContain(went.mock.calls.length);
    for (const call of went.mock.calls) expect(call).toEqual([dana.num, 'person', gil.num]);
    expect([await traces(dana.num), await traces(gil.num)]).toEqual([[gil.num], [dana.num]]);
  });
  it('is told even when only this side had a trace, such as one left by an earlier block', async () => {
    const gil = await member('Gil Tern'), dana = await member('Dana Reed');
    await personAt(env, gil.num).went(gil.num, 'person', dana.num);
    await put(gil, on(dana.num));
    await ring(personAt(env, gil.num));
    expect(await traces(dana.num)).toEqual([gil.num]);
  });
  it('is saved when the number is nobody’s, and then it closes, without a second question', async () => {
    const gil = await member('Gil Tern'), nobody = `p_${'0'.repeat(32)}`, asked = vi.spyOn(Person.prototype, 'profile');
    expect((await put(gil, { mail: box, ...on(nobody) })).status).toBe(200);
    await ring(personAt(env, gil.num));
    for (let i = 2; i < 9; i++) { expect((await put(gil, { mail: { ...box, zoomed: i % 2 === 0 }, ...on(nobody, i) })).status).toBe(200); await ring(personAt(env, gil.num)); }
    expect(asked).toHaveBeenCalledTimes(1);
    expect(Object.keys((await deskOf(gil)).layouts['stripes-wide']!)).toEqual(['mail']);
    expect([await traces(nobody), await traces(gil.num)]).toEqual([[], []]);
  });
  it('is told later when their object is silent', async () => {
    const gil = await member('Gil Tern'), dana = await member('Dana Reed'), silent = vi.spyOn(Person.prototype, 'went').mockReturnValue(refuse('TRY_AGAIN'));
    expect((await put(gil, on(dana.num))).status).toBe(200);
    await ring(personAt(env, gil.num));
    expect([await traces(gil.num), (await deskOf(gil)).layouts['stripes-wide']]).toEqual([[], on(dana.num)]);
    silent.mockRestore();
    await runInDurableObject(personAt(env, gil.num), (object, { storage }) => {
      storage.sql.exec('UPDATE owed SET next = 0');
      (object as unknown as { wakeFor(job: string): void }).wakeFor('outbox');
    });
    await ring(personAt(env, gil.num));
    expect([await traces(gil.num), await traces(dana.num)]).toEqual([[dana.num], [gil.num]]);
  });
  it('closes on two devices when they leave, and a page that still shows it does not bring it back', async () => {
    const gil = await member('Gil Tern'), dana = await member('Dana Reed');
    await put(gil, { mail: box, ...on(dana.num) });
    await put(gil, on(dana.num), 'office-phone');
    await ring(personAt(env, gil.num));
    const said = await heard(gil, async () => { expect(await personAt(env, gil.num).forget(gil.num, dana.num)).toEqual({ gone: 3, more: false }); });
    expect(said).toEqual(['desk']);
    expect((await deskOf(gil)).layouts).toEqual({ 'stripes-wide': { mail: box }, 'office-phone': {} });
    await put(gil, on(dana.num, 9));
    expect(await keeps(gil, dana.num)).toBe(false);
  });
  it('the report of a line keeps no name, and a drawing is never chosen for a number', async () => {
    const gil = await member('Gil Tern'), dana = await member('Dana Reed');
    await put(gil, { report: { ...box, kind: 'report', given: { kind: 'line', room: 'r-main', line: '4', name: 'Dana Reed' } } });
    await gil.ask('PUT /api/desk/settings', {}, { deskIcons: { [`person:${dana.num}`]: 'airmail', mail: 'help' } });
    expect(await deskOf(gil)).toMatchObject({ layouts: { 'stripes-wide': { report: { given: { kind: 'line', room: 'r-main', line: '4' } } } } });
    expect([await keeps(gil, dana.num), await keeps(gil, 'Dana Reed')]).toEqual([false, false]);
  });
  it('a shortcut leaves its trace on both sides too', async () => {
    const gil = await member('Gil Tern'), dana = await member('Dana Reed');
    expect((await gil.ask('POST /api/desk/shortcuts', {}, { kind: 'person', target: dana.num, name: 'x', icon: 'address' })).status).toBe(200);
    expect([await traces(dana.num), await traces(gil.num)]).toEqual([[gil.num], [dana.num]]);
  });
});

describe('the shortcuts', () => {
  it('one for each thing, with the drawing chosen, and removing it leaves the unread state as it is', async () => {
    const a = await member('Ada Lark'), pin = (icon: string) => a.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: OPEN, name: 'Anything', icon });
    const first = (await pin('board')).body, again = (await pin('flag')).body;
    expect((await pin('no-such-drawing')).status).toBe(400);
    expect(first).toMatchObject({ kind: 'conference', target: OPEN, name: 'Harbour Watch', icon: 'board' });
    expect(again).toEqual({ ...first, icon: 'flag' });
    await a.ask('POST /api/desk/marks', {}, { conference: OPEN, read: [1, 2] });
    await a.ask('PUT /api/desk/settings', {}, { deskIcons: { [`shortcut:${first.id}`]: 'airmail', mail: 'help' } });
    expect((await deskOf(a)).shortcuts).toEqual([again]);
    for (let i = 0; i < 2; i++) expect((await a.ask('DELETE /api/desk/shortcuts/:id', { id: first.id })).status).toBe(200);
    expect(await deskOf(a)).toMatchObject({ shortcuts: [], settings: { deskIcons: { mail: 'help' } }, marks: [{ conference: OPEN, upto: 2 }] });
    expect(Object.keys((await deskOf(a)).settings.deskIcons)).toEqual(['mail']);
  });
  it('a closed conference and one that never existed give the same answer to who has no place', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron');
    allowed.add(a.num);
    await personAt(env, a.num).seat(a.num, cove);
    const pin = async (who: Member, target: string) => {
      const { status, body } = await who.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target, name: 'Guess', icon: 'board' });
      return { status, body };
    };
    expect(await pin(a, CLOSED)).toMatchObject({ status: 200, body: { name: 'The Cove' } });
    expect(await pin(b, CLOSED)).toEqual({ status: 404, body: { error: 'NOT_FOUND' } });
    expect(await pin(b, NEVER)).toEqual(await pin(b, CLOSED));
    expect((await deskOf(b)).shortcuts).toEqual([]);
  });
  it('a person who left takes their shortcut and their windows with them, and they knew who kept their name', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron');
    vi.spyOn(Person.prototype, 'profile').mockReturnValue({ id: b.num, name: 'Bo Heron', location: '', about: '', picture: null, since: 1, online: null, chat: false, blocked: false });
    const went = vi.spyOn(Person.prototype, 'went');
    await a.ask('POST /api/desk/shortcuts', {}, { kind: 'person', target: b.num, name: 'x', icon: 'address' });
    expect(went).toHaveBeenCalledWith(b.num, 'person', a.num);
    const box = { rect: [1, 2, 300, 200], zoomed: false } as const;
    await a.ask('PUT /api/desk/layout', {}, { key: 'stripes-wide', layout: { mail: box, [`person-${b.num}`]: box, report: { ...box, given: { id: b.num } } } });
    await ring(personAt(env, a.num));
    // The shortcut, two windows, and the trace of this side.
    expect(await runInDurableObject(personAt(env, a.num), (object) => inner(object).drops(b.num))).toEqual({ gone: 4, more: false });
    expect(await deskOf(a)).toMatchObject({ shortcuts: [], layouts: { 'stripes-wide': { mail: box } } });
    expect(await runInDurableObject(personAt(env, a.num), (object, state) => JSON.stringify(insideObject('Person', state.storage)).includes(b.num))).toBe(false);
    expect(await runInDurableObject(personAt(env, a.num), (object) => inner(object).drops(b.num))).toEqual({ gone: 0, more: false });
  });
  it('a room says its own name, and one that this member may not enter is not found', async () => {
    const a = await member('Ada Lark');
    const view = vi.spyOn(Room.prototype, 'view').mockReturnValue({ id: 'r-main', name: 'Public Chat', about: '', hidden: false, here: [], lines: [], last: 0, more: false, mine: false });
    expect((await a.ask('POST /api/desk/shortcuts', {}, { kind: 'room', target: 'r-main', name: 'x', icon: 'chat' })).body.name).toBe('Public Chat');
    view.mockReturnValue(refuse('NOT_FOUND'));
    expect((await a.ask('POST /api/desk/shortcuts', {}, { kind: 'room', target: 'r-other', name: 'x', icon: 'chat' })).status).toBe(404);
  });
  it('two hundred at most, and the answer says that the Desktop is full', async () => {
    const a = await member('Ada Lark');
    const last = await runInDurableObject(personAt(env, a.num), (object) => {
      for (let i = 0; i < 200; i++) object.pin(a.num, { kind: 'folder', target: `f${i}`, name: 'Boats', icon: 'folder' });
      return object.pin(a.num, { kind: 'folder', target: 'one-more', name: 'Boats', icon: 'folder' });
    });
    expect(last).toEqual({ refused: 'BAD_REQUEST', why: 'full' });
    expect((await deskOf(a)).shortcuts).toHaveLength(200);
  });
});

describe('the places', () => {
  it('a place shows on the Desktop with the newest number, and every page hears that the right changed', async () => {
    const a = await member('Ada Lark'), home = personAt(env, a.num);
    allowed.add(a.num);
    expect(await heard(a, async () => { await home.seat(a.num, cove); await home.seat(a.num, cove); })).toEqual(['rights', 'desk']);
    expect((await deskOf(a)).seats).toEqual([{ conference: CLOSED, name: 'The Cove', parent: OPEN, last: 9 }]);
    expect(await home.places(a.num)).toEqual([cove]);
    expect(await heard(a, async () => { await home.seat(a.num, { ...cove, last: 4 }); })).toEqual(['desk']);
  });
  it('a conference that is silent keeps its last known number, and one that says « not found » leaves the Desktop', async () => {
    const a = await member('Ada Lark');
    await personAt(env, a.num).seat(a.num, cove);
    expect((await deskOf(a)).seats).toEqual([]);
    vi.spyOn(Conference.prototype, 'last').mockReturnValue(refuse('TRY_AGAIN'));
    expect((await deskOf(a)).seats).toMatchObject([{ conference: CLOSED, last: 3 }]);
  });
  it('a role of their own in an open conference is a place, and the Desktop does not show it twice', async () => {
    const a = await member('Ada Lark'), place: Place = { ...cove, conference: OPEN, hidden: false, role: 'moderator' };
    await personAt(env, a.num).seat(a.num, place);
    expect([(await deskOf(a)).seats, await personAt(env, a.num).places(a.num)]).toEqual([[], [place]]);
  });
  it('a place that is taken back leaves with its shortcut, and what was read is there if it returns', async () => {
    const a = await member('Ada Lark'), home = personAt(env, a.num);
    allowed.add(a.num);
    await home.seat(a.num, cove);
    await a.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: CLOSED, name: 'x', icon: 'board' });
    await a.ask('POST /api/desk/marks', {}, { conference: CLOSED, read: [1] });
    expect(await heard(a, async () => { await home.unseat(a.num, CLOSED); await home.unseat(a.num, CLOSED); })).toEqual(['rights', 'desk']);
    expect(await deskOf(a)).toMatchObject({ seats: [], shortcuts: [], marks: [{ conference: CLOSED, upto: 1 }] });
  });
  it('the lobby line closes when a hidden conference comes or goes, and for nothing else', async () => {
    const a = await member('Ada Lark'), home = personAt(env, a.num), owe = vi.spyOn(Person.prototype as unknown as Inner, 'owe').mockReturnValue();
    const count = () => owe.mock.calls.filter(([kind]) => kind === 'desk:lobby').length;
    await home.seat(a.num, { ...cove, conference: OPEN, hidden: false });
    expect(count()).toBe(0);
    await home.seat(a.num, cove);
    expect(count()).toBe(1);
    await home.seat(a.num, { ...cove, role: 'moderator' });
    expect(count()).toBe(1);
    await home.unseat(a.num, CLOSED);
    expect(count()).toBe(2);
  });
  it('a number that belongs to nobody gets no place, and each conference is written for the end of the account', async () => {
    const a = await member('Ada Lark'), nobody = `p_${'0'.repeat(32)}`;
    expect(await personAt(env, nobody).seat(nobody, cove)).toEqual({ refused: 'NOT_FOUND' });
    await personAt(env, a.num).seat(a.num, cove);
    await personAt(env, a.num).unseat(a.num, CLOSED);
    expect(await runInDurableObject(personAt(env, a.num), (_, state) => state.storage.sql.exec('SELECT place, id FROM traces').toArray())).toEqual([{ place: 'conference', id: CLOSED }]);
  });
});

describe('what is read', () => {
  it('belongs to one member, and the other pages hear it once', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron'), read = () => a.ask('POST /api/desk/marks', {}, { conference: OPEN, read: [1, 3] });
    expect(await heard(a, async () => { await read(); await read(); })).toEqual(['desk']);
    expect((await deskOf(a)).marks).toEqual([{ conference: OPEN, upto: 1, read: [3], unread: [] }]);
    await a.ask('POST /api/desk/marks', {}, { conference: OPEN, all: 7 });
    expect((await deskOf(b)).marks).toEqual([]);
  });
  it('a post marked unread keeps its first reading', async () => {
    const a = await member('Ada Lark'), home = personAt(env, a.num), before = Date.now();
    expect(await home.firstRead(a.num, OPEN, 5)).toBeNull();
    await a.ask('POST /api/desk/marks', {}, { conference: OPEN, read: [5] });
    const first = await home.firstRead(a.num, OPEN, 5);
    expect(first).toBeGreaterThanOrEqual(before);
    await a.ask('POST /api/desk/marks', {}, { conference: OPEN, unread: [5] });
    await new Promise((done) => { setTimeout(done, 5); });
    await a.ask('POST /api/desk/marks', {}, { conference: OPEN, read: [5] });
    expect(await home.firstRead(a.num, OPEN, 5)).toBe(first);
    expect(await home.firstRead(a.num, OPEN, 6)).toBeNull();
  });
  it('a closed conference is asked for the right, and « all » stops at its newest number', async () => {
    const a = await member('Ada Lark'), b = await member('Bo Heron'), all = (who: Member, conference: string) => who.ask('POST /api/desk/marks', {}, { conference, all: 500 });
    allowed.add(a.num);
    expect((await all(a, CLOSED)).status).toBe(200);
    expect((await deskOf(a)).marks).toMatchObject([{ conference: CLOSED, upto: 9 }]);
    for (const answer of [await all(b, CLOSED), await all(b, NEVER)]) expect([answer.status, answer.body]).toEqual([404, { error: 'NOT_FOUND' }]);
    expect((await deskOf(b)).marks).toEqual([]);
  });
  it('one hundred thousand posts read one by one stay one small row, and their first readings stay small', async () => {
    const a = await member('Ada Lark');
    const size = await runInDurableObject(personAt(env, a.num), (object, state) => {
      for (let n = 1; n <= 100_000; n += 5_000) object.mark(a.num, { conference: OPEN, read: Array.from({ length: 5_000 }, (_, i) => n + i) });
      return { bytes: state.storage.sql.databaseSize, mark: state.storage.sql.exec('SELECT upto, ahead, back FROM marks').one() };
    });
    expect(size.mark).toEqual({ upto: 100_000, ahead: '[]', back: '[]' });
    expect(size.bytes).toBeLessThan(3_000_000);
  });
});

describe('the copy and the end', () => {
  it('the copy gives everything once, by pages', async () => {
    const a = await member('Ada Lark');
    await a.ask('PUT /api/desk/layout', {}, { key: 'stripes-wide', layout: { mail: { rect: [1, 2, 300, 200], zoomed: false } } });
    await a.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: OPEN, name: 'x', icon: 'board' });
    await a.ask('POST /api/desk/marks', {}, { conference: OPEN, read: Array.from({ length: 1200 }, (_, i) => i + 1) });
    const rows = await runInDurableObject(personAt(env, a.num), async (object) => {
      const all: Part['rows'][number][] = [];
      let next: string | null = null, pages = 0;
      do { const part: Part = await inner(object).parts().desk!(next); all.push(...part.rows); next = part.next; } while (next && ++pages < 10);
      return all;
    });
    expect(rows.slice(0, 4).map((r) => r.kind)).toEqual(['settings', 'layout', 'shortcut', 'mark']);
    expect(rows.filter((r) => r.kind === 'reading').map((r) => (r.value as { n: number }).n)).toEqual(Array.from({ length: 1200 }, (_, i) => i + 1));
  });
  it('each store of the Desktop has its line in the register', async () => {
    const a = await member('Ada Lark');
    await personAt(env, a.num).seat(a.num, cove);
    await a.ask('PUT /api/desk/settings', {}, { single: true });
    const mine = await runInDurableObject(personAt(env, a.num), (_, state) => {
      const all = Object.entries(insideObject('Person', state.storage));
      return Object.fromEntries(all.filter(([name]) => /\.(settings|layouts|shortcuts|seats|marks|first_reads)$/.test(name)));
    });
    expect(Object.keys(mine)).toHaveLength(6);
    expect(drill(register, a.num, mine)).toEqual([]);
  });
});
