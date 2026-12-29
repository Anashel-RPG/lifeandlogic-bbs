// follows: proof
// What the tests of the operator's desk share: an operator made as the sign-in makes one, reports, and a look at the rows of an object.
import { runInDurableObject } from 'cloudflare:test';
import { expect } from 'vitest';
import { conferenceAt, deskAt, directoryAt, personAt } from '../../workers/bbs/src/ask';
import type { Desk } from '../../workers/bbs/src/index';
import { holdFor, marksFor } from '../../workers/bbs/src/ops/gate';
import type { Target } from '../../workers/bbs/src/shapes/base';
import type { Case, Decision, Reason, ReportSlip } from '../../workers/bbs/src/shapes/ops';
import { DAY, env, member, ring, type Member } from '../kit';

export const OPERATOR = 'operator@example.com';
export const word = (): string => [...crypto.getRandomValues(new Uint8Array(8))].map((n) => String.fromCharCode(97 + (n % 26))).join('');
/** A member whose name is claimed, as the sign-up leaves them. `days`: since when they are here. */
export async function joined(first: string, days = 0): Promise<Member> {
  const one = await member(`${first} ${word()}`, { joined: Date.now() - days * DAY - 60_000 });
  expect(await directoryAt(env).claim('directory', one.num, one.name)).toBe(true);
  return one;
}
/** The address of the secret signs in: the list gives it its place, and the session keeps what the list gave. */
export async function operator(first = 'Alex'): Promise<Member> {
  const one = await joined(first), marks = await marksFor(env, OPERATOR), hold = marks && await holdFor(env, marks);
  expect(hold).not.toBeNull();
  expect(await personAt(env, one.num).holds(one.num, hold)).toBe(true);
  return one;
}
/** « Try again » is what a crowded machine answers, and the page asks again with the same number. So does a test, three times: a fault that stays is still seen. */
async function patient<T extends { status: number }>(ask: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 3; i++) { const answer = await ask(); if (answer.status !== 503) return answer; }
  return ask();
}
export const id = (): string => crypto.randomUUID();
export const report = (who: Member, target: Target, reason: Reason = 'harass', note = 'Please look at this.', as = id()) =>
  patient(() => who.ask('POST /api/reports', {}, { id: as, target, reason, note }));
export async function reported(who: Member, target: Target, reason?: Reason, note?: string): Promise<ReportSlip> {
  const { status, body } = await report(who, target, reason, note);
  expect([status, body.error, body.why]).toEqual([200, undefined, undefined]);
  return body;
}
export async function caseOf(op: Member, slip: ReportSlip): Promise<Case> {
  for (const state of ['open', 'closed'] as const) {
    const one = (await patient(() => op.ask('GET /api/ops/cases', {}, { state }))).body.rows.find((row) => row.number === slip.number);
    if (one) return one;
  }
  throw new Error('no such case');
}
export const judge = (op: Member, one: string, decision: Decision) => patient(() => op.ask('POST /api/ops/cases/:id', { id: one }, decision));
export const logOf = async (op: Member) => (await patient(() => op.ask('GET /api/ops/log', {}, {}))).body.rows;
export const inDesk = <T>(work: (desk: Desk, state: DurableObjectState) => T | Promise<T>): Promise<T> => runInDurableObject(deskAt(env) as unknown as DurableObjectStub<Desk>, work);
/** Every word that an object keeps, as one text. */
export const whole = (at: DurableObjectStub): Promise<string> => runInDurableObject(at, (_, { storage }) => {
  const tables = storage.sql.exec<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'").toArray();
  return JSON.stringify([tables.map(({ name }) => storage.sql.exec(`SELECT * FROM "${name}"`).toArray()), [...storage.kv.list()]]);
});

/** A conference of the member, that everybody may read and write in. */
export async function conference(by: Member): Promise<string> {
  const { status, body } = await patient(() => by.ask('POST /api/conferences', {}, { name: `Talk ${word()}`, about: 'For the test', parent: null, hidden: false, supervised: false }));
  expect([status, body.error]).toEqual([200, undefined]);
  await ring(conferenceAt(env, body.id));
  return body.id;
}
type Parent = (Target & { kind: 'post' }) | null;
type To = { kind: 'person' | 'conference'; id: string; name: string };
export async function sent(by: Member, to: To | readonly To[], subject: string, body: string, files: string[] = [], parent: Parent = null): Promise<void> {
  const draft = id(), typed = { to: '', cc: '', bcc: '' };
  const first = { id: draft, rev: 0, to: [to].flat() as To[], cc: [], bcc: [], typed, subject, body, files, parent, priority: 'normal' as const, at: Date.now() };
  const saved = await patient(() => by.ask('PUT /api/drafts/:id', { id: draft }, first));
  expect([saved.status, saved.body.error]).toEqual([200, undefined]);
  const gone = await patient(() => by.ask('POST /api/drafts/:id/send', { id: draft }, { rev: saved.body.rev }));
  expect([gone.status, gone.body.error, gone.body.why]).toEqual([200, undefined, undefined]);
  await ring(personAt(env, by.num));
}
export async function post(by: Member, where: string, subject: string, body: string, files: string[] = [], parent: Parent = null): Promise<Target & { kind: 'post' }> {
  await sent(by, { kind: 'conference', id: where, name: 'Talk' }, subject, body, files, parent);
  return postIn(by, where, subject);
}
export async function postIn(by: Member, where: string, subject: string): Promise<Target & { kind: 'post' }> {
  const { rows } = (await patient(() => by.ask('GET /api/conferences/:id/posts', { id: where }))).body;
  return { kind: 'post', conference: where, n: rows.find((row) => row.subject === subject)!.n };
}
export async function letter(by: Member, to: Member, subject: string, body: string): Promise<Target & { kind: 'letter' }> {
  await sent(by, { kind: 'person', id: to.num, name: to.name }, subject, body);
  return { kind: 'letter', id: (await mailbox(to)).find((row) => row.subject === subject)!.id };
}
export const mailbox = async (who: Member) => (await patient(() => who.ask('GET /api/mail', {}, {}))).body.rows;
/** What the desk owes leaves, and arrives. An alarm that the platform has already started cannot be rung again, so this waits for its end. */
export async function settle(...who: Member[]): Promise<void> {
  const due = () => inDesk((_, { storage }) => storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM owed WHERE next <= ?', Date.now() + 1000).one().n);
  for (let i = 0; i < 60; i++) {
    await ring(deskAt(env));
    if (!await due()) break;
    await new Promise((done) => setTimeout(done, 200));
  }
  await ring(...who.map((one) => personAt(env, one.num)));
}
