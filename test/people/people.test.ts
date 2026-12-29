// follows: proof, door, owner
import { listDurableObjectIds, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import { nameOf } from '../../hub-core/object/name';
import { newPerson } from '../../hub-core/vault/person';
import { conferenceAt, directoryAt, personAt } from '../../workers/bbs/src/ask';
import type { Stored } from '../../workers/bbs/src/inside';
import { Directory } from '../../workers/bbs/src/people/directory';
import type { Settings } from '../../workers/bbs/src/shapes/desk';
import type { Facts } from '../../workers/bbs/src/sign/person';
import { caller, env, member, ring, visitor, type Member } from '../kit';
import { operator } from '../ops/help';

/** What the tests reach inside a member's object. */
interface Inside {
  facts: Facts; present(yes: boolean): void; blocks(who: string | null): boolean; drops(who: string): { gone: number; more: boolean }; glance(): { blocked: readonly string[] };
  places(num: string): unknown; usesFile(file: string): boolean; stored(ids: readonly string[]): unknown; settings: Settings; settled(was: Settings, now: Settings): void;
  parts(): Record<string, (next: string | null) => Promise<{ rows: { kind: string; value: unknown }[]; files: Stored[] }>>;
}
const inside = <T>(who: Member, work: (object: Inside, state: DurableObjectState) => T): Promise<Awaited<T>> => runInDurableObject(personAt(env, who.num), async (o,
  state) => await work(o as unknown as Inside, state)) as Promise<Awaited<T>>;
/** Settings changed as the desk does: the choice is written, and each layer hears it in the same change. */
const choose = async (who: Member, change: Partial<Settings>): Promise<void> => {
  await inside(who, (o, { storage }) => {
    const was = o.settings, kept = storage.kv.get<object>('settings');
    storage.kv.put('settings', { ...kept, ...change });
    o.settled(was, { ...was, ...change });
  });
  await ring(personAt(env, who.num));
};
const word = (): string => [...crypto.getRandomValues(new Uint8Array(8))].map((n) => String.fromCharCode(97 + (n % 26))).join('');
/** A member as the sign-up makes them: the name is claimed. */
const joined = async (first: string): Promise<Member> => {
  const one = await member(`${first} ${word()}`);
  expect(await directoryAt(env).claim('directory', one.num, one.name)).toBe(true);
  return one;
};
const found = async (who: Member, q: string) => (await who.ask('GET /api/people', {}, { q })).body.rows.map((r) => r.id);
const text = { location: '', about: '' };
const picture = (id: string, type: Stored['type']): Stored => ({ id, key: `files/${id}`, name: `me.${type}`, size: 10, type, print: 'x' });

describe('My Profile', { timeout: 60_000 }, () => {
  it('is found by two parts of the name in either order, without accents, and opens the same profile', async () => {
    const [a, b] = [await joined('Zoé'), await joined('Bob')], last = a.name.split(' ')[1]!.slice(0, 6);
    await choose(a, { listed: true, online: true, chat: true });
    expect(await found(b, `zo ${last}`)).toEqual([a.num]);
    expect(await found(b, `${last.toUpperCase()} ZOE`)).toEqual([a.num]);
    await a.ask('PUT /api/people/me', {}, { name: a.name, location: 'Lévis,\n Québec', about: 'I build radios.\nWrite to me.' });
    expect((await b.ask('GET /api/people/:id', { id: a.num })).body).toMatchObject({ id: a.num, name: a.name, location: 'Lévis, Québec', about: 'I build radios.\nWrite to me.', picture: null,
      online: false, chat: true, blocked: false });
    await ring(personAt(env, a.num));
    expect((await b.ask('GET /api/people', {}, { q: a.name })).body.rows).toEqual([{ id: a.num, name: a.name, location: 'Lévis, Québec', online: false, chat: true }]);
  });

  it('takes a new name at once, with the same session, and refuses a name that is empty, kept, or somebody else\'s', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')], name = `Rose ${word()}`;
    await choose(a, { listed: true });
    const before = (await a.ask('GET /api/people/:id', { id: a.num })).body;
    for (const [bad, status, why] of [['', 400, 'empty'], [b.name, 409, 'taken'], [b.name.toUpperCase(), 409, 'taken'], ['Operator', 409, 'kept'], ['<b>', 400, 'letters']] as const) {
      const no = await a.ask('PUT /api/people/me', {}, { name: bad, location: 'Elsewhere', about: 'Lost' });
      expect([no.status, no.body.why], bad).toEqual([status, why]);
    }
    expect((await a.ask('GET /api/people/:id', { id: a.num })).body).toEqual(before);
    expect((await a.ask('PUT /api/people/me', {}, { ...text, name })).body.name).toBe(name);
    expect((await a.ask('PUT /api/people/me', {}, { ...text, name })).status).toBe(200);
    expect((await a.ask('GET /api/people/:id', { id: a.num })).body.name).toBe(name);
    await ring(personAt(env, a.num));
    expect(await found(b, name)).toEqual([a.num]);
    expect(await found(b, a.name)).toEqual([]);
    expect((await b.ask('PUT /api/people/me', {}, { ...text, name: a.name })).body.why).toBe('taken'); // the name left a moment ago
    expect((await a.ask('PUT /api/people/me', {}, { ...text, name: a.name })).status).toBe(200);
  });

  it('gives a word that the board keeps to an operator alone, and the Directory still says Alex for « alex »', async () => {
    const op = await operator(), a = await joined('Alex'), name = `Night Desk Operator ${word()}`;
    expect((await a.ask('PUT /api/people/me', {}, { ...text, name })).body).toMatchObject({ error: 'CHANGED', why: 'kept' });
    expect((await op.ask('PUT /api/people/me', {}, { ...text, name })).body).toMatchObject({ name });
    await ring(personAt(env, op.num));
    // The name is told to the Directory again at each visit, and stays.
    expect(await directoryAt(env).claim('directory', op.num, name, true)).toBe(true);
    await choose(a, { listed: true });
    expect(await found(op, a.name)).toEqual([a.num]);
  });
  it('goes back to the name that the member still has when the change was cut after the claim', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')], lost = `Rose ${word()}`, real = Directory.prototype.claim;
    const cut = vi.spyOn(Directory.prototype, 'claim').mockImplementation(function (this: Directory, all, num, name) { const answer = real.call(this, all, num, name);
      if (name === lost) throw new Error('cut'); return answer; });
    expect((await a.ask('PUT /api/people/me', {}, { ...text, name: lost })).status).not.toBe(200);
    cut.mockRestore();
    await ring(personAt(env, a.num));
    const current = await runInDurableObject(directoryAt(env), (_, { storage }) => storage.sql.exec<{ name: string }>('SELECT name FROM names WHERE num = ? AND until IS NULL', a.num).one().name);
    expect(current).toBe(a.name);
    expect((await a.ask('GET /api/people/:id', { id: a.num })).body.name).toBe(a.name);
    expect((await b.ask('PUT /api/people/me', {}, { ...text, name: a.name })).body.why).toBe('taken');
  });

  it('shows one of the member\'s own pictures, and refuses any other file', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')], all = [picture('one', 'png'), picture('two', 'pdf')];
    const play = () => inside(a, (o) => { o.stored = (ids) => ({ files: all.filter((f) => ids.includes(f.id)), waiting: [] }); });
    await play();
    for (const bad of ['two', 'three', '../x']) expect((await a.ask('PUT /api/people/me', {}, { ...text, name: a.name, picture: bad })).body, bad).toMatchObject({ error: 'BAD_REQUEST', why: 'type' });
    await a.ask('PUT /api/people/me', {}, { ...text, name: a.name, picture: 'one' });
    const seen = (await b.ask('GET /api/people/:id', { id: a.num })).body.picture;
    expect(seen).toEqual({ id: 'one', name: 'me.png', size: 10, type: 'png', print: 'x', path: `/files/people/${a.num}/one` });
    expect(await inside(a, (o) => [o.usesFile('one'), o.usesFile('two')])).toEqual([true, false]);
    await a.ask('PUT /api/people/me', {}, { name: a.name, location: 'Here', about: '' });
    expect((await b.ask('GET /api/people/:id', { id: a.num })).body.picture?.id).toBe('one');
    const stub = personAt(env, a.num);
    expect(await stub.profileFor(a.num)).toMatchObject({ about: { id: a.num, name: a.name }, text: 'Here', files: [{ id: 'one' }] });
    await a.ask('PUT /api/people/me', {}, { ...text, name: a.name, picture: null });
    expect((await b.ask('GET /api/people/:id', { id: a.num })).body.picture).toBeNull();
  });

  it('is emptied by the operator, and keeps its name', async () => {
    const a = await joined('Ann'), stub = personAt(env, a.num);
    await a.ask('PUT /api/people/me', {}, { name: a.name, location: 'Here', about: 'Words' });
    expect(await stub.shutProfile(a.num, 'fold')).toBe(true);
    expect((await a.ask('GET /api/people/:id', { id: a.num })).body.about).toBe('Words');
    expect(await stub.shutProfile(a.num, 'remove')).toBe(true);
    expect(await stub.shutProfile(a.num, 'open')).toBe(true);
    expect((await a.ask('GET /api/people/:id', { id: a.num })).body).toMatchObject({ name: a.name, location: '', about: '' });
    expect(await stub.shutProfile(newPerson(), 'remove')).toEqual({ refused: 'NOT_FOUND' });
  });

  it('is one « not found » for nobody, for somebody who has no name yet and for a number badly written', async () => {
    const a = await joined('Ann'), without = await member('', { standing: 'new' }), gone = await member(`Gone ${word()}`, { standing: 'leaving' });
    const answers = await Promise.all([newPerson(), without.num, gone.num, 'x', '..%2f'].map((id) => a.ask('GET /api/people/:id', { id })));
    expect(answers.map((r) => [r.status, r.body.error, r.body.why])).toEqual(answers.map(() => [404, 'NOT_FOUND', undefined]));
    // Nothing was made for the number badly written, and an object does stand for the member who asks.
    const made = (await listDurableObjectIds(env.PEOPLE)).map(String), idOf = (num: string): string => String(env.PEOPLE.idFromName(nameOf(num)));
    expect([made.includes(idOf(a.num)), made.includes(idOf('x'))]).toEqual([true, false]);
  });
});

