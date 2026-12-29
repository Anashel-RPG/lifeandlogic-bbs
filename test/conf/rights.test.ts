// follows: proof
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt, from, personAt } from '../../workers/bbs/src/ask';
import { isIcon } from '../../workers/bbs/src/icons';
import { ROLES, type Page, type Role } from '../../workers/bbs/src/shapes/base';
import type { RightRow } from '../../workers/bbs/src/shapes/conf';
import type { DoorName } from '../../workers/bbs/src/shapes/doors';
import { Person } from '../../workers/bbs/src/index';
import type { Place } from '../../workers/bbs/src/inside';
import { env, member, ring, visitor, type Member } from '../kit';
import { give, inConf, knock, listed, listen, log, make, mine, NOBODY, operators, play, post, send, newPost, settle, tree, waits } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let a: Member, b: Member, c: Member;
beforeEach(async () => { play(); [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren')]); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
/** What a stranger to a conference learns from an answer: all of it but the date. */
const seen = async (answer: Response) => ({ status: answer.status, body: await answer.text(), headers: [...answer.headers].filter(([k]) => k !== 'date') });
const say = (method: string, body: unknown) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const EVERY = (person: string): [string, RequestInit][] => [
  ['', {}], ['?v=1', {}], ['', say('PUT', { name: 'Mine now' })], ['', say('DELETE', { sure: true })], ['', say('DELETE', {})], ['/posts', {}], ['/posts?sort=who&down=true', {}], ['/posts?thread=1', {}], ['/posts/1', {}], ['/posts/1/history', {}],
  ['/decide', say('POST', { n: 1, yes: true })], ['/decide', say('POST', { n: 1, yes: false })], ['/remove', say('POST', { n: 1, why: 'x' })], ['/restore', say('POST', { n: 1 })], ['/rights', {}], ['/rights', say('PUT', { person, role: 'reader' })],
  ['/rights', say('PUT', { person: 'nobody', role: 'reader' })], ['/library', {}], ['/line', { headers: { upgrade: 'websocket' } }],
];

describe('every role on every act', () => {
  /** What each role opens, written here by hand from the rules of the board. */
  const OPENS: Readonly<Record<Role, string>> = { none: '', browser: 'list', reader: 'list read', contributor: 'list read post', approver: 'list read post approve', moderator: 'list read post approve remove', controller: 'list read post approve remove rights' };
  const acts = async (who: Member, id: string, live: number, waiting: number): Promise<string> => {
    const ok = async (door: DoorName, params: object, input?: object) => (await who.ask(door, { id, ...params } as Record<string, string>, input as never)).status === 200, done: string[] = [];
    if (await ok('GET /api/conferences/:id/posts', {})) done.push('list');
    if (await ok('GET /api/conferences/:id/posts/:n', { n: String(live) })) done.push('read');
    if ('n' in await send(id, newPost(who, 'One more'))) done.push('post');
    if (await ok('POST /api/conferences/:id/decide', {}, { n: waiting, yes: true })) done.push('approve');
    if (await ok('POST /api/conferences/:id/remove', {}, { n: live, why: 'Off the subject' })) done.push('remove');
    if (await ok('PUT /api/conferences/:id/rights', {}, { person: c.num, role: 'browser' })) done.push('rights');
    return done.join(' ');
  };
  for (const hidden of [false, true]) it.each(ROLES)(`${hidden ? 'a private conference' : 'an open conference'}: %s`, async (role) => {
    const { id } = await make(a, 'Radio', { hidden, supervised: true }), { n: live } = await post(id, a, 'Aerials');
    expect((await give(a, id, c.num, 'contributor')).status).toBe(200);
    const { n: waiting, state } = await post(id, c, 'Valves');
    expect(state).toBe('pending');
    expect((await give(a, id, b.num, role)).status).toBe(200);
    expect(await acts(b, id, live, waiting)).toBe(OPENS[role]);
    const view = await b.ask('GET /api/conferences/:id', { id });
    expect(role === 'none' ? view.status : view.body.role).toBe(role === 'none' ? 404 : role);
  });
  it('a member with no role of their own has what everybody has, and a visitor only what an operator opened', async () => {
    const { id } = await make(a, 'Radio');
    const { n } = await post(id, a, 'Aerials');
    expect((await b.ask('GET /api/conferences/:id', { id })).body).toMatchObject({ role: 'contributor', can: { post: true, approve: false } });
    expect((await visitor.ask('GET /api/conferences/:id/posts/:n', { id, n: String(n) })).status).toBe(404);
    expect((await a.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' })).body.error).toBe('CLOSED');
    operators.add(c.cookie);
    expect((await c.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' })).body).toMatchObject({ open: true, role: 'controller' });
    expect((await visitor.ask('GET /api/conferences/:id', { id })).body).toMatchObject({ role: 'reader', can: { read: true, download: false, post: false } });
    expect((await visitor.ask('GET /api/conferences/:id/posts/:n', { id, n: String(n) })).body.body).toBe('The text of Aerials');
    // What everybody has may go down to nothing, and nobody below a named person approves.
    for (const everyone of ['approver', 'moderator', 'controller'] as const) expect((await a.ask('PUT /api/conferences/:id', { id }, { everyone })).status).toBe(400);
    expect((await a.ask('PUT /api/conferences/:id', { id }, { everyone: 'none' })).status).toBe(200);
    for (const who of [b, visitor]) expect((await who.ask('GET /api/conferences/:id', { id })).status).toBe(404);
  });
  it('a suspended member reads like a visitor and writes nothing', async () => {
    const { id } = await make(a, 'Radio'), gone = await member('Dee Rook', { standing: 'suspended' });
    expect((await gone.ask('GET /api/conferences/:id', { id })).status).toBe(404);
    expect((await gone.ask('POST /api/conferences', {}, { name: 'Mine', about: '', parent: null, hidden: false, supervised: false })).status).toBe(403);
  });
  it('an operator runs an open conference, and finds no trace of a private one that somebody runs', async () => {
    const open = await make(a, 'Radio'), closed = await make(a, 'Family', { hidden: true });
    operators.add(b.cookie);
    expect((await b.ask('GET /api/conferences/:id', { id: open.id })).body.role).toBe('controller');
    expect((await b.ask('GET /api/conferences/:id', { id: closed.id })).status).toBe(404);
    // Its only controller leaves the board: somebody must be able to run it.
    await conferenceAt(env, closed.id).forget(closed.id, a.num);
    expect((await b.ask('GET /api/conferences/:id', { id: closed.id })).body.role).toBe('controller');
    // The desk hears its name and what waits, until somebody runs it again.
    await settle(closed.id);
    expect(waits.filter(([one]) => one === closed.id).at(-1)).toEqual([closed.id, 'Family', 0, true]);
    expect((await give(b, closed.id, c.num, 'controller')).status).toBe(200); await settle(closed.id);
    expect(waits.filter(([one]) => one === closed.id).at(-1)).toEqual([closed.id, '', 0, false]);
    expect((await b.ask('GET /api/conferences/:id', { id: closed.id })).status).toBe(404);
    operators.clear();
    expect((await b.ask('GET /api/conferences/:id', { id: closed.id })).status).toBe(404);
  });
});

describe('a private conference', () => {
  it('answers on every door exactly like one that never existed, to a member, an operator and a visitor', async () => {
    const { id } = await make(a, 'Family', { hidden: true, supervised: true });
    await post(id, a, 'The garden');
    operators.add(c.cookie);
    for (const who of [b, c, visitor]) for (const [path, init] of EVERY(b.num)) {
      const real = await seen(await who.fetch(`/api/conferences/${id}${path}`, init)), none = await seen(await who.fetch(`/api/conferences/${NOBODY}${path}`, init));
      expect(real, `${who.name} ${init.method ?? 'GET'} ${path}`).toEqual(none);
      expect(real.status, path).not.toBe(200);
      expect(real.body).not.toContain('CLOSED');
    }
    expect(await send(id, newPost(b, 'Hello'))).toEqual(await send(NOBODY, newPost(b, 'Hello')));
    expect(tree.has(id)).toBe(false);
  });
  it('is browsed with its description when it is open, and one inside another says so', async () => {
    const outer = await make(a, 'Radio'), inner = await make(a, 'Valves', { parent: outer.id });
    expect((await b.ask('GET /api/conferences/:id', { id: inner.id })).body).toMatchObject({ name: 'Valves', about: 'Valves, for the test', parent: outer.id, by: { id: a.num, name: 'Ada Lark' } });
    expect([...tree.values()].map((t) => t.name).sort()).toEqual(['Radio', 'Valves']);
    // Only somebody who runs or moderates a conference makes another one inside it.
    expect((await b.ask('POST /api/conferences', {}, { name: 'Mine', about: '', parent: outer.id, hidden: false, supervised: false })).body.error).toBe('CLOSED');
    const closed = await make(a, 'Family', { hidden: true }), into = (parent: string) => b.ask('POST /api/conferences', {}, { name: 'Mine', about: '', parent, hidden: false, supervised: false });
    expect((await into(closed.id)).body).toEqual((await into(NOBODY)).body);
  });
  it('closes what is inside it, and never says its number to who has a place only inside', async () => {
    const outer = await make(a, 'Radio'), inner = await make(a, 'Valves', { parent: outer.id }), deep = await make(a, 'Glass', { parent: inner.id });
    expect((await b.ask('GET /api/conferences/:id', { id: deep.id })).status).toBe(200);
    await a.ask('PUT /api/conferences/:id', { id: outer.id }, { hidden: true });
    await settle(outer.id, inner.id, deep.id);
    for (const { id } of [outer, inner, deep]) expect((await b.ask('GET /api/conferences/:id', { id })).status).toBe(404);
    expect(tree.size).toBe(0);
    await give(a, inner.id, b.num, 'reader');
    expect((await b.ask('GET /api/conferences/:id', { id: inner.id })).body).toMatchObject({ role: 'reader', parent: null });
    await settle(inner.id);
    expect(await personAt(env, b.num).places(b.num)).toMatchObject([{ conference: inner.id, parent: null, hidden: true }]);
    await a.ask('PUT /api/conferences/:id', { id: outer.id }, { hidden: false });
    await settle(outer.id, inner.id, deep.id);
    expect((await b.ask('GET /api/conferences/:id', { id: deep.id })).status).toBe(200);
    expect(tree.size).toBe(3);
  });
});

describe('a right that changes', () => {
  it('while somebody writes: the page hears it, the post is refused, and it says that they read only', async () => {
    const { id } = await make(a, 'Radio'), line = await listen(b, id), other = await listen(c, id);
    expect((await give(a, id, b.num, 'reader')).status).toBe(200);
    await vi.waitFor(() => { expect(line.words()).toEqual([{ say: 'about' }]); });
    expect(other.words()).toEqual([]);
    expect((await b.ask('GET /api/conferences/:id', { id })).body.can).toMatchObject({ read: true, post: false });
    expect(await send(id, newPost(b, 'Too late'))).toEqual({ refused: 'CLOSED', why: 'reader' });
    expect((await a.ask('GET /api/conferences/:id/posts', { id })).body.rows).toEqual([]);
  });
  it('closes the lines of who loses the place, at once, and opens none for them', async () => {
    const { id } = await make(a, 'Family', { hidden: true });
    await give(a, id, b.num, 'reader');
    const line = await listen(b, id), mine = await listen(a, id);
    await give(a, id, b.num, 'none');
    await vi.waitFor(() => { expect(line.closed).toHaveLength(1); });
    expect(mine.closed).toEqual([]);
    await post(id, a, 'Among us');
    await vi.waitFor(() => { expect(mine.words().some((w) => w.say === 'posts')).toBe(true); });
    expect(line.words()).toEqual([]);
    expect((await knock(b, id)).status).toBe(404);
  });
  it('a line ends by itself ten minutes after it opened, and at once when its member leaves the board', async () => {
    const { id } = await make(a, 'Radio'), gone = await listen(b, id), line = await listen(c, id);
    await conferenceAt(env, id).forget(id, b.num);
    await vi.waitFor(() => { expect(gone.closed).toHaveLength(1); });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 9 * 60_000); await post(id, a, 'Heard');
    await vi.waitFor(() => { expect(line.words()).toMatchObject([{ say: 'posts', last: 1 }]); });
    vi.setSystemTime(Date.now() + 2 * 60_000); await post(id, a, 'After');
    await vi.waitFor(() => { expect(line.closed).toHaveLength(1); });
    expect(line.words()).toHaveLength(1);
    expect(gone.words()).toEqual([]);
  });
  it('a conference that becomes private closes the lines of everybody who has no place', async () => {
    const { id } = await make(a, 'Radio'), line = await listen(b, id);
    await a.ask('PUT /api/conferences/:id', { id }, { hidden: true });
    await vi.waitFor(() => { expect(line.closed).toHaveLength(1); });
    expect((await b.ask('GET /api/conferences/:id/posts', { id })).status).toBe(404);
  });
  it('is laid on the Desktop of the person, and leaves it', async () => {
    const { id } = await make(a, 'Family', { hidden: true });
    await give(a, id, b.num, 'reader'); await settle(id);
    expect(await personAt(env, b.num).places(b.num)).toMatchObject([{ conference: id, name: 'Family', hidden: true, role: 'reader' }]);
    await give(a, id, b.num, 'none'); await settle(id);
    expect(await personAt(env, b.num).places(b.num)).toEqual([]);
  });
});

describe('a place that somebody gave', () => {
  const places = async (who: Member) => (await from(() => personAt(env, who.num).places(who.num))).map((p) => [p.conference, p.role]);
  it('is given back by the member alone, whatever their role, and the last controller stays', async () => {
    const { id } = await make(a, 'Family', { hidden: true }), line = async () => { await settle(id); return (await a.ask('GET /api/conferences/:id/rights', { id })).body.rows.map((r) => [r.who.id, r.role]); };
    for (const role of ['browser', 'reader', 'moderator', 'controller'] as const) {
      await give(a, id, b.num, role); await settle(id);
      expect(await places(b)).toEqual([[id, role]]);
      expect(await give(b, id, b.num, 'none')).toMatchObject({ status: 200, body: { rows: [], next: null } });
      expect((await b.ask('GET /api/conferences/:id', { id })).status).toBe(404);
      expect(await line()).toContainEqual([b.num, 'none']);
      expect(await places(b)).toEqual([]);
    }
    expect((await give(a, id, a.num, 'none')).body).toMatchObject({ error: 'CHANGED', why: 'kept' });
    // Somebody else's place asks for the right, and who has no place learns nothing.
    await give(a, id, b.num, 'reader');
    expect((await give(b, id, a.num, 'none')).status).toBe(403);
    expect((await give(c, id, c.num, 'none')).body).toEqual((await give(c, NOBODY, c.num, 'none')).body);
  });
  it('more people have a right of their own than a common copy can name: who is shut out stays out, and a moderator keeps the tools', async () => {
    const { id } = await make(a, 'Harbour of Many'), other = await member('Di Rowe'), of = async (who: Member) => { const { status, body } = await who.ask('GET /api/conferences/:id', { id }); return status === 200 ? body.role : status; };
    await inConf(id, (_, { storage }) => { for (let i = 0; i < 2100; i++) storage.sql.exec('INSERT INTO rights (who, name, role, at) VALUES (?, ?, ?, ?)', `p_${String(i).padStart(32, '0')}`, `Member ${i}`, 'reader', 1000); });
    await give(a, id, b.num, 'none'); await give(a, id, c.num, 'moderator'); await settle(id);
    // The first question of somebody with no right of their own fills the copy that the others are served from.
    for (let round = 0; round < 2; round++) expect([await of(other), await of(b), await of(c), await of(a)]).toEqual(['contributor', 404, 'moderator', 'controller']);
    expect([(await b.ask('GET /api/conferences/:id/posts', { id })).status, (await other.ask('GET /api/conferences/:id/posts', { id })).status]).toEqual([404, 200]);
  });
  it('« none » by name stays in the list, and still holds when the conference opens', async () => {
    const { id } = await make(a, 'Family', { hidden: true }), open = await make(a, 'Radio');
    await a.ask('PUT /api/conferences/:id', { id: open.id }, { everyone: 'none' });
    for (const one of [id, open.id]) {
      expect((await give(a, one, b.num, 'none')).body.rows.map((r) => [r.who.id, r.role])).toContainEqual([b.num, 'none']);
      await settle(one);
    }
    expect(await places(b)).toEqual([]);
    await a.ask('PUT /api/conferences/:id', { id }, { hidden: false });
    await a.ask('PUT /api/conferences/:id', { id: open.id }, { everyone: 'contributor' });
    for (const one of [id, open.id]) {
      await settle(one);
      expect((await c.ask('GET /api/conferences/:id', { id: one })).status).toBe(200);
      expect((await b.ask('GET /api/conferences/:id', { id: one })).status).toBe(404);
      expect(await places(b)).toContainEqual([one, 'none']);
      // Taken off the list, the person has what everybody has.
      expect((await give(a, one, b.num, 'away')).body.rows.map((r) => r.who.id)).toEqual([a.num]);
      expect((await b.ask('GET /api/conferences/:id', { id: one })).status).toBe(200);
    }
  });
  it('says who gave it and who runs the conference alone, to the Desktop of the person', async () => {
    const seats: Place[] = [], { id } = await make(a, 'Family', { hidden: true }), at = conferenceAt(env, id);
    vi.spyOn(Person.prototype, 'seat').mockImplementation((_num, place) => { seats.push(place); return true; });
    const last = async (who: Member) => { seats.length = 0; await settle(id); return seats.filter((s) => s.role !== 'controller').map(({ by, alone }) => [who.num, by, alone]); };
    await give(a, id, b.num, 'reader');
    expect(await last(b)).toEqual([[b.num, a.num, a.num]]);
    expect([await at.alone(id, b.num), await at.alone(id, c.num)]).toEqual([a.num, { refused: 'NOT_FOUND' }]);
    // A second controller, then the first one leaves the board: each time the others hear it again.
    await give(a, id, c.num, 'controller');
    expect(await last(b)).toEqual([[b.num, a.num, null]]);
    await at.forget(id, a.num);
    expect(await last(b)).toEqual([[b.num, null, c.num]]);
  });
});

describe('a moderator of one conference', () => {
  it('approves and removes there, and the same request sent to another one is refused', async () => {
    const one = await make(a, 'Radio', { supervised: true }), two = await make(a, 'Trains', { supervised: true });
    await give(a, one.id, b.num, 'moderator');
    for (const [id, status, error] of [[one.id, 200, undefined], [two.id, 403, 'CLOSED']] as const) {
      const { n } = await post(id, c, 'Hello');
      const decide = await b.ask('POST /api/conferences/:id/decide', { id }, { n, yes: true });
      expect([decide.status, decide.body.error]).toEqual([status, error]);
      const remove = await b.ask('POST /api/conferences/:id/remove', { id }, { n, why: 'Twice the same' });
      expect([remove.status, remove.body.error]).toEqual([status, error]);
      expect((await b.ask('PUT /api/conferences/:id/rights', { id }, { person: c.num, role: 'reader' })).status).toBe(403);
      expect((await b.ask('GET /api/conferences/:id/rights', { id })).status).toBe(403);
    }
    await settle(one.id, two.id);
    expect(log.filter((l) => l.who === b.num).map((l) => [l.act, l.why])).toEqual([['post approved', ''], ['post removed', 'Twice the same']]);
  });
  it('the list of rights names only those who have one of their own, and the last controller stays', async () => {
    const { id } = await make(a, 'Radio');
    expect((await give(a, id, b.num, 'moderator')).body.rows.map((r) => [r.who.name, r.role]).sort()).toEqual([['Ada Lark', 'controller'], ['Bo Finch', 'moderator']]);
    expect((await give(a, id, b.num, 'contributor')).body.rows.map((r) => r.who.name)).toEqual(['Ada Lark']);
    expect((await give(a, id, a.num, 'reader')).body).toMatchObject({ error: 'CHANGED', why: 'kept' });
    expect((await give(a, id, `p_${'0'.repeat(32)}`, 'reader')).body).toMatchObject({ error: 'BAD_REQUEST', why: 'who' });
    await give(a, id, b.num, 'controller');
    expect((await give(a, id, a.num, 'reader')).status).toBe(200);
    expect((await a.ask('GET /api/conferences/:id/rights', { id })).status).toBe(403);
  });
});

describe('the life of a conference', () => {
  it('a long list of rights comes page by page, and a right that changes meanwhile hides nobody', async () => {
    const { id } = await make(a, 'Crowded'), all = Array.from({ length: 1100 }, (_, i) => `p_${String(i).padStart(32, '0')}`);
    await inConf(id, (_, { storage }) => { all.forEach((who, i) => storage.sql.exec('INSERT INTO rights (who, name, role, at) VALUES (?, ?, ?, ?)', who, `Member ${i}`, 'reader', 1000 + Math.floor(i / 7))); });
    const seen: string[] = [], pages: number[] = [];
    for (let next: string | null = null; ;) {
      const { status, body }: { status: number; body: Page<RightRow> } = await a.ask('GET /api/conferences/:id/rights', { id }, next ? { next } : {});
      expect(status).toBe(200); pages.push(body.rows.length); seen.push(...body.rows.map((r) => r.who.id!));
      if (!(next = body.next)) break;
      await inConf(id, (_, { storage }) => { storage.sql.exec('DELETE FROM rights WHERE who = ?', seen.at(-1)!); });
    }
    expect(pages).toEqual([500, 500, 101]);
    expect([...seen].sort()).toEqual([...all, a.num].sort());
    expect((await a.ask('GET /api/conferences/:id/rights', { id }, { next: 'wrong' })).status).toBe(400);
  });
  it('the same press sent twice makes one, and another person with the same act makes another', async () => {
    const make1 = async (who: Member) => (await (await who.fetch('/api/conferences', { ...say('POST', { name: 'Radio', about: '', parent: null }), headers: { 'content-type': 'application/json', 'x-once': 'an-act-of-the-page-1' } })).json<{ id: string }>()).id;
    const [first, second, theirs] = [await make1(a), await make1(a), await make1(b)];
    for (const id of [first, theirs]) mine.add(id);
    expect(second).toBe(first);
    expect(theirs).not.toBe(first);
  });
  it('deleting says first how many are inside, then ends it, and those inside go up one place', async () => {
    const outer = await make(a, 'Radio'), inner = await make(a, 'Valves', { parent: outer.id }), deep = await make(a, 'Glass', { parent: inner.id });
    await post(inner.id, a, 'One');
    const line = await listen(b, inner.id);
    expect((await a.ask('DELETE /api/conferences/:id', { id: inner.id }, {})).body).toEqual({ inside: 1, done: false });
    expect((await b.ask('GET /api/conferences/:id', { id: inner.id })).status).toBe(200);
    expect((await b.ask('DELETE /api/conferences/:id', { id: inner.id }, { sure: true })).status).toBe(403);
    expect((await a.ask('DELETE /api/conferences/:id', { id: inner.id }, { sure: true })).body).toEqual({ inside: 1, done: true });
    await vi.waitFor(() => { expect(line.closed).toHaveLength(1); });
    await settle(inner.id, deep.id, outer.id);
    expect((await a.ask('GET /api/conferences/:id', { id: inner.id })).body).toEqual((await a.ask('GET /api/conferences/:id', { id: NOBODY })).body);
    expect((await a.ask('GET /api/conferences/:id', { id: deep.id })).body.parent).toBe(outer.id);
    expect((await a.ask('DELETE /api/conferences/:id', { id: outer.id }, {})).body.inside).toBe(1);
    expect([...tree.keys()].sort()).toEqual([outer.id, deep.id].sort());
    expect(await inConf(inner.id, (_, s) => s.storage.sql.exec('SELECT COUNT(*) AS n FROM posts').one().n)).toBe(0);
    await ring(personAt(env, a.num));
    expect((await from(() => personAt(env, a.num).places(a.num))).map((p) => p.conference).sort()).toEqual([outer.id, deep.id].sort());
  });
  it('what a private conference protected stays private when it ends', async () => {
    const outer = await make(a, 'Family', { hidden: true }), inner = await make(a, 'Money', { parent: outer.id }), deep = await make(a, 'Debts', { parent: inner.id });
    await give(a, outer.id, c.num, 'reader'); await give(a, inner.id, b.num, 'reader');
    const { n } = await post(inner.id, a, 'What we owe'), line = await listen(b, inner.id);
    await settle(outer.id, inner.id, deep.id);
    expect((await a.ask('DELETE /api/conferences/:id', { id: outer.id }, { sure: true })).body).toEqual({ inside: 1, done: true });
    // Closed at the moment of the answer, before any other work is done.
    for (const { id } of [inner, deep]) expect((await c.ask('GET /api/conferences/:id', { id })).status).toBe(404);
    // A second visit, after an answer that was lost, changes nothing.
    await settle(outer.id, inner.id, deep.id); await conferenceAt(env, inner.id).within(inner.id, null, false, outer.id); await settle(inner.id, deep.id);
    for (const who of [c, visitor]) for (const { id } of [inner, deep]) expect((await who.ask('GET /api/conferences/:id', { id })).status, who.name).toBe(404);
    expect((await c.ask('GET /api/conferences/:id/posts/:n', { id: inner.id, n: String(n) })).status).toBe(404);
    expect(tree.size).toBe(0);
    expect((await a.ask('GET /api/conferences/:id', { id: inner.id })).body).toMatchObject({ role: 'controller', hidden: true, everyone: 'none', visitors: 'none', parent: null });
    expect((await b.ask('GET /api/conferences/:id/posts/:n', { id: inner.id, n: String(n) })).status).toBe(200);
    expect(line.closed).toEqual([]);
    // Its controller opens it when they want, and chooses for whom.
    await a.ask('PUT /api/conferences/:id', { id: inner.id }, { hidden: false, everyone: 'reader' });
    expect((await c.ask('GET /api/conferences/:id', { id: inner.id })).status).toBe(200);
  });
  it('has a drawing that exists, and a name that is no drawing is refused by both doors', async () => {
    for (const kind of ['talk', 'library'] as const) expect(isIcon((await make(a, 'Drawn', { kind })).icon)).toBe(true);
    const made = await make(a, 'Chosen', { icon: 'news' }), change = (icon: string) => a.ask('PUT /api/conferences/:id', { id: made.id }, { icon });
    expect(made.icon).toBe('news');
    expect((await change('files')).body.icon).toBe('files');
    for (const icon of ['conference', 'nothing-like-it']) {
      expect((await a.ask('POST /api/conferences', {}, { name: 'Wrong', about: '', parent: null, hidden: false, supervised: false, icon })).body).toMatchObject({ error: 'BAD_REQUEST', why: 'icon' });
      expect((await change(icon)).body).toMatchObject({ error: 'BAD_REQUEST', why: 'icon' });
    }
  });
  it('the description leaves with who wrote it, and the name of the conference stays', async () => {
    const id = (await make(a, 'Lamps', { about: 'Words of Ada' })).id, other = (await make(a, 'Maps', { about: 'Words of Ada' })).id, old = (await make(a, 'Ropes', { about: 'Words of Ada' })).id;
    await give(a, other, b.num, 'controller');
    expect((await b.ask('PUT /api/conferences/:id', { id: other }, { about: 'Words of Bo' })).status).toBe(200);
    // A conference made before the board kept who wrote the description: it is its maker's.
    await inConf(old, (_, { storage }) => { const { wrote: _wrote, ...about } = storage.kv.get<{ wrote?: unknown }>('about')!; storage.kv.put('about', about); });
    const line = await listen(c, id);
    for (const one of [id, other, old]) { await conferenceAt(env, one).forget(one, a.num); await settle(one); }
    const former = { id: null, name: 'Former member' }, about = async (one: string) => (await c.ask('GET /api/conferences/:id', { id: one })).body;
    expect(await about(id)).toMatchObject({ name: 'Lamps', about: '', by: former });
    expect(await about(old)).toMatchObject({ name: 'Ropes', about: '', by: former });
    expect(await about(other)).toMatchObject({ name: 'Maps', about: 'Words of Bo', by: former });
    expect([id, other, old].map((one) => tree.get(one)!.about)).toEqual(['', 'Words of Bo', '']);
    await vi.waitFor(() => { expect(line.words()).toContainEqual({ say: 'about' }); });
    await conferenceAt(env, other).forget(other, b.num); await settle(other);
    expect(await about(other)).toMatchObject({ name: 'Maps', about: '' });
  });
  it('the board opens its own, once, with what no door gives', async () => {
    const id = 'c-newstest', by = { id: null, name: 'The Test Board' }, what = { name: 'News', about: '', parent: null, hidden: false, supervised: false, kind: 'news', everyone: 'reader', visitors: 'reader', order: 1 } as const;
    for (const name of ['News', 'Changed']) await conferenceAt(env, id).open(id, by, { ...what, name });
    expect(await conferenceAt(env, id).post(id, { ...newPost(a, 'Welcome'), from: by })).toEqual({ n: 1, state: 'live' });
    expect((await visitor.ask('GET /api/conferences/:id', { id })).body).toMatchObject({ name: 'News', kind: 'news', open: true, order: 1, last: 1 });
    expect(await send(id, newPost(a, 'Mine'))).toEqual({ refused: 'CLOSED', why: 'reader' });
    // The door asked the list of operators at the sending, and the conference asks it again at the writing.
    listed.add(a.num);
    expect(await send(id, newPost(a, 'From the team', { staff: true }))).toEqual({ n: 2, state: 'live' });
    listed.clear();
    expect(await send(id, newPost(a, 'Sent before, written after', { staff: true }))).toEqual({ refused: 'CLOSED', why: 'reader' });
    // A list that does not answer is no yes and no no: the message is tried again.
    vi.spyOn(Person.prototype, 'operates').mockRejectedValueOnce(new Error('silent'));
    expect(await send(id, newPost(a, 'Later', { staff: true }))).toMatchObject({ refused: 'TRY_AGAIN' });
  });
});
