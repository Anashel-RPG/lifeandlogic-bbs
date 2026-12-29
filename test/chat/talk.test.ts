// follows: proof
import { evictDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { roomAt } from '../../workers/bbs/src/ask';
import { KEPT, MOST, STEP } from '../../workers/bbs/src/chat/rule';
import { Board } from '../../workers/bbs/src/board/board';
import { DAY, env, visitor, type Member } from '../kit';
import { asks, due, enter, inRoom, later, listen, make, member, type Open, plant, settled, SOON, talk, upgrade } from './kit';

let a: Member, b: Member;
beforeEach(async () => {
  for (const how of ['log', 'error'] as const) vi.spyOn(console, how).mockImplementation(() => undefined);
  [a, b] = [await member('Alma'), await member('Bruno')];
});
afterEach(() => vi.restoreAllMocks());
const texts = (lines: readonly { text: string; kind: string }[]) => lines.filter((l) => l.kind === 'said').map((l) => l.text);

describe('talk in a room', () => {
  it('two people talk in two rooms at the same time, and each line arrives once, in order, for both', async () => {
    const [one, two] = [await plant('One'), await plant('Two')], open = [await enter(a, one), await enter(b, one), await enter(a, two), await enter(b, two)] as const;
    await Promise.all([
      (async () => { for (const n of [1, 2, 3]) { await talk(a, one, `one a${n}`); await talk(b, one, `one b${n}`); } })(),
      (async () => { for (const n of [1, 2, 3]) { await talk(b, two, `two b${n}`); await talk(a, two, `two a${n}`); } })(),
    ]);
    await settled(...open);
    const [a1, b1, a2, b2] = open.map((o) => texts(o.lines()));
    expect(a1).toEqual(['one a1', 'one b1', 'one a2', 'one b2', 'one a3', 'one b3']);
    expect(b1).toEqual(a1);
    expect(a2).toEqual(['two b1', 'two a1', 'two b2', 'two a2', 'two b3', 'two a3']);
    expect(b2).toEqual(a2);
    for (const o of open) { const n = o.lines().map((l) => l.n); expect(n).toEqual([...new Set(n)].sort((x, y) => x - y)); }
  });
  it('one line, from the moment it is said to the moment the other page has it, takes less than two seconds', async () => {
    const room = await plant(), other = await enter(b, room), started = performance.now();
    await talk(a, room, 'now');
    await vi.waitFor(() => { expect(texts(other.lines())).toEqual(['now']); }, { timeout: 2000, interval: 5 });
    expect(performance.now() - started).toBeLessThan(2000);
  });
  it('a line sent twice with the same id keeps its number and is heard once, and the same id from somebody else is another line', async () => {
    const room = await plant(), open = await enter(b, room), first = await talk(a, room, 'once', 'same-id-1');
    expect((await talk(a, room, 'once', 'same-id-1')).body.n).toBe(first.body.n);
    expect((await talk(b, room, 'mine', 'same-id-1')).body.n).toBe(first.body.n + 1);
    await settled(open);
    expect(texts(open.lines())).toEqual(['once', 'mine']);
  });
  it('says how long to wait after five quick lines, refuses the one that never waits, and that line enters later with its id', async () => {
    const room = await plant(), now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const waits: number[] = [];
    for (let i = 0; i < 10; i++) waits.push((await talk(a, room, `quick ${i}`)).body.wait);
    expect(waits).toEqual([0, 0, 0, 0, 1000, 2000, 3000, 4000, 5000, 6000]);
    expect(await talk(a, room, 'late', 'late-line')).toMatchObject({ status: 429, body: { why: 'slow' } });
    expect((await talk(b, room, 'the pace of one is not the pace of the other')).body.wait).toBe(0);
    later(6000);
    expect(await talk(a, room, 'late', 'late-line')).toMatchObject({ status: 200 });
  });
  it('refuses an empty line and a badly written one, and shortens one of more than 2,000 characters', async () => {
    const room = await plant();
    expect(await talk(a, room, '   ')).toMatchObject({ status: 400, body: { why: 'empty' } });
    expect((await talk(a, room, 'é'.repeat(2001))).status).toBe(200);
    expect((await a.ask('GET /api/rooms/:id', { id: room })).body.lines.map((l) => l.text)).toEqual(['é'.repeat(2000)]);
    expect((await talk(a, room, 'x', 'no')).status).toBe(400);
    expect((await visitor.ask('POST /api/rooms/:id/lines', { id: room }, { id: 'line-0000', text: 'x' })).status).toBe(401);
    const away = await member('Sora', { standing: 'suspended' });
    expect((await talk(away, room, 'x')).status).toBe(403);
    expect((await asks(away, room)).status).toBe(403);
  });
  it('gives the newest lines, the older ones and those that come after a number, always in order', async () => {
    const room = await plant();
    await inRoom(room, (_, s) => {
      for (let n = 1; n <= 450; n++) s.storage.sql.exec("INSERT INTO lines (n, id, who, name, text, at, kind) VALUES (?, ?, 'p_x', 'X', ?, ?, 'said')", n, `i${n}`, `t${n}`, Date.now());
      s.storage.kv.put('last', 450);
    });
    const view = async (ask: { after?: number; before?: number } = {}) => {
      const { body } = await a.ask('GET /api/rooms/:id', { id: room }, ask);
      return [body.lines[0]?.n, body.lines.at(-1)?.n, body.lines.length, body.more, body.last];
    };
    expect(await view()).toEqual([351, 450, 100, true, 450]);
    expect(await view({ before: 101 })).toEqual([1, 100, 100, false, 450]);
    expect(await view({ after: 0 })).toEqual([1, 200, 200, true, 450]);
    expect(await view({ after: 400 })).toEqual([401, 450, 50, false, 450]);
    // The line gives the whole of it, in order, each once.
    const back = await enter(b, room, 0); await settled(back);
    expect(back.lines().slice(0, 450).map((l) => l.n)).toEqual(Array.from({ length: 450 }, (_, i) => i + 1));
  });
  it('sleeps between two lines, and wakes with its people, its lines and its numbers', async () => {
    const room = await plant(), open = [await enter(a, room), await enter(b, room)];
    const { n } = (await talk(a, room, 'before the sleep')).body;
    await settled(...open);
    await evictDurableObject(roomAt(env, room));
    await settled(...open);
    expect((await talk(b, room, 'after the sleep')).body.n).toBe(n + 1);
    await settled(...open);
    for (const o of open) { expect(texts(o.lines())).toEqual(['before the sleep', 'after the sleep']); expect(o.names()).toEqual(['Alma', 'Bruno']); }
  });
});

describe('who is there', () => {
  it('shows each person once, however many windows they have, and hears each one who comes', async () => {
    const room = await plant(), first = await enter(a, room), second = await enter(b, room), again = await enter(b, room);
    await settled(first, second, again);
    for (const o of [first, second, again]) expect(o.names()).toEqual(['Alma', 'Bruno']);
    expect(first.lines().map((l) => [l.kind, l.who.name])).toEqual([['came', 'Alma'], ['came', 'Bruno']]);
    expect((await a.ask('GET /api/rooms/:id', { id: room })).body.here).toEqual([{ id: a.num, name: 'Alma' }, { id: b.num, name: 'Bruno' }]);
  });
  it('says to those who are here that somebody who does not show it came and left, and keeps neither line', async () => {
    const room = await plant(), mine = await enter(a, room), online = (yes: boolean) => b.ask('PUT /api/desk/settings', {}, { online: yes });
    const kept = async () => (await a.ask('GET /api/rooms/:id', { id: room })).body.lines.map((l) => `${l.who.name} ${l.kind}`);
    const visit = async () => {
      const open = await enter(b, room); await settled(open, mine); expect(mine.names()).toEqual(['Alma', 'Bruno']);
      open.line.close(1000); await vi.waitFor(() => { expect(open.closed).toEqual([1000]); }, SOON);
      later(6000); await due(room); await settled(mine); expect(mine.names()).toEqual(['Alma']);
    };
    await online(false); await visit();
    const numbers = mine.lines().map((l) => l.n);
    expect(mine.lines().map((l) => `${l.who.name} ${l.kind}`)).toEqual(['Alma came', 'Bruno came', 'Bruno left']);
    expect(await kept()).toEqual(['Alma came']);
    expect(await inRoom(room, (_, s) => JSON.stringify(s.storage.sql.exec('SELECT * FROM lines').toArray()))).not.toMatch(new RegExp(`Bruno|${b.num}`));
    // No other line takes their numbers: a page keeps each number once.
    expect(new Set(numbers).size).toBe(3);
    expect((await talk(a, room, 'next')).body.n).toBe(Math.max(...numbers) + 1);
    await online(true); await visit();
    expect(await kept()).toEqual(['Alma came', 'Alma said', 'Bruno came', 'Bruno left']);
  });
  it('gives five lines at most to one person, and the oldest one closes', async () => {
    const room = await plant(), open: Open[] = [];
    for (let i = 0; i < 6; i++) open.push(await enter(a, room));
    await vi.waitFor(() => { expect(open[0]!.closed).toEqual([4409]); }, SOON);
    await settled(...open.slice(1));
    expect(open.slice(1).every((o) => o.closed.length === 0)).toBe(true);
    expect((await a.ask('GET /api/rooms/:id', { id: room })).body.here).toHaveLength(1);
  });
  it('has 500 seats: the next person waits, those who are in stay in, and a seat that frees lets them enter', async () => {
    const room = await plant(), mine = await enter(a, room);
    await inRoom(room, (_, s) => { for (let i = 1; i < 500; i++) s.storage.sql.exec('INSERT INTO here (who, name, since, leaves) VALUES (?, ?, ?, ?)', `p_${i}`, `N${i}`, i, Date.now() + DAY); });
    expect(await b.ask('GET /api/rooms/:id', { id: room })).toMatchObject({ status: 429, body: { why: 'full' } });
    expect(await talk(b, room, 'x')).toMatchObject({ status: 429, body: { why: 'full' } });
    expect((await asks(b, room)).status).toBe(429);
    expect((await talk(a, room, 'I am in')).status).toBe(200);
    expect((await asks(a, room)).status).toBe(101);
    await inRoom(room, (_, s) => { s.storage.sql.exec("DELETE FROM here WHERE who = 'p_7'"); });
    const late = await enter(b, room); await settled(late, mine);
    expect(late.names()).toHaveLength(500);
  });
  it('tells the board the number of people of a public room, and nothing of a private one', async () => {
    const told = vi.spyOn(Board.prototype, 'room').mockImplementation(() => true), open = await make(a, 'Open room', false), secret = await make(a, 'Secret room');
    await enter(b, open.id); await enter(a, secret.id);
    later(3000); await due(open.id, secret.id);
    expect(told.mock.calls.map(([, id]) => id)).not.toContain(secret.id);
    expect(told.mock.lastCall).toEqual(['board', open.id, { id: open.id, name: 'Open room', about: '', here: 1 }]);
    expect((await a.ask('DELETE /api/rooms/:id', { id: open.id })).status).toBe(200);
    await due(open.id);
    expect(told.mock.lastCall).toEqual(['board', open.id, null]);
  });
});

describe('the door of the line', () => {
  it('opens for a member, from our own page, on a room that exists', async () => {
    const room = await plant(), status = async (who: Member, headers: Record<string, string>, id = room) => (await who.fetch(`/api/rooms/${id}/line`, { headers })).status;
    expect(await status(a, upgrade)).toBe(101);
    expect(await status(visitor, upgrade)).toBe(401);
    expect(await status(a, { ...upgrade, origin: 'https://evil.example' })).toBe(403);
    expect(await status(a, {})).toBe(400);
    expect(await status(a, upgrade, 'r-nobodyhere')).toBe(404);
  });
  it('takes the person from the session, and nothing that the caller wrote', async () => {
    const room = await plant(), seat = JSON.stringify({ account: room, person: b.num, rights: [], until: Date.now() + DAY, name: 'Bruno', session: 'x' });
    const open = listen(await a.fetch(`/api/rooms/${room}/line`, { headers: { ...upgrade, 'x-seat': seat } })); await settled(open);
    expect(open.names()).toEqual(['Alma']);
    const inside = async (text?: string) => (await roomAt(env, room).fetch('https://object/line', { headers: { ...upgrade, ...(text ? { 'x-seat': text } : {}) } })).status;
    for (const wrong of [undefined, '{}', 'x', seat.replace(room, 'r-other')]) expect(await inside(wrong)).toBe(404);
  });
});

describe('what time takes', () => {
  it('a line of more than 30 days leaves, the newer ones stay, and no number is given twice', async () => {
    const room = await plant(), old = (await talk(a, room, 'old')).body.n;
    later(KEPT - DAY); const second = await talk(await member('Chloe'), room, 'newer'), newer = second.body.n;
    expect(second).toMatchObject({ status: 200, body: { n: old + 1 } });
    later(DAY + 1000); await due(room);
    const c = await member('Dario'), { body } = await c.ask('GET /api/rooms/:id', { id: room });
    expect([old, body.lines.map((l) => l.n), body.last]).toEqual([1, [newer], newer]);
    later(KEPT); await due(room);
    const e = await member('Emi');
    expect((await e.ask('GET /api/rooms/:id', { id: room })).body).toMatchObject({ lines: [], last: newer });
    expect((await talk(e, room, 'again')).body.n).toBe(newer + 1);
  });
  it('a room where people never stop talking keeps its last lines, and no other one', async () => {
    const room = await plant(), last = MOST + 2 * STEP - 1;
    await inRoom(room, (_, { storage }) => {
      storage.sql.exec(`WITH RECURSIVE every (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM every WHERE n < 700) INSERT INTO lines (n, id, who, name, text, at, kind, shut)
        SELECT ? + n, 'busy-' || n, 'p_1', 'Busy', 'words', ?, 'said', NULL FROM every`, 2 * STEP - 650, Date.now());
      storage.kv.put('last', last);
    });
    expect((await talk(a, room, 'one more')).body.n).toBe(last + 1);
    for (let i = 0; i < 3; i++) { later(1500); await due(room); }
    const left = await inRoom(room, (_, { storage }) => storage.sql.exec<{ n: number }>('SELECT n FROM lines ORDER BY n').toArray().map((r) => r.n));
    expect([left[0], left.at(-1), left.length]).toEqual([2 * STEP + 1, last + 1, 51]);
  });
  it('a room that a member made ends after 30 days without a word, and a room of the board stays', async () => {
    const mine = await make(a, 'Forgotten', false), ours = await plant();
    later(KEPT + 1000); await due(mine.id, ours);
    const c = await member('Chloe');
    expect((await c.ask('GET /api/rooms/:id', { id: mine.id })).status).toBe(404);
    expect((await c.ask('GET /api/rooms/:id', { id: ours })).status).toBe(200);
  });
});
