// follows: proof
import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { personAt, roomAt } from '../../workers/bbs/src/ask';
import { CLOSED, FELL, SIGNED, SILENT } from '../../workers/bbs/src/chat/rule';
import { Person, Room } from '../../workers/bbs/src/index';
import { env, type Member } from '../kit';
import { asks, due, enter, inRoom, later, member, plant, settled, signing, SOON, talk } from './kit';

let a: Member, b: Member, room: string;
beforeEach(async () => {
  for (const how of ['log', 'error'] as const) vi.spyOn(console, how).mockImplementation(() => undefined);
  [a, b, room] = [await member('Alma'), await member('Bruno'), await plant()];
});
afterEach(() => vi.restoreAllMocks());
const shown = (lines: readonly { text: string; kind: string; who: { name: string } }[]) => lines.map((l) => l.text || `${l.who.name} ${l.kind}`);

describe('a line that is cut and comes back', () => {
  it('a closed laptop leaves the list within 60 seconds, and hears on its return each line it missed, once and in order', async () => {
    const mine = await enter(a, room), laptop = await enter(b, room);
    await talk(a, room, 'before'); await settled(mine, laptop);
    const held = laptop.lines().at(-1)!.n;
    // The laptop says nothing more: no close, no word. Alma's page goes on giving its sign.
    later(SILENT + 1000);
    await signing(room, a);
    await due(room); await settled(mine);
    expect(mine.names()).toEqual(['Alma']);
    expect(shown(mine.lines()).at(-1)).toBe('Bruno left');
    expect(SILENT + 1000).toBeLessThan(60_000);
    for (const text of ['missed one', 'missed two', 'missed three']) await talk(a, room, text);
    const back = await enter(b, room, held); await signing(room, a, b);
    later(SIGNED); await due(room); await settled(back, mine);
    expect(shown(back.lines())).toEqual(['Bruno left', 'missed one', 'missed two', 'missed three', 'Bruno came']);
    expect(back.names()).toEqual(['Alma', 'Bruno']);
    expect(shown(mine.lines()).filter((t) => t.startsWith('Bruno'))).toEqual(['Bruno came', 'Bruno left', 'Bruno came']);
  });
  it('a laptop whose network only sends leaves within 60 seconds too, however often its page opens a line, and comes back at its first sign', async () => {
    const mine = await enter(a, room); let deaf = await enter(b, room); await settled(mine, deaf); await signing(room, a);
    const began = Date.now(), held = deaf.lines().at(-1)!.n, moves = () => shown(mine.lines()).filter((t) => t.startsWith('Bruno'));
    let left = Infinity;
    // The page hears no answer: it gives up its line after ten seconds, waits a little longer each time, and opens another one. The room receives each of them.
    for (const wait of [1000, 2000, 4000, 8000, 15_000, 15_000, 15_000]) {
      deaf.line.close(1000); await vi.waitFor(() => { expect(deaf.closed.length).toBe(1); }, SOON);
      later(wait); await due(room); deaf = await enter(b, room, held);
      later(9000); await due(room); await settled(mine);
      if (!mine.names().includes('Bruno')) left = Math.min(left, Date.now() - began);
    }
    expect(left).toBeLessThan(60_000);
    expect(mine.names()).toEqual(['Alma']);
    expect(moves()).toEqual(['Bruno came', 'Bruno left']);
    const back = await enter(b, room, held); await signing(room, a, b);
    later(SIGNED); await due(room); await settled(mine, back);
    expect(back.names()).toEqual(['Alma', 'Bruno']);
    expect(moves()).toEqual(['Bruno came', 'Bruno left', 'Bruno came']);
  });
  it('a line that never answers and never closes wakes the room once in 25 seconds at most, and an empty room sleeps', async () => {
    const mine = await enter(a, room); await enter(b, room); await settled(mine); await signing(room, a);
    const next = () => inRoom(room, (_, s) => (s.storage.kv.get<Record<string, { at: number | null }>>('due')?.here?.at ?? Infinity) - Date.now());
    later(SILENT + 1000); await due(room); await settled(mine);
    expect(mine.names()).toEqual(['Alma']);
    expect(await next()).toBeGreaterThanOrEqual(25_000);
    await signing(room); later(SILENT + 1000); await due(room);
    expect((await a.ask('GET /api/rooms/:id', { id: room })).body.here).toEqual([]);
    expect(await next()).toBe(Infinity);
  });
  it('the room looks again when the oldest sign could be too old, so nobody has to ask', async () => {
    await enter(b, room);
    const look = () => inRoom(room, (_, s) => {
      const { at, retry } = s.storage.kv.get<Record<string, { at: number | null; retry: number }>>('due')?.here ?? {};
      return (at ?? retry ?? Infinity) - Date.now();
    });
    expect(await look()).toBeGreaterThan(0);
    expect(await look()).toBeLessThanOrEqual(FELL);
    later(10_000);
    await due(room);
    expect((await a.ask('GET /api/rooms/:id', { id: room })).body.here).toHaveLength(1); // nobody leaves after ten seconds
  });
  it('a page that comes back in a few seconds never left, and nobody hears of it', async () => {
    const mine = await enter(a, room), first = await enter(b, room); await settled(mine, first);
    const held = first.lines().at(-1)!.n;
    first.line.close(1001);
    await vi.waitFor(async () => { expect(await inRoom(room, (_, s) => s.storage.sql.exec('SELECT leaves FROM here WHERE who = ?', b.num).one().leaves)).not.toBeNull(); }, SOON);
    await talk(a, room, 'meanwhile');
    const back = await enter(b, room, held); await settled(back, mine);
    expect(shown(back.lines())).toEqual(['meanwhile']);
    later(CLOSED + 1000); await due(room); await settled(mine);
    expect(mine.names()).toEqual(['Alma', 'Bruno']);
    expect(shown(mine.lines())).toEqual(['Alma came', 'Bruno came', 'meanwhile']);
  });
  it('a window that closed leaves the list after five seconds, and another window of the same person keeps them there', async () => {
    const mine = await enter(a, room), one = await enter(b, room), two = await enter(b, room); await settled(mine, one, two);
    one.line.close(1000);
    await vi.waitFor(() => { expect(one.closed).toEqual([1000]); }, SOON);
    later(CLOSED + 1000); await due(room); await settled(mine);
    expect(mine.names()).toEqual(['Alma', 'Bruno']);
    two.line.close(1000);
    await vi.waitFor(() => { expect(two.closed).toEqual([1000]); }, SOON);
    later(CLOSED + 2000); await due(room); await settled(mine);
    expect(mine.names()).toEqual(['Alma']);
  });
  it('a new release closes every line: nothing said is lost, and nobody is said to have left', async () => {
    const mine = await enter(a, room), theirs = await enter(b, room); await talk(a, room, 'before the release'); await settled(mine, theirs);
    const held = theirs.lines().at(-1)!.n;
    await evictDurableObject(roomAt(env, room), { webSockets: 'close' });
    await talk(a, room, 'during the release');
    const [backA, backB] = [await enter(a, room, held), await enter(b, room, held)]; await settled(backA, backB);
    expect(shown(backB.lines())).toEqual(['during the release']);
    expect(shown(backA.lines())).toEqual(['during the release']);
    expect(backB.names()).toEqual(['Alma', 'Bruno']);
  });
  it('after a release, somebody who never comes back leaves too', async () => {
    const mine = await enter(a, room); await enter(b, room); await settled(mine);
    await evictDurableObject(roomAt(env, room), { webSockets: 'close' });
    const back = await enter(a, room, 2);
    later(FELL + 1000);
    await signing(room, a);
    await due(room); later(FELL + 1000);
    await due(room); await settled(back);
    expect(back.names()).toEqual(['Alma']);
  });
});

