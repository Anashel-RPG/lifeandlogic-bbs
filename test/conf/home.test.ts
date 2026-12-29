// follows: proof
// The BBS of a member: one for each, who gets in by each of its three doors, what a stranger learns of it, its folders and its dress.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt, directoryAt, from, personAt } from '../../workers/bbs/src/ask';
import { changed, DEEP, depthOf, FOLDERS_MOST, heightOf } from '../../workers/bbs/src/conf/home';
import { ROLES, type Role } from '../../workers/bbs/src/shapes/base';
import type { ConferenceView } from '../../workers/bbs/src/shapes/conf';
import { ENTRIES, type Entry, type Folder, type NewHome } from '../../workers/bbs/src/shapes/home';
import { env, member, visitor, type Member } from '../kit';
import { give, mine, operators, play, post, settle, tree, whole } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let a: Member, b: Member, c: Member, d: Member;
beforeEach(async () => { play(); [a, b, c, d] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren'), member('Di Swift')]); });
afterEach(() => { vi.restoreAllMocks(); });

const HOME: NewHome = { name: 'The Lark Nest', about: 'Birds and radios', entry: 'open', theme: 'forest', art: 'icon' };
async function build(by: Member, more: Partial<NewHome> = {}): Promise<ConferenceView> {
  const { status, body } = await by.ask('POST /api/homes', {}, { ...HOME, ...more });
  expect([status, body.error]).toEqual([200, undefined]);
  mine.add(body.id);
  await settle(body.id);
  return body;
}
const join = (who: Member, id: string) => who.ask('POST /api/homes/:id/join', { id });
const view = (who: Member, id: string) => who.ask('GET /api/conferences/:id', { id });
const deskOf = async (who: Member) => (await who.ask('GET /api/desk', {})).body;

describe('one for each member', () => {
  it('is made with its name, its dress and its door, by the one who runs it', async () => {
    const made = await build(a);
    expect(made).toMatchObject({ kind: 'home', name: 'The Lark Nest', role: 'controller', parent: null, hidden: false, home: { entry: 'open', theme: 'forest', art: 'icon', by: { id: a.num, name: 'Ada Lark' }, folders: [], front: 0 } });
    expect((await deskOf(a)).home).toBe(made.id);
    expect((await deskOf(b)).home).toBeNull();
  });
  it('a second one is the first one, unchanged, and two presses at once make one', async () => {
    const [one, two] = await Promise.all([a.ask('POST /api/homes', {}, HOME), a.ask('POST /api/homes', {}, { ...HOME, name: 'Another' })]);
    expect(one.body.id).toBe(two.body.id);
    mine.add(one.body.id);
    const again = await a.ask('POST /api/homes', {}, { ...HOME, name: 'A third', entry: 'invite' });
    expect(again.body).toMatchObject({ id: one.body.id, name: one.body.name, home: { entry: 'open' } });
  });
  it('another one can be made once it ended, or once somebody else runs it', async () => {
    const first = await build(a);
    expect((await a.ask('DELETE /api/conferences/:id', { id: first.id }, { sure: true })).body.done).toBe(true);
    // At once, before its maker's own object heard of the end.
    const second = await build(a, { name: 'The Second Nest' });
    expect(second.id).not.toBe(first.id);
    await settle(first.id);
    expect((await deskOf(a)).home).toBe(second.id);
    await give(a, second.id, b.num, 'controller');
    expect((await a.ask('PUT /api/conferences/:id/rights', { id: second.id }, { person: a.num, role: 'none' })).status).toBe(200);
    await settle(second.id);
    expect((await deskOf(a)).home).toBeNull();
    expect((await build(a, { name: 'The Third Nest' })).id).not.toBe(second.id);
  });
  it('never has the name of the board, however it is written', async () => {
    for (const name of [env.BOARD, env.BOARD.toUpperCase(), `${env.BOARD.split('').join(' ')}`, env.BOARD.replace(/i/g, 'í')]) {
      expect((await a.ask('POST /api/homes', {}, { ...HOME, name })).body, name).toMatchObject({ error: 'BAD_REQUEST' });
    }
    expect((await deskOf(a)).home).toBeNull();
    const { id } = await build(a);
    expect((await a.ask('PUT /api/conferences/:id', { id }, { name: env.BOARD })).status).toBe(400);
  });
  it('its card says when it was made and how many people are in it', async () => {
    const { id } = await build(a); await settle(id);
    expect(tree.get(id)?.home).toMatchObject({ members: 1 }); expect(Math.abs(Date.now() - (tree.get(id)?.home?.made ?? 0))).toBeLessThan(60_000);
    await join(b, id); await settle(id); expect(tree.get(id)?.home?.members).toBe(2);
    await b.ask('PUT /api/conferences/:id/rights', { id }, { person: b.num, role: 'none' }); await settle(id); expect(tree.get(id)?.home?.members).toBe(1);
  });
  it('has folders, and no conference inside', async () => {
    const { id } = await build(a);
    const inside = { name: 'Inside', about: '', parent: id, hidden: false, supervised: false };
    expect((await a.ask('POST /api/conferences', {}, inside)).body).toMatchObject({ error: 'CLOSED' });
  });
  it('nobody without an account makes one, joins one or sees one', async () => {
    expect((await visitor.ask('POST /api/homes', {}, HOME)).status).toBe(401);
    const { id } = await build(a);
    expect((await visitor.ask('GET /api/homes/:id', { id })).status).toBe(401);
    expect((await join(visitor, id)).status).toBe(401);
    expect((await visitor.ask('GET /api/conferences/:id', { id })).status).toBe(404);
  });
});

describe('the door', () => {
  /** What a member who is not in finds, for each way in: written by hand from the design. */
  const STRANGER: Readonly<Record<Entry, { card: boolean; reads: number; door: number; join: string }>> = {
    open: { card: true, reads: 200, door: 200, join: 'in' }, ask: { card: true, reads: 404, door: 200, join: 'asked' }, invite: { card: false, reads: 404, door: 404, join: 'NOT_FOUND' },
  };
  it.each(ENTRIES)('%s: what a stranger finds, and what the act of joining gives', async (entry) => {
    const { id } = await build(a, { entry }), { n } = await post(id, a, 'Secret nest boxes'), want = STRANGER[entry];
    await settle(id);
    expect([tree.has(id), (await view(b, id)).status, (await b.ask('GET /api/conferences/:id/posts/:n', { id, n: String(n) })).status, (await b.ask('GET /api/homes/:id', { id })).status])
      .toEqual([want.card, want.reads, want.reads, want.door]);
    // The card of one that asks says nothing of what is written there: neither how much nor when.
    if (entry === 'ask') expect(tree.get(id)).toMatchObject({ last: 0, at: 0, open: false, home: { entry: 'ask' } });
    // Taking back a question that nobody asked tells no more than the door does, and one that never existed gives the same words.
    const unask = async (home: string) => { const { status, body } = await b.ask('DELETE /api/homes/:id/join', { id: home }); return { status, body }; };
    expect((await unask(id)).status).toBe(want.door);
    if (entry === 'invite') expect(await unask(id)).toEqual(await unask('c-neverwasthere'));
    const said = await join(b, id);
    expect(said.body.state ?? said.body.error).toBe(want.join);
    expect((await view(b, id)).status).toBe(entry === 'open' ? 200 : 404);
    expect(JSON.stringify([...tree.values()])).not.toContain('Secret');
  });
  it('open: somebody who joined writes, somebody who did not only reads, and leaving undoes it', async () => {
    const { id } = await build(a);
    expect((await view(b, id)).body).toMatchObject({ role: 'reader', can: { post: false } });
    expect((await join(b, id)).body.state).toBe('in');
    expect((await join(b, id)).body.state).toBe('in');
    expect((await view(b, id)).body).toMatchObject({ role: 'contributor', can: { post: true, rights: false } });
    expect((await b.ask('GET /api/homes/:id', { id })).body.state).toBe('in');
    expect((await b.ask('PUT /api/conferences/:id/rights', { id }, { person: b.num, role: 'none' })).status).toBe(200);
    expect((await b.ask('GET /api/homes/:id', { id })).body.state).toBe('out');
    expect((await a.ask('GET /api/conferences/:id/rights', { id })).body.rows.map((r) => r.who.id)).toEqual([a.num]);
    expect((await join(b, id)).body.state).toBe('in');
  });
  it('a role that everybody has keeps its row: somebody named « reader » is in', async () => {
    const { id } = await build(a);
    await give(a, id, b.num, 'reader');
    expect((await a.ask('GET /api/conferences/:id/rights', { id })).body.rows.map((r) => r.role).sort()).toEqual(['controller', 'reader']);
  });
  it.each(['open', 'ask'] as const)('%s: somebody who was put out stays out', async (entry) => {
    const { id } = await build(a, { entry });
    await give(a, id, b.num, 'contributor');
    await give(a, id, b.num, 'none');
    expect((await view(b, id)).status).toBe(404);
    expect((await join(b, id)).status).toBe(403);
    expect((await a.ask('GET /api/homes/:id/asks', { id })).body.rows).toEqual([]);
  });
  it('ask: those who run it see the question, a yes lets in, a no takes it away', async () => {
    const { id } = await build(a, { entry: 'ask' });
    await Promise.all([join(b, id), join(c, id)]); await join(b, id);
    expect((await view(a, id)).body.home?.asks).toBe(2);
    expect((await a.ask('GET /api/homes/:id/asks', { id })).body.rows.map((r) => r.who.name).sort()).toEqual(['Bo Finch', 'Cy Wren']);
    expect((await b.ask('GET /api/homes/:id', { id })).body.state).toBe('asked');
    expect((await a.ask('POST /api/homes/:id/asks', { id }, { person: b.num, yes: true })).body.rows).toHaveLength(1);
    expect((await a.ask('POST /api/homes/:id/asks', { id }, { person: c.num, yes: false })).body.rows).toHaveLength(0);
    expect((await view(b, id)).body.role).toBe('contributor');
    expect((await view(c, id)).status).toBe(404);
    // Nobody is let in who asked nothing, and an answer that was given already changes nothing.
    expect((await a.ask('POST /api/homes/:id/asks', { id }, { person: d.num, yes: true })).status).toBe(409);
    expect((await a.ask('POST /api/homes/:id/asks', { id }, { person: c.num, yes: true })).status).toBe(409);
    expect((await view(d, id)).status).toBe(404);
  });
  it('ask: a question can be taken back, and a role given by name answers it', async () => {
    const { id } = await build(a, { entry: 'ask' });
    await Promise.all([join(b, id), join(c, id)]);
    expect((await b.ask('DELETE /api/homes/:id/join', { id })).status).toBe(200);
    await give(a, id, c.num, 'moderator');
    expect((await a.ask('GET /api/homes/:id/asks', { id })).body.rows).toEqual([]);
    expect((await b.ask('GET /api/homes/:id', { id })).body.state).toBe('out');
  });
  it('the switch moves it: closed to those who only looked, open again to those who waited', async () => {
    const { id } = await build(a);
    await join(b, id);
    const now = await a.ask('PUT /api/conferences/:id', { id }, { entry: 'ask' });
    expect(now.body).toMatchObject({ hidden: true, home: { entry: 'ask' } });
    expect([(await view(b, id)).status, (await view(c, id)).status]).toEqual([200, 404]);
    await join(c, id);
    await a.ask('PUT /api/conferences/:id', { id }, { entry: 'invite' });
    await settle(id);
    expect([tree.has(id), (await c.ask('GET /api/homes/:id', { id })).status, (await b.ask('GET /api/homes/:id', { id })).status]).toEqual([false, 404, 200]);
    await a.ask('PUT /api/conferences/:id', { id }, { entry: 'open' });
    expect((await view(c, id)).body.role).toBe('contributor');
    expect((await a.ask('GET /api/homes/:id/asks', { id })).body.rows).toEqual([]);
  });
  it('no other switch opens it, and its own means nothing to another conference', async () => {
    const { id } = await build(a, { entry: 'invite' });
    operators.add(a.cookie);
    for (const change of [{ hidden: false }, { everyone: 'contributor' }, { visitors: 'reader' }] as const) expect((await a.ask('PUT /api/conferences/:id', { id }, change)).status, JSON.stringify(change)).toBe(403);
    operators.clear();
    expect((await view(b, id)).status).toBe(404);
    const other = (await a.ask('POST /api/conferences', {}, { name: 'Radio', about: '', parent: null, hidden: true, supervised: false })).body;
    mine.add(other.id);
    expect((await a.ask('PUT /api/conferences/:id', { id: other.id }, { entry: 'open' })).status).toBe(403);
    expect((await join(b, other.id)).status).toBe(404);
    expect((await a.ask('PUT /api/homes/:id/dress', { id: other.id }, { theme: 'plum', art: 'icon' })).status).toBe(404);
  });
  it('an operator runs an open one, and has nothing in a closed one that somebody runs', async () => {
    operators.add(d.cookie);
    const { id } = await build(a);
    expect((await d.ask('PUT /api/homes/:id/dress', { id }, { theme: 'plum', art: 'icon' })).status).toBe(200);
    await a.ask('PUT /api/conferences/:id', { id }, { entry: 'invite' });
    expect((await d.ask('PUT /api/homes/:id/dress', { id }, { theme: 'sand', art: 'icon' })).status).toBe(404);
    expect((await view(d, id)).status).toBe(404);
  });
});

describe('every role on what makes a home', () => {
  const ACTS = (id: string, folder: string): readonly ((who: Member) => Promise<number>)[] => [
    async (who) => (await who.ask('PUT /api/homes/:id/dress', { id }, { theme: 'brick', art: 'harbour' })).status,
    async (who) => (await who.ask('PUT /api/homes/:id/folders', { id }, { name: 'Nests' })).status,
    async (who) => (await who.ask('PUT /api/homes/:id/folders', { id }, { id: folder, name: 'Renamed' })).status,
    async (who) => (await who.ask('GET /api/homes/:id/asks', { id })).status,
    async (who) => (await who.ask('POST /api/homes/:id/asks', { id }, { person: c.num, yes: true })).status,
    async (who) => (await who.ask('PUT /api/conferences/:id', { id }, { entry: 'open' })).status,
    async (who) => (await who.ask('DELETE /api/homes/:id/folders/:folder', { id, folder })).status,
  ];
  for (const entry of ENTRIES) it.each(ROLES)(`${entry}: %s`, async (role: Role) => {
    const { id } = await build(a, { entry: 'ask' });
    await join(c, id);
    const { body } = await a.ask('PUT /api/homes/:id/folders', { id }, { name: 'Radios' });
    if (entry !== 'ask') await a.ask('PUT /api/conferences/:id', { id }, { entry });
    await give(a, id, b.num, role);
    const got: number[] = [];
    for (const act of ACTS(id, body.home!.folders[0]!.id)) got.push(await act(b));
    // Turned to open, those who asked are in already: the answer finds no question.
    expect(got).toEqual(role === 'controller' ? [200, 200, 200, 200, entry === 'open' ? 409 : 200, 200, 200] : Array(7).fill(role === 'none' ? 404 : 403));
  });
});

describe('the folders', () => {
  const f = (id: string, parent: string | null = null): Folder => ({ id, name: id, icon: 'folder', parent });
  it('change as a list: a new one last, one moved before another, none inside itself, three deep, sixty at most', () => {
    const three = [f('x'), f('y', 'x'), f('z', 'y')];
    expect([depthOf(three, null), depthOf(three, 'x'), depthOf(three, 'z'), heightOf(three, 'x'), heightOf(three, 'z')]).toEqual([0, 1, 3, 3, 1]);
    expect(changed(three, 'new', { name: 'N' })).toEqual([...three, { id: 'new', name: 'N', icon: 'folder', parent: null }]);
    expect(changed(three, 'new', { name: 'N', parent: 'z' })).toMatchObject({ refused: 'BAD_REQUEST', why: 'deep' });
    expect(changed(three, 'new', { id: 'x', parent: 'z' })).toMatchObject({ why: 'parent' });
    expect(changed(three, 'new', { id: 'x', parent: 'x' })).toMatchObject({ why: 'parent' });
    expect(changed([...three, f('w')], 'new', { id: 'x', parent: 'w' })).toMatchObject({ why: 'deep' });
    expect(changed(three, 'new', { id: 'z', parent: 'front' })).toEqual([f('x'), f('y', 'x'), f('z')]);
    expect((changed([f('a'), f('b'), f('c')], 'new', { id: 'c', before: 'a' }) as Folder[]).map((one) => one.id)).toEqual(['c', 'a', 'b']);
    expect((changed([f('a'), f('b'), f('c')], 'new', { id: 'a', before: 'last' }) as Folder[]).map((one) => one.id)).toEqual(['b', 'c', 'a']);
    expect(changed(three, 'new', { id: 'gone', name: 'N' })).toMatchObject({ refused: 'NOT_FOUND' });
    expect(changed(Array.from({ length: FOLDERS_MOST }, (_, i) => f(`f${i}`)), 'new', { name: 'N' })).toMatchObject({ why: 'full' });
    expect(DEEP).toBe(3);
  });
  it('hold the posts that name them, and the answers follow what they answer', async () => {
    const { id } = await build(a);
    const { body: { home } } = await a.ask('PUT /api/homes/:id/folders', { id }, { name: 'Radios', icon: 'files' }), radios = home!.folders[0]!.id;
    const first = await post(id, a, 'Aerials', { folder: radios }), plain = await post(id, a, 'Hello'), answer = await post(id, a, 'Re: Aerials', { parent: first.n });
    const gone = await post(id, a, 'To nowhere', { folder: 'f-neverexisted' });
    const list = async (folder?: string) => (await a.ask('GET /api/conferences/:id/posts', { id }, { ...(folder && { folder }) })).body.rows.map((r) => r.n);
    expect([await list(radios), await list('front'), await list()]).toEqual([[first.n, answer.n], [plain.n, gone.n], [first.n, plain.n, answer.n, gone.n]]);
    // The discussions of a folder are those that its list holds, with their answers.
    const talks = async (folder?: string) => (await a.ask('GET /api/conferences/:id/talks', { id }, { ...(folder && { folder }) })).body.rows.map((t) => [t.topic.n, ...t.last.map((r) => r.n)]);
    expect([await talks(radios), await talks('front'), await talks()]).toEqual([[[first.n, answer.n]], [[gone.n], [plain.n]], [[gone.n], [first.n, answer.n], [plain.n]]]);
    const older = async (folder: string) => (await a.ask('GET /api/conferences/:id/talks/:n', { id, n: String(first.n) }, { before: 99, folder })).body.rows.map((r) => r.n);
    expect([await older(radios), await older('front')]).toEqual([[answer.n], []]);
    // The filter looks into the folder that is open, and counts what stands there.
    const named = async (folder?: string) => { const { body } = await a.ask('GET /api/conferences/:id/find', { id }, { q: 'aer', ...(folder && { folder }) }); return body.subjects.map((s) => [s.thread, s.subject, s.count]); };
    expect([await named(radios), await named('front'), await named()]).toEqual([[[first.n, 'Aerials', 2]], [], [[first.n, 'Aerials', 2]]]);
    expect((await a.ask('GET /api/conferences/:id/posts', { id }, { who: a.num, folder: 'front' })).body.rows.map((r) => r.n)).toEqual([plain.n, gone.n]);
    expect((await view(a, id)).body.home).toMatchObject({ front: gone.n, folders: [{ id: radios, name: 'Radios', icon: 'files', last: answer.n }] });
    // The folder leaves, and what it held stands in the first window.
    expect((await a.ask('DELETE /api/homes/:id/folders/:folder', { id, folder: radios })).body.home).toMatchObject({ folders: [], front: gone.n });
    expect(await list('front')).toEqual([first.n, plain.n, answer.n, gone.n]);
  });
  it('a message names its folder from the draft to the post', async () => {
    const { id } = await build(a);
    const { body: { home } } = await a.ask('PUT /api/homes/:id/folders', { id }, { name: 'Radios' }), folder = home!.folders[0]!.id, draft = `d-${crypto.randomUUID()}`;
    const to = [{ kind: 'conference' as const, id, name: '', folder }];
    const kept = await a.ask('PUT /api/drafts/:id', { id: draft }, { rev: 0, to, cc: [], bcc: [], typed: { to: '', cc: '', bcc: '' }, subject: 'Valves', body: 'Warm', files: [], parent: null, priority: 'normal' } as never);
    expect(kept.status).toBe(200);
    expect((await a.ask('GET /api/drafts/:id', { id: draft })).body.to).toMatchObject([{ id, folder }]);
    expect((await a.ask('POST /api/drafts/:id/send', { id: draft }, { rev: kept.body.rev })).status).toBe(200);
    await vi.waitFor(async () => { await settle(id); expect((await a.ask('GET /api/conferences/:id/posts', { id }, { folder })).body.rows).toMatchObject([{ subject: 'Valves', folder }]); }, { timeout: 20_000, interval: 200 });
  });
});

describe('the people of a home', () => {
  it('the Directory shows those who are in it and chose to be listed, to somebody who is in it', async () => {
    const { id } = await build(a);
    await Promise.all([join(b, id), join(c, id)]);
    for (const [who, name] of [[b, 'Bo Finch'], [d, 'Di Swift']] as const) await from(() => directoryAt(env).list('directory', who.num, { name, location: '', chat: false, online: null }));
    const find = async (who: Member, more: object) => (await who.ask('GET /api/people', {}, { q: '', home: id, ...more })).body;
    expect((await find(a, {})).rows.map((r) => r.id)).toEqual([b.num]);
    expect((await find(a, { q: 'Bo' })).rows.map((r) => r.id)).toEqual([b.num]);
    expect((await find(a, { q: 'Bo Finch' })).rows.map((r) => r.id)).toEqual([b.num]);
    expect((await find(a, { q: 'Di' })).rows).toEqual([]);
    // Cy Wren is in and did not choose to be listed: nothing says so. Di Swift is not in, and asks nothing of it.
    expect(JSON.stringify(await find(a, {}))).not.toContain(c.num);
    expect((await d.ask('GET /api/people', {}, { q: '', home: id })).status).toBe(404);
    await give(a, id, b.num, 'none');
    expect((await find(a, {})).rows).toEqual([]);
    expect((await b.ask('GET /api/people', {}, { q: '', home: id })).status).toBe(404);
  });
  it('the end of an account takes the question, the place and the name of who made it', async () => {
    const { id } = await build(a, { entry: 'ask' });
    await Promise.all([join(b, id), join(c, id)]);
    await a.ask('POST /api/homes/:id/asks', { id }, { person: c.num, yes: true });
    const copy = (await conferenceAt(env, id).copyFor(id, b.num, null)) as unknown as { rows: unknown[] };
    expect(copy.rows).toMatchObject([{ kind: 'ask', value: { name: 'The Lark Nest' } }]);
    for (const who of [a, b, c]) expect(await from(() => conferenceAt(env, id).forget(id, who.num))).toMatchObject({ more: false });
    await settle(id);
    const left = await whole(id);
    for (const text of [a.num, b.num, c.num, 'Ada Lark', 'Bo Finch', 'Cy Wren']) expect(left, text).not.toContain(text);
    await settle(id);
    expect(tree.get(id)?.home?.by).toEqual({ id: null, name: expect.any(String) as string });
    expect(tree.get(id)?.home?.by.name).not.toBe('Ada Lark');
    // Nothing late writes somebody who left.
    expect((await conferenceAt(env, id).join(id, { id: b.num, name: 'Bo Finch' }))).toMatchObject({ refused: 'NOT_FOUND' });
  });
  it('the shortcut to a card is allowed, and the one to a home that nobody may know is not', async () => {
    const hidden = await build(a, { entry: 'invite' });
    expect((await b.ask('POST /api/desk/shortcuts', {}, { kind: 'conference', target: hidden.id, name: 'x', icon: 'desktop' })).status).toBe(404);
    expect((await from(() => personAt(env, a.num).places(a.num))).map((p) => [p.conference, p.role])).toEqual([[hidden.id, 'controller']]);
    expect((await deskOf(a)).seats).toMatchObject([{ conference: hidden.id, card: { icon: 'desktop', home: { entry: 'invite', theme: 'forest' } } }]);
  });
});
