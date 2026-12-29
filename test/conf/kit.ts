// follows: proof
// What the tests of the conferences share: the neighbours that are played while they are not the subject, a conference, a post as the mail sends it, and a real line.
import { runInDurableObject } from 'cloudflare:test';
import { expect, vi } from 'vitest';
import { isRefusal, refuse } from '#hub-core/door/refusal';
import { conferenceAt } from '../../workers/bbs/src/ask';
import type { Decided, NewPost, Posted, Stored, Trail, Words } from '../../workers/bbs/src/inside';
import { Board, Conference, Desk, Index, Person } from '../../workers/bbs/src/index';
import type { Num, Role } from '../../workers/bbs/src/shapes/base';
import type { Branch, ConferenceView, NewConference } from '../../workers/bbs/src/shapes/conf';
import type { ConferenceSays } from '../../workers/bbs/src/shapes/lines';
import { env, ring, type Member } from '../kit';

export const tree = new Map<string, Branch>(), moves: { id: string; last: number; at: number }[] = [], words = new Map<string, Words>(), log: Trail[] = [], told: (Decided & { to: Num })[] = [], waits: [string, string, number, boolean][] = [];
export const board = { holdNew: false };
/** The members of the list of operators, by their cookie. */
export const operators = new Set<string>();
/** The members who are on the list of operators when a post is written, by their number. */
export const listed = new Set<Num>();
/** When each member joined, for those who are new. */
export const since = new Map<Num, number>();
/** The conferences of this test and of those before it. An alarm of an earlier one can ring late, and its words are not for this test. */
export const mine = new Set<string>(), before = new Set<string>();
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const said = (list: { push(one: never): unknown }) => (_desk: string, ...one: unknown[]) => { if (![...before].some((id) => JSON.stringify(one).includes(id))) list.push((one.length === 1 ? one[0] : one) as never); return true as const; };
export function play(): void {
  for (const id of mine) before.add(id);
  for (const one of [tree, words, operators, listed, since, mine]) one.clear();
  for (const one of [moves, log, told, waits]) one.length = 0;
  board.holdNew = false;
  vi.spyOn(Board.prototype, 'plant').mockImplementation((_board, branch) => { if (!before.has(branch.id)) tree.set(branch.id, branch); return true; });
  vi.spyOn(Board.prototype, 'uproot').mockImplementation((_board, id) => { tree.delete(id); return true; });
  vi.spyOn(Board.prototype, 'moved').mockImplementation((_board, id, last, at) => { if (!before.has(id)) moves.push({ id, last, at }); return true; });
  vi.spyOn(Board.prototype, 'settings').mockImplementation(() => ({ signUps: true, holdNew: board.holdNew }));
  vi.spyOn(Index.prototype, 'learn').mockImplementation((_all, one) => { if (!before.has(one.conference)) words.set(`${one.conference} ${one.n}`, one); return true; });
  vi.spyOn(Index.prototype, 'unlearn').mockImplementation((_all, id, n) => { for (const key of words.keys()) if (n === null ? key.startsWith(`${id} `) : key === `${id} ${n}`) words.delete(key); return true; });
  vi.spyOn(Desk.prototype, 'note').mockImplementation(said(log));
  vi.spyOn(Desk.prototype, 'waits').mockImplementation(said(waits) as never);
  vi.spyOn(Person.prototype, 'operates').mockImplementation((num) => Promise.resolve(listed.has(num)));
  vi.spyOn(Person.prototype, 'decided').mockImplementation((to, what) => { if (!before.has(what.conference)) told.push({ ...what, to }); return true; });
  vi.spyOn(Person.prototype, 'profile').mockImplementation(function (this: Person, num) {
    const facts = (this as unknown as { facts: { name: string; joined: number } | null }).facts;
    return facts ? { id: num, name: facts.name, location: '', about: '', picture: null, since: since.get(num) ?? 0, online: null, chat: false, blocked: false } : refuse('NOT_FOUND');
  });
}
export const NOBODY = 'c-neverexisted';
/** A conference that a member makes by the door. */
export async function make(by: Member, name: string, more: Partial<NewConference> = {}): Promise<ConferenceView> {
  const { status, body } = await by.ask('POST /api/conferences', {}, { name, about: `${name}, for the test`, parent: null, hidden: false, supervised: false, ...more });
  expect([status, body.error]).toEqual([200, undefined]);
  mine.add(body.id);
  await ring(conferenceAt(env, body.id));
  return body;
}
let count = 0;
export const newPost = (by: Pick<Member, 'num' | 'name'>, subject: string, more: Partial<NewPost> = {}): NewPost => ({ id: `l-${++count}`, from: { id: by.num, name: by.name }, subject, body: `The text of ${subject}`, files: [], parent: null, at: Date.now(), ...more });
/** Sends as the mail of a member does, once the message left their outbox. */
export const send = async (id: string, what: NewPost) => conferenceAt(env, id).post(id, what);
export async function post(id: string, by: Pick<Member, 'num' | 'name'>, subject: string, more: Partial<NewPost> = {}): Promise<Posted> {
  const done = await send(id, newPost(by, subject, more));
  if (isRefusal(done)) throw new Error(`refused: ${done.refused}`);
  return done;
}
export const give = (by: Member, id: string, person: Num, role: Role | 'away') => by.ask('PUT /api/conferences/:id/rights', { id }, { person, role });
export const settle = (...ids: string[]) => ring(...ids.map((id) => conferenceAt(env, id)));
export const inConf = <T>(id: string, work: (conference: Conference, state: DurableObjectState) => T | Promise<T>): Promise<T> => runInDurableObject(conferenceAt(env, id) as unknown as DurableObjectStub<Conference>, work);
/** Every word that the object keeps, as one text. */
export const whole = (id: string): Promise<string> => inConf(id, (_, { storage }) => {
  const tables = storage.sql.exec<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'").toArray();
  return JSON.stringify([tables.map(({ name }) => storage.sql.exec(`SELECT * FROM "${name}"`).toArray()), [...storage.kv.list()].filter(([key]) => !key.startsWith('eras'))]);
});
export const file = (name: string, about?: string): Stored => ({ id: `f-${name.replace(/\W/g, '')}`, key: `files/${crypto.randomUUID()}`, name, size: 1000, type: 'txt', print: 'abc', ...(about && { about }) });

export interface Open { readonly line: WebSocket; readonly heard: string[]; readonly closed: number[]; words(): ConferenceSays[] }
export const knock = (who: Member, id: string) => who.fetch(`/api/conferences/${id}/line`, { headers: { upgrade: 'websocket' } });
export async function listen(who: Member, id: string): Promise<Open> {
  const answer = await knock(who, id);
  expect(answer.status).toBe(101);
  const line = answer.webSocket!, heard: string[] = [], closed: number[] = [];
  line.addEventListener('message', (e) => { heard.push(String(e.data)); });
  line.addEventListener('close', (e) => { closed.push(e.code); });
  line.accept();
  return { line, heard, closed, words: () => heard.filter((t) => t !== 'ok').map((t) => JSON.parse(t) as ConferenceSays) };
}
