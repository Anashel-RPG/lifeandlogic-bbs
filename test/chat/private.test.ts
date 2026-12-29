// follows: proof
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newPerson } from '#hub-core/vault/person';
import { personAt, roomAt } from '../../workers/bbs/src/ask';
import { KEPT, PATIENCE } from '../../workers/bbs/src/chat/rule';
import { Room } from '../../workers/bbs/src/index';
import { env, HOUR, type Member } from '../kit';
import { asks, due, enter, inRoom, known, later, listen, make, plant, settled, SOON, talk, upgrade } from './kit';

let a: Member, b: Member, c: Member;
beforeEach(async () => {
  for (const how of ['log', 'error'] as const) vi.spyOn(console, how).mockImplementation(() => undefined);
  [a, b, c] = [await known('Alma'), await known('Bruno'), await known('Chloe')];
});
afterEach(() => vi.restoreAllMocks());

const invite = (by: Member, room: string, who: Member | string) => by.ask('POST /api/rooms/:id/invite', { id: room }, { person: typeof who === 'string' ? who : who.num });
const waiting = async (who: Member) => (await who.ask('GET /api/invitations')).body.rows;
const laid = async (who: Member) => (await who.ask('GET /api/mail')).body.rows;
const answer = (who: Member, id: string, yes: boolean) => who.ask('POST /api/invitations/:id', { id }, { yes });
/** Every door of a room, as somebody calls it: the status and the exact bytes. */
async function everyDoor(who: Member, room: string): Promise<string[]> {
  const post = (path: string, body: unknown, method = 'POST') => who.fetch(`/api/rooms/${room}${path}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const all = [await who.fetch(`/api/rooms/${room}`), await who.fetch(`/api/rooms/${room}?after=0`), await post('/lines', { id: 'line-0000', text: 'x' }), await post('/invite', { person: b.num }),
    await post('/leave', {}), await post('', {}, 'DELETE'), await asks(who, room)];
  return Promise.all(all.map(async (one) => `${one.status} ${await one.text()}`));
}

describe('a private room', () => {
  it('is not found by a stranger, by its link or by any door, and the answer is the one of a room that never was', async () => {
    const room = await make(a, 'Our talk');
    expect(room).toMatchObject({ hidden: true, mine: true, name: 'Our talk' });
    await talk(a, room.id, 'a secret');
    const never = await everyDoor(c, 'r-thisoneneverwas');
    expect(await everyDoor(c, room.id)).toEqual(never);
    expect(new Set(never.map((one) => one.slice(0, 3)))).toEqual(new Set(['404']));
    // Somebody who was invited and has not answered is a stranger too.
    expect((await invite(a, room.id, c)).status).toBe(200); await due(room.id);
    expect(await everyDoor(c, room.id)).toEqual(never);
    expect((await a.ask('GET /api/rooms/:id', { id: room.id })).body.lines.map((l) => l.text)).toEqual(['a secret']);
  });
  it('B declines and the room hears nothing; B accepts a second invitation and enters; nobody else can', async () => {
    const room = await make(a, 'Our talk'), mine = await enter(a, room.id); await settled(mine);
    const before = [...mine.heard];
    await invite(a, room.id, b); await due(room.id);
    const [first] = await waiting(b);
    expect(first).toMatchObject({ room: room.id, name: 'Our talk', from: { id: a.num, name: 'Alma' } });
    expect(await answer(b, first!.id, false)).toMatchObject({ status: 200, body: { room: null } });
    await due(b, room.id); await settled(mine);
    expect(mine.heard.filter((t) => t !== 'ok')).toEqual(before.filter((t) => t !== 'ok'));
    expect(JSON.stringify((await a.ask('GET /api/rooms/:id', { id: room.id })).body)).not.toContain('Bruno');
    expect((await b.ask('GET /api/rooms/:id', { id: room.id })).status).toBe(404);
    // The invitation that was declined opens nothing any more.
    expect(await answer(b, first!.id, true)).toMatchObject({ status: 409, body: { why: 'changed' } });
    expect((await b.ask('GET /api/rooms/:id', { id: room.id })).status).toBe(404);

    await invite(a, room.id, b); await due(room.id);
    const [second] = await waiting(b);
    expect(second!.id).not.toBe(first!.id);
    expect(await answer(b, second!.id, true)).toMatchObject({ status: 200, body: { room: room.id } });
    expect(await answer(b, second!.id, true)).toMatchObject({ status: 200, body: { room: room.id } }); // the same press twice
    const theirs = await enter(b, room.id); await settled(theirs, mine);
    expect(mine.names()).toEqual(['Alma', 'Bruno']);
    await talk(b, room.id, 'here I am'); await settled(mine);
    expect(mine.lines().at(-1)).toMatchObject({ text: 'here I am' });
    expect((await c.ask('GET /api/rooms/:id', { id: room.id })).status).toBe(404);
    expect((await asks(c, room.id)).status).toBe(404);
    expect(await waiting(b)).toEqual([]);
  });
  it('an answer belongs to the one who was invited, and an object that lies about a yes opens nothing', async () => {
    const room = await make(a, 'Our talk'); await invite(a, room.id, b); await due(room.id);
    const [one] = await waiting(b);
    expect((await answer(c, one!.id, true)).status).toBe(404);
    expect(await waiting(c)).toEqual([]);
    expect(await roomAt(env, room.id).join(room.id, { id: c.num, name: 'Chloe' })).toMatchObject({ refused: 'NOT_FOUND' });
    expect((await c.ask('GET /api/rooms/:id', { id: room.id })).status).toBe(404);
  });
  it('is made once when the same press arrives twice, with the people it invites, and is in the list of who has a place', async () => {
    const body = JSON.stringify({ name: 'Twice', hidden: true, invite: [b.num, b.num] });
    const press = () => a.fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json', 'x-once': 'one-press-0123456789' }, body });
    const [one, two] = [await (await press()).json<{ id: string }>(), await (await press()).json<{ id: string }>()];
    expect(two.id).toBe(one.id);
    await due(one.id);
    expect(await waiting(b)).toHaveLength(1);
    await enter(a, one.id);
    expect((await a.ask('GET /api/rooms')).body.rows).toEqual([{ id: one.id, name: 'Twice', about: '', here: 1 }]);
    expect((await b.ask('GET /api/rooms')).body.rows).toEqual([]);
    await answer(b, (await waiting(b))[0]!.id, true);
    expect((await b.ask('GET /api/rooms')).body.rows.map((r) => r.id)).toEqual([one.id]);
  });
  it('ends for everybody when the one who made it closes it, and for the one who leaves', async () => {
    const room = await make(a, 'Our talk'); await invite(a, room.id, b); await due(room.id); await answer(b, (await waiting(b))[0]!.id, true);
    const mine = await enter(a, room.id), theirs = await enter(b, room.id);
    expect((await b.ask('DELETE /api/rooms/:id', { id: room.id })).status).toBe(403);
    expect((await b.ask('POST /api/rooms/:id/leave', { id: room.id })).status).toBe(200);
    await vi.waitFor(() => { expect(theirs.closed).toEqual([4410]); }, SOON);
    expect(theirs.words().at(-1)).toEqual({ say: 'over' });
    await settled(mine);
    expect(mine.names()).toEqual(['Alma']);
    expect((await b.ask('GET /api/rooms/:id', { id: room.id })).status).toBe(404);
    expect((await a.ask('DELETE /api/rooms/:id', { id: room.id })).status).toBe(200);
    await vi.waitFor(() => { expect(mine.closed).toEqual([4410]); }, SOON);
    expect(mine.words().at(-1)).toEqual({ say: 'over' });
    expect((await a.ask('GET /api/rooms/:id', { id: room.id })).status).toBe(404);
    expect((await a.ask('GET /api/rooms')).body.rows).toEqual([]);
    expect(await inRoom(room.id, (_, s) => ['lines', 'members', 'asks', 'here'].map((t) => s.storage.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n))).toEqual([0, 0, 0, 0]);
    expect(await roomAt(env, room.id).open(room.id, { id: a.num, name: 'Alma' }, { name: 'Again', hidden: true })).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('is over when its last member leaves, and an invitation to it then opens nothing', async () => {
    const room = await make(a, 'Our talk'); await invite(a, room.id, b); await due(room.id);
    const [one] = await waiting(b);
    await a.ask('POST /api/rooms/:id/leave', { id: room.id });
    expect(await answer(b, one!.id, true)).toMatchObject({ status: 200, body: { room: null } });
    expect((await b.ask('GET /api/rooms')).body.rows).toEqual([]);
  });
  it('a room of the board ends for nobody, and the operator ends a public room of a member', async () => {
    const ours = await plant(), theirs = await make(a, 'Open', false), secret = await make(a, 'Secret'), end = (id: string, staff: boolean) => roomAt(env, id).end(id, b.num, staff);
    expect(await end(ours, true)).toMatchObject({ refused: 'CLOSED', why: 'kept' });
    expect(await end(theirs.id, false)).toMatchObject({ refused: 'CLOSED' });
    expect(await end(theirs.id, true)).toBe(true);
    expect(await end(secret.id, true)).toMatchObject({ refused: 'NOT_FOUND' });
  });
});

describe('an invitation', () => {
  it('reaches the open pages of the member at once, and goes to the MailBox when nobody answers in two minutes', async () => {
    const page = listen(await b.fetch('/api/line', { headers: upgrade })), room = await make(a, 'Our talk', true, [b]);
    await due(room.id);
    await vi.waitFor(() => { expect(page.heard.join()).toContain('"invited"'); }, SOON);
    await due(b);
    expect(await laid(b)).toEqual([]);
    later(PATIENCE + 1000); await due(b); await due(b);
    expect(await laid(b)).toHaveLength(1);
  });
  it('waits in the MailBox of a member who is away, once, in their language', async () => {
    const away = await known('Dario', { lang: 'fr' }), room = await make(a, 'Our talk', true, [away]);
    await due(room.id, away, away);
    const [one] = await waiting(away);
    const rows = await laid(away), read = async () => (await away.ask('GET /api/mail/:id', { id: rows[0]!.id })).body;
    expect(rows).toMatchObject([{ id: `invited-${one!.id}`, way: 'in', who: 'Alma', subject: 'Invitation à clavarder\u00a0: Our talk', unread: true }]);
    expect(await read()).toMatchObject({ from: { id: a.num, name: 'Alma' }, to: [{ kind: 'person', id: away.num }], invitation: { kind: 'room', id: one!.id, answered: null } });
    const { body } = await read();
    expect(body).toContain('Voici une invitation dans le salon de clavardage «\u00a0Our talk\u00a0».');
    expect(body).not.toContain('Alma'); // the signature names her, and it leaves with her account
    expect(await answer(away, one!.id, true)).toMatchObject({ body: { room: room.id } });
    expect((await read()).invitation).toMatchObject({ answered: 'yes' });
  });
  it('an answer given in time leaves no letter, and two invitations to the same room wait as one', async () => {
    listen(await b.fetch('/api/line', { headers: upgrade }));
    const room = await make(a, 'Our talk', true, [b]); await due(room.id); await invite(a, room.id, b); await due(room.id);
    const all = await waiting(b);
    expect(all).toHaveLength(1);
    await answer(b, all[0]!.id, false);
    later(PATIENCE + 1000); await due(b);
    expect(await laid(b)).toEqual([]);
  });
  it('accepted while the room is silent opens the room later, and the room is then in the list of the member', async () => {
    const room = await make(a, 'Our talk', true, [b]); await due(room.id);
    const [one] = await waiting(b), silent = vi.spyOn(Room.prototype, 'join').mockImplementation(() => { throw new Error('no answer'); });
    expect((await answer(b, one!.id, true)).status).toBe(503);
    // Their page reads its list meanwhile. The room does not know them yet, so its row leaves.
    expect((await b.ask('GET /api/rooms')).body.rows).toEqual([]);
    silent.mockRestore();
    later(HOUR); await due(b);
    expect((await b.ask('GET /api/rooms/:id', { id: room.id })).status).toBe(200);
    expect((await b.ask('GET /api/rooms')).body.rows.map((r) => r.id)).toEqual([room.id]);
  });
  it('of somebody whom B blocked never reaches B, and A hears exactly what A hears for anybody else', async () => {
    expect((await b.ask('POST /api/people/:id/block', { id: a.num })).status).toBe(200);
    const room = await make(a, 'Our talk'), bytes = async (who: Member) => {
      const r = await a.fetch(`/api/rooms/${room.id}/invite`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ person: who.num }) });
      return `${r.status} ${await r.text()}`;
    };
    expect(await bytes(b)).toBe(await bytes(c));
    await due(room.id, b, c);
    expect(await waiting(b)).toEqual([]);
    expect(await waiting(c)).toHaveLength(1);
    expect([await laid(b), (await laid(c)).length]).toEqual([[], 1]);
    expect(await inRoom(room.id, (_, s) => s.storage.sql.exec('SELECT COUNT(*) AS n FROM owed').one().n)).toBe(0); // nothing is tried again for ever
  });
  it('is refused for a member who is not available for chat, for nobody, for oneself, and then nothing is made', async () => {
    expect((await b.ask('PUT /api/desk/settings', {}, { chat: false })).status).toBe(200);
    const room = await make(a, 'Our talk');
    expect(await invite(a, room.id, b)).toMatchObject({ status: 409, body: { why: 'closed' } });
    expect((await invite(a, room.id, newPerson())).status).toBe(404);
    expect((await invite(a, room.id, 'someone@example.com')).status).toBe(404);
    expect(await invite(a, room.id, a)).toMatchObject({ status: 409, body: { why: 'who' } });
    const before = (await a.ask('GET /api/rooms')).body.rows.length;
    expect(await a.ask('POST /api/rooms', {}, { name: 'With both', hidden: true, invite: [c.num, b.num] })).toMatchObject({ status: 409, body: { why: 'closed' } });
    expect((await a.ask('GET /api/rooms')).body.rows).toHaveLength(before);
    expect(await waiting(c)).toEqual([]);
    expect((await a.ask('POST /api/rooms', {}, { name: ' ', hidden: true })).status).toBe(400);
  });
  it('that nobody answered leaves after 30 days, on both sides', async () => {
    const room = await make(a, 'Our talk', true, [b]); await due(room.id, b);
    const [one] = await waiting(b);
    later(KEPT + 1000); await due(b, room.id);
    const { rows } = { rows: await personAt(env, b.num).invitations(b.num) };
    expect(rows).toEqual([]);
    expect(await personAt(env, b.num).answer(b.num, one!.id, true)).toMatchObject({ refused: 'NOT_FOUND' });
    expect(await roomAt(env, room.id).join(room.id, { id: b.num, name: 'Bruno' })).toMatchObject({ refused: 'NOT_FOUND' });
  });
});
