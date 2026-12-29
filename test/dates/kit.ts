// follows: proof
// What the tests of the calendar share: a plain date, and the neighbours' methods that are played while they are not the subject.
import { runInDurableObject } from 'cloudflare:test';
import { vi } from 'vitest';
import { refuse } from '#hub-core/door/refusal';
import { personAt } from '../../workers/bbs/src/ask';
import type { Incoming, Trail } from '../../workers/bbs/src/inside';
import { Board, Conference, Desk, Person } from '../../workers/bbs/src/index';
import type { DateRow, NewDate } from '../../workers/bbs/src/shapes/dates';
import { env, ring, type Member } from '../kit';

export const at = (iso: string): number => Date.parse(iso);
export const date = (more: Partial<NewDate> = {}): NewDate => ({ id: 'x', title: 'Tea and modems', place: 'Room 5', note: 'Bring a cable.', starts: at('2027-02-10T15:00:00Z'), ends: at('2027-02-10T16:00:00Z'), day: null, zone: 'America/Toronto', colour: 1, invite: [], ...more });

/** The letters that each member received, as `receive` of the mail was asked to keep them, and the lines of the log. */
export const box = new Map<string, Incoming[]>(), log: Trail[] = [];
/** Who may do what in a played conference. */
export const roles = new Map<string, readonly string[]>();
export function play(): void {
  box.clear(); log.length = 0; roles.clear();
  vi.spyOn(Person.prototype, 'receive').mockImplementation(function (this: Person, num, letter) { box.set(num, [...(box.get(num) ?? []), letter]); return 'kept'; });
  vi.spyOn(Person.prototype, 'profile').mockImplementation(function (this: Person, num) {
    const facts = (this as unknown as { facts: { name: string } | null }).facts;
    return facts ? { id: num, name: facts.name, location: '', about: '', picture: null, since: 0, online: null, chat: false, blocked: false } : refuse('NOT_FOUND');
  });
  vi.spyOn(Conference.prototype, 'may').mockImplementation((id, who, act) => (roles.get(`${id} ${who ?? 'visitor'}`)?.includes(act) ? 'reader' : refuse('NOT_FOUND')));
  vi.spyOn(Desk.prototype, 'note').mockImplementation((_desk, line) => { log.push(line); return true; });
  vi.spyOn(Board.prototype, 'tree').mockReturnValue({ v: 1, conferences: [], rooms: [] });
  vi.spyOn(Person.prototype, 'places').mockReturnValue([]);
}
export const put = async (m: Member, id: string, more: Partial<NewDate> = {}) => m.ask('PUT /api/dates/:id', { id }, date(more));
export const list = async (m: Member, from: string, to: string, more: { conference?: string; next?: string } = {}): Promise<readonly DateRow[]> => {
  const { status, body } = await m.ask('GET /api/dates', {}, { from: at(from), to: at(to), ...more });
  if (status !== 200) throw new Error(`the calendar answers ${status} ${JSON.stringify(body)}`);
  return body.rows;
};
export const titles = async (m: Member, from: string, to: string): Promise<string[]> => (await list(m, from, to)).map((d) => d.title);
/** Looks inside the object of a member. */
export const inside = <T>(num: string, look: (person: Person, state: DurableObjectState) => T | Promise<T>): Promise<T> => runInDurableObject(personAt(env, num), (person, state) => look(person as unknown as Person, state));
export const rows = (num: string, sql: string, ...given: string[]): Promise<Record<string, SqlStorageValue>[]> => inside(num, (_, state) => state.storage.sql.exec(sql, ...given).toArray());
/** Rings until these members owe nothing more. The clock of the platform may be serving an alarm at the same moment, and then a ring alone does not wait for it. */
export async function settle(...all: readonly Member[]): Promise<void> {
  for (let i = 0; i < 100; i++) {
    await ring(...all.map((m) => personAt(env, m.num)));
    const owed = await Promise.all(all.map((m) => rows(m.num, 'SELECT kind FROM owed')));
    if (owed.every((one) => !one.length)) return;
    await scheduler.wait(50);
  }
}
