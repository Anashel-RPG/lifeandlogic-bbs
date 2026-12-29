// follows: proof
// A real line to a room, as a page opens it, and the rooms and the clock of these tests.
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { expect, vi } from 'vitest';
import { personAt, roomAt } from '../../workers/bbs/src/ask';
import type { Room } from '../../workers/bbs/src/chat/room';
import type { Line, RoomView } from '../../workers/bbs/src/shapes/chat';
import type { RoomSays } from '../../workers/bbs/src/shapes/lines';
import { env, member as made, type Member } from '../kit';

// The tests of several areas run on one computer at the same time: a slow start is not a fault.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

/** How long a test waits for something that comes by itself. */
export const SOON = { timeout: 30_000 };
/** « Try again » is an answer of a computer that is busy. A page sends the same thing again, and so do these tests. */
async function again<T extends { readonly status: number }>(send: () => Promise<T>): Promise<T> {
  for (let left = 4; ; left--) { const answer = await send(); if (answer.status !== 503 || !left) return answer; }
}

export interface Open { readonly line: WebSocket; readonly heard: string[]; readonly closed: number[]; words(): RoomSays[]; lines(): Line[]; names(): string[] }
/** Listens to the answer of a door that opened a line. */
export function listen(answer: Response): Open {
  expect(answer.status).toBe(101);
  const line = answer.webSocket!, heard: string[] = [], closed: number[] = [];
  line.addEventListener('message', (e) => { heard.push(String(e.data)); });
  line.addEventListener('close', (e) => { closed.push(e.code); });
  line.accept();
  const words = () => heard.filter((t) => t !== 'ok').map((t) => JSON.parse(t) as RoomSays);
  return { line, heard, closed, words, lines: () => words().flatMap((w) => (w.say === 'lines' ? w.lines : [])),
    names: () => words().flatMap((w) => (w.say === 'here' ? [w.here.map((p) => p.name)] : [])).at(-1) ?? [] };
}
export const upgrade = { upgrade: 'websocket' };
export const asks = (who: Member, room: string, after?: number) => who.fetch(`/api/rooms/${room}/line${after === undefined ? '' : `?after=${after}`}`, { headers: upgrade });
export const enter = async (who: Member, room: string, after?: number): Promise<Open> => listen(await asks(who, room, after));
/** Says « here » and waits for the answer: all that the room sent before has then arrived. */
export async function settled(...open: Open[]): Promise<void> {
  for (const { line, heard } of open) {
    const before = heard.filter((t) => t === 'ok').length;
    line.send('here');
    await vi.waitFor(() => { expect(heard.filter((t) => t === 'ok').length).toBe(before + 1); }, SOON);
  }
}
export async function member(...given: Parameters<typeof made>): Promise<Member> {
  const who = await made(...given), one: Member = { ...who, fetch: (path, init) => again(() => who.fetch(path, init)), ask: (door, params, input) => again(() => who.ask(door, params, input)) };
  // A room keeps the coming and the going of those who show when they are online.
  if (!given[1]?.standing) expect((await one.ask('PUT /api/desk/settings', {}, { online: true })).status).toBe(200);
  return one;
}
/** A member who is available for chat and shows when they are online, so that others can invite them. */
export async function known(name: string, more: Parameters<typeof made>[1] = {}): Promise<Member> {
  const who = await member(name, more);
  expect((await who.ask('PUT /api/desk/settings', {}, { online: true, chat: true })).status).toBe(200);
  return who;
}
let rooms = 0;
/** A room of the board itself, as the board plants it. */
export async function plant(name = 'Public Chat', hidden = false): Promise<string> {
  const id = `r-t${String(++rooms).padStart(3, '0')}${crypto.randomUUID().slice(0, 8)}`;
  expect(await roomAt(env, id).open(id, { id: null, name: 'The Test Board' }, { name, about: 'For everybody', hidden })).toMatchObject({ id, name });
  return id;
}
/** A room that a member makes. */
export async function make(by: Member, name: string, hidden = true, invite: readonly Member[] = []): Promise<RoomView> {
  const { status, body } = await by.ask('POST /api/rooms', {}, { name, hidden, invite: invite.map((one) => one.num) });
  expect(status).toBe(200);
  return body;
}
let count = 0;
export const talk = (who: Member, room: string, text: string, id = `line-${String(++count).padStart(6, '0')}`) => who.ask('POST /api/rooms/:id/lines', { id: room }, { id, text });
export const inRoom = <T>(id: string, work: (room: Room, state: DurableObjectState) => T | Promise<T>): Promise<T> => runInDurableObject(roomAt(env, id) as DurableObjectStub<Room>, work);
/** What is due now, once, in a room and at some members. */
export async function due(...of: (string | Member)[]): Promise<void> {
  for (const one of of) await runDurableObjectAlarm(typeof one === 'string' ? roomAt(env, one) : personAt(env, one.num));
}
type Dated = { getWebSocketAutoResponseTimestamp(line: WebSocket): Date | null };
let dated: Dated['getWebSocketAutoResponseTimestamp'] | null = null;
/** From now on, the pages of these people give their sign by the clock that the test moves. Everybody else's keep the time that the platform wrote. Empty: nobody's. */
export const signing = (room: string, ...who: readonly Member[]): Promise<void> => inRoom(room, (_, state) => {
  const proto = Object.getPrototypeOf(state) as Dated, real = dated ??= proto.getWebSocketAutoResponseTimestamp;
  vi.spyOn(proto, 'getWebSocketAutoResponseTimestamp').mockImplementation(function (this: Dated, line) {
    const { person } = line.deserializeAttachment() as { person: string };
    return who.some((one) => one.num === person) ? new Date(Date.now()) : real.call(this, line);
  });
});
/** Moves the clock of the objects. The signs of life keep the real time. */
export const later = (ms: number): void => { const now = Date.now() + ms; vi.spyOn(Date, 'now').mockImplementation(() => now); };