describe('a session that ends', () => {
  it('a suspended member writes no line and keeps no open one, even when the gate let them in a moment before', async () => {
    const theirs = await enter(b, room); await settled(theirs);
    // The gate has said yes, and the suspension is written before the door goes on.
    const { talks } = Person.prototype;
    vi.spyOn(Person.prototype, 'talks').mockImplementationOnce(function (this: Person, ...asked) { this.standing(b.num, 'suspended', 'a test'); return talks.apply(this, asked); });
    expect((await talk(b, room, 'after the suspension')).status).toBe(401);
    expect(await inRoom(room, (_, s) => s.storage.sql.exec("SELECT COUNT(*) AS n FROM lines WHERE kind = 'said'").one().n)).toBe(0);
    await due(b);
    await vi.waitFor(() => { expect(theirs.closed).toEqual([4401]); }, SOON);
  });
  it('a line that opens while the session ends is closed, though the word of the end reached the room first', async () => {
    const open = Room.prototype.fetch;
    vi.spyOn(Room.prototype, 'fetch').mockImplementationOnce(async function (this: Room, request: Request) {
      await runInDurableObject(personAt(env, b.num), (p) => { (p as unknown as Person).standing(b.num, 'suspended', 'a test'); });
      await due(b);
      return open.call(this, request);
    } as unknown as typeof open);
    expect((await asks(b, room)).status).toBe(401);
    expect(await inRoom(room, (_, s) => s.getWebSockets().filter((line) => line.readyState === WebSocket.OPEN).length)).toBe(0);
  });
  it('a device that is signed out hears nothing more of the room, and the others there go on', async () => {
    const mine = await enter(a, room), theirs = await enter(b, room); await settled(mine, theirs);
    const { rows } = (await b.ask('GET /api/sessions')).body;
    expect((await b.ask('POST /api/sessions/end', {}, { id: rows[0]!.id })).status).toBe(200);
    await due(b);
    await vi.waitFor(() => { expect(theirs.closed).toEqual([4401]); }, SOON);
    await talk(a, room, 'after the end'); await settled(mine);
    expect(shown(theirs.lines())).not.toContain('after the end');
    expect(mine.names()).toEqual(['Alma']);
    expect((await b.ask('GET /api/rooms/:id', { id: room })).status).toBe(401);
  });
  it('the end of a session closes the lines of that session alone', async () => {
    const theirs = await enter(b, room), own = await inRoom(room, (_, s) => (s.getWebSockets()[0]!.deserializeAttachment() as { session: string }).session);
    expect(await roomAt(env, room).close(room, b.num, 'f'.repeat(64))).toBe(true);
    await settled(theirs);
    expect(theirs.closed).toEqual([]);
    expect(await roomAt(env, room).close(room, a.num, own)).toBe(true); // somebody else's session
    await settled(theirs);
    expect(await roomAt(env, room).close(room, b.num, own)).toBe(true);
    await vi.waitFor(() => { expect(theirs.closed).toEqual([4401]); }, SOON);
  });
});