describe('the choice to be listed and seen', { timeout: 60_000 }, () => {
  it('starts at no, and takes the member out of every list when it goes back to no', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')];
    await inside(b, (o) => { o.present(true); }); await ring(personAt(env, b.num));
    expect(await found(a, b.name)).toEqual([]);
    // Each choice alone reaches the Directory.
    await choose(b, { listed: true });
    expect(await found(a, b.name)).toEqual([b.num]);
    await choose(b, { listed: false });
    expect(await found(a, b.name)).toEqual([]);
    await choose(b, { listed: true, online: true, chat: true });
    expect(await found(a, b.name)).toEqual([b.num]);
    const here = async () => (await a.ask('GET /api/people/online')).body.rows.filter((r) => r.id === b.num);
    expect(await here()).toEqual([{ id: b.num, name: b.name, location: '', online: true, chat: true }]);
    await choose(b, { chat: false });
    expect(await here()).toMatchObject([{ chat: false }]);
    await inside(b, (o) => { o.present(false); }); await ring(personAt(env, b.num));
    expect(await here()).toEqual([]);
    expect((await a.ask('GET /api/people/:id', { id: b.num })).body.online).toBe(false);
    await inside(b, (o) => { o.present(true); }); await ring(personAt(env, b.num));
    await choose(b, { listed: false, online: false });
    expect([await found(a, b.name), await here()]).toEqual([[], []]);
    expect((await a.ask('GET /api/people/:id', { id: b.num })).body).toMatchObject({ name: b.name, online: null, chat: false });
  });

  it('a suspended member leaves the lists, and comes back with the end of the suspension', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')], set = async (standing: Facts['standing']) => { await inside(b, (o) => { o.facts = { ...o.facts, standing }; });
      await ring(personAt(env, b.num)); };
    await choose(b, { listed: true, online: true, chat: true });
    await set('suspended');
    expect(await found(a, b.name)).toEqual([]);
    expect((await a.ask('GET /api/people/:id', { id: b.num })).body).toMatchObject({ online: null, chat: false });
    expect((await b.ask('PUT /api/people/me', {}, { ...text, name: 'Any Name' })).status).toBe(403);
    await set('member');
    expect(await found(a, b.name)).toEqual([b.num]);
  });

  it('a visit repairs a Directory that forgot the member', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')];
    await choose(b, { listed: true });
    await runInDurableObject(directoryAt(env), (_, { storage }) => { for (const table of ['names', 'people', 'words']) storage.sql.exec(`DELETE FROM ${table} WHERE num = ?`, b.num); });
    await inside(b, (o) => { o.present(true); }); await ring(personAt(env, b.num));
    expect(await found(a, b.name)).toEqual([b.num]);
    expect((await a.ask('PUT /api/people/me', {}, { ...text, name: b.name })).body.why).toBe('taken');
  });

  it('nobody but a member reads the Directory or a profile', async () => {
    const a = await joined('Ann'), people = [visitor, caller({ cookie: '__Host-session=nothing' }), await member('', { standing: 'new' }), await member(`Sue ${word()}`, { standing: 'suspended' })];
    for (const who of people) for (const door of ['GET /api/people', 'GET /api/people/online', 'GET /api/people/blocked', 'GET /api/people/:id', 'PUT /api/people/me',
      'POST /api/people/:id/block', 'DELETE /api/people/:id/block'] as const) {
      expect([401, 403], `${door} ${who.name}`).toContain((await who.ask(door, { id: a.num })).status);
    }
  });
});

describe('a block', { timeout: 60_000 }, () => {
  it('is known by its author alone, holds once, and ends when they say so', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')];
    const seenByA = (await a.ask('GET /api/people/:id', { id: b.num })).body;
    expect((await b.ask('POST /api/people/:id/block', { id: a.num })).body).toEqual({ ok: true });
    expect((await b.ask('POST /api/people/:id/block', { id: a.num })).body).toEqual({ ok: true });
    expect((await b.ask('GET /api/people/blocked')).body).toMatchObject({ rows: [{ id: a.num, name: a.name }], next: null });
    expect((await b.ask('GET /api/people/:id', { id: a.num })).body.blocked).toBe(true);
    expect((await a.ask('GET /api/people/:id', { id: b.num })).body).toEqual(seenByA);
    expect(await inside(b, (o) => [o.blocks(a.num), o.blocks(null), o.glance().blocked])).toEqual([true, false, [a.num]]);
    expect(await inside(a, (o) => [o.blocks(b.num), o.glance().blocked])).toEqual([false, []]);
    // The trace that the end of A's account follows, and that no door says.
    expect(await inside(a, (_, { storage }) => storage.sql.exec('SELECT place, id FROM traces').toArray())).toEqual([{ place: 'person', id: b.num }]);
    // And the author's own, that the end of B's account follows to A.
    expect(await inside(b, (_, { storage }) => storage.sql.exec('SELECT place, id FROM traces').toArray())).toEqual([{ place: 'person', id: a.num }]);
    await b.ask('DELETE /api/people/:id/block', { id: a.num }); await b.ask('DELETE /api/people/:id/block', { id: a.num });
    expect((await b.ask('GET /api/people/blocked')).body.rows).toEqual([]);
  });
  it('shows the name of today', async () => {
    const [a, b] = [await joined('Ann'), await joined('Bob')], name = `Rose ${word()}`;
    await b.ask('POST /api/people/:id/block', { id: a.num });
    await a.ask('PUT /api/people/me', {}, { ...text, name });
    expect((await b.ask('GET /api/people/blocked')).body.rows).toMatchObject([{ id: a.num, name }]);
  });
  /** A private conference of `by`, with a place for each of the others, as the doors make it. */
  async function secret(by: Member, name: string, ...to: Member[]): Promise<string> {
    const { status, body } = await by.ask('POST /api/conferences', {}, { name, about: '', parent: null, hidden: true, supervised: false });
    expect([status, body.error]).toEqual([200, undefined]);
    for (const one of to) await place(by, body.id, one, 'contributor');
    return body.id;
  }
  async function place(by: Member, id: string, one: Member, role: 'contributor' | 'controller' | 'reader' | 'none'): Promise<void> {
    const { status, body } = await by.ask('PUT /api/conferences/:id/rights', { id }, { person: one.num, role });
    expect([status, body.error]).toEqual([200, undefined]);
    await ring(conferenceAt(env, id)); await ring(personAt(env, one.num));
  }
  const placesOf = async (who: Member): Promise<string[]> => (await inside(who, (o) => o.places(who.num)) as readonly { conference: string }[]).map((one) => one.conference);
  it('drops the place in a private conference that this person gives, and they hear nothing', async () => {
    const [a, b, c] = [await joined('Ann'), await joined('Bob'), await joined('Cat')];
    await b.ask('POST /api/people/:id/block', { id: a.num });
    const mean = await secret(a, 'I know you', b, c);
    expect([await placesOf(b), await placesOf(c)]).toEqual([[], [mean]]);
    // Nobody else's list says it: the author of the conference reads that both have a place.
    const { rows } = (await a.ask('GET /api/conferences/:id/rights', { id: mean })).body;
    expect(rows.map((row) => row.who.id).sort()).toEqual([a.num, b.num, c.num].sort());
    // A new name brings it back to nobody, and neither does a second controller.
    expect((await a.ask('PUT /api/conferences/:id', { id: mean }, { name: 'Look behind you' })).status).toBe(200);
    await place(a, mean, c, 'controller');
    await ring(conferenceAt(env, mean)); await ring(personAt(env, b.num));
    expect(await placesOf(b)).toEqual([]);
    // From somebody else, the place is a place.
    await place(c, mean, b, 'reader');
    expect(await placesOf(b)).toEqual([mean]);
    // And the blocked one, a controller among two, changes its role without taking it away.
    await place(a, mean, b, 'contributor');
    expect(await placesOf(b)).toEqual([mean]);
  });
  it('takes away the places in the private conferences that this person controls alone, and leaves the others', async () => {
    const [a, b, c] = [await joined('Ann'), await joined('Bob'), await joined('Cat')];
    const mean = await secret(a, 'Only mine', b), shared = await secret(a, 'With Cat', b, c), other = await secret(c, 'Of Cat', a, b);
    await place(a, shared, c, 'controller');
    expect((await placesOf(b)).sort()).toEqual([mean, shared, other].sort());
    await b.ask('POST /api/people/:id/block', { id: a.num });
    await ring(personAt(env, b.num));
    expect((await placesOf(b)).sort()).toEqual([shared, other].sort());
  });
  it('is refused for oneself and for nobody', async () => {
    const a = await joined('Ann');
    expect((await a.ask('POST /api/people/:id/block', { id: a.num })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'who' });
    expect((await a.ask('POST /api/people/:id/block', { id: newPerson() })).status).toBe(404);
    // The object refuses by itself too, whatever the door let through.
    expect(await personAt(env, a.num).block(a.num, a.num, a.name)).toMatchObject({ refused: 'BAD_REQUEST', why: 'who' });
    expect((await a.ask('GET /api/people/blocked')).body.rows).toEqual([]);
  });
  it('comes by pages, leaves with the account of the other side, and is in the copy of the author\'s account', async () => {
    const a = await joined('Ann'), many = Array.from({ length: 60 }, newPerson), stub = personAt(env, a.num);
    for (const [i, num] of many.entries()) await stub.block(a.num, num, `Name ${i}`);
    const first = await a.ask('GET /api/people/blocked'), second = await a.ask('GET /api/people/blocked', {},
      undefined).then(() => a.fetch(`/api/people/blocked?next=${encodeURIComponent(first.body.next!)}`)).then((r) => r.json<{ rows: { id: string }[]; next: null }>());
    expect(new Set([...first.body.rows, ...second.rows].map((r) => r.id)).size).toBe(60);
    expect(second.next).toBeNull();
    // The row of the block, and the trace to that person.
    expect(await inside(a, (o, { storage }) => [o.drops(many[0]!), o.drops(many[0]!), storage.sql.exec('SELECT 1 FROM traces WHERE id = ?', many[0]!).toArray().length]))
      .toEqual([{ gone: 2, more: false }, { gone: 0, more: false }, 0]);
    const { profile, blocked } = await inside(a, async (o) => ({ profile: await o.parts().profile!(null), blocked: await o.parts().blocked!(null) }));
    expect(profile.rows).toMatchObject([{ kind: 'profile', value: { name: a.name, listed: false, online: false, chat: false } }]);
    expect(blocked.rows).toHaveLength(50);
  });
});
