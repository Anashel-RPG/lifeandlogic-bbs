// follows: proof, need
// The agent of a member: how it is connected, what ends it, one vote, and who reads the three folders. The stand-in of the practice place plays the portal.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { held, nameFrom, shownIn } from '../../workers/bbs/src/agent/portal';
import { from, personAt } from '../../workers/bbs/src/ask';
import type { Way } from '../../workers/stand-in/src/portal';
import type { AskAgent, Back, PortalView, Shelf } from '../../workers/bbs/src/shapes/agent';
import type { ConferenceView } from '../../workers/bbs/src/shapes/conf';
import type { Entry } from '../../workers/bbs/src/shapes/home';
import { env, member, visitor, type Env, type Member } from '../kit';
import { mine, operators, play, settle, tree } from '../conf/kit';
import { gone, inside, leaves, ringUntil } from '../leave/play';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
const hand = (env as Env & { HAND: { portal(asked: { way?: Way; fresh?: true }): Promise<unknown> } }).HAND;
const plays = async (way: Way, fresh?: true): Promise<void> => { held.clear(); expect(await hand.portal({ way, ...(fresh && { fresh }) })).toBe(way); };
const CODE = () => `practice-${crypto.randomUUID()}`;
let a: Member, b: Member, op: Member;
beforeEach(async () => { play(); [a, b, op] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Op Heron')]); operators.add(op.cookie); await plays('usual', true); });
afterEach(async () => { await plays('usual'); operators.delete(op.cookie); vi.restoreAllMocks(); });

interface Place { readonly id: string; readonly stories: string; readonly ideas: string; readonly rewards: string; readonly plain: string }
async function build(entry: Entry = 'open', by = a): Promise<Place> {
  const { body: { id } } = await by.ask('POST /api/homes', {}, { name: `BBS of ${by.name}`, about: '', entry, theme: 'forest', art: 'icon' });
  mine.add(id);
  const folder = async (name: string, shelf?: Shelf): Promise<string> => {
    const made = await by.ask('PUT /api/homes/:id/folders', { id }, { name }), one = made.body.home!.folders.find((f) => f.name === name)!.id;
    if (shelf) expect((await op.ask('PUT /api/homes/:id/folders', { id }, { id: one, shelf })).status).toBe(200);
    return one;
  };
  const place = { id, stories: await folder('Stories', 'stories'), ideas: await folder('Ideas', 'ideas'), rewards: await folder('Rewards', 'rewards'), plain: await folder('Plain') };
  await settle(id);
  return place;
}
const see = (who: Member, id: string, folder: string) => who.ask('GET /api/portal/:id/:folder', { id, folder });
const press = (who: Member, ask: AskAgent) => who.ask('POST /api/agent/connect', {}, ask);
const finish = (who: Member, code: string) => who.ask('POST /api/agent/finish', {}, { code });
const markIt = (who: Member, id: string, folder: string, file: string, mark: 'yes' | 'no' | 'up' | 'down', nonce = crypto.randomUUID()) => who.ask('POST /api/portal/:id/:folder/mark', { id, folder }, { file, mark, nonce });
async function connect(who: Member, ask: AskAgent): Promise<string> {
  const code = CODE();
  expect((await press(who, ask)).status).toBe(200);
  expect((await finish(who, code)).body).toMatchObject({ cast: ask.mark ? 'done' : 'none' });
  return (await inside(who.num, (s) => s.kv.get<{ handle: string }>('agent')))!.handle;
}
const kept = (num: string) => inside(num, (s) => Object.fromEntries(['agent', 'agent-ask', 'agent-vote', 'agent-ending'].map((name) => [name, s.kv.get(name)]).filter(([, v]) => v !== undefined)));
const stands = async (handle: string): Promise<boolean> => (await env.PORTAL!.mine(handle)).ok;
const quietly = async (num: string): Promise<void> => ringUntil(num, async () => (await kept(num))['agent-ending'] === undefined);

it('the page hears of the portal in its first answer, and what it is called', async () => {
  expect((await b.ask('GET /api/hello')).body.board.portal).toEqual({ name: 'portal.example.com', home: 'https://portal.example.com/home' });
});
describe('the connection', () => {
  it('goes to the page of the portal with a print of the proof, and nothing that says who asks', async () => {
    const { id, stories } = await build(), { body: { to } } = await press(b, { id, folder: stories, file: 'lamp', mark: 'yes' }), at = new URL(to);
    expect(at.origin + at.pathname).toBe('https://portal.example.com/connect/bbs');
    expect([...at.searchParams.keys()]).toEqual(['c']);
    const { proof } = (await kept(b.num))['agent-ask'] as { proof: string }, print = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof)));
    expect(proof).toMatch(/^[\w-]{43}$/);
    expect(atob(at.searchParams.get('c')!.replaceAll('-', '+').replaceAll('_', '/'))).toBe(String.fromCharCode(...print));
    expect(to).not.toContain(proof);
  });
  it('comes back to the same file, with the vote done once', async () => {
    const { id, stories } = await build(), code = CODE(), back: Back = { id, folder: stories, file: 'lamp' };
    await press(b, { ...back, mark: 'yes' });
    const said = (await finish(b, code)).body;
    expect(said).toEqual({ since: expect.any(Number), back, cast: 'done' });
    // The answer was lost, so the page asks again: the same words, and no second vote.
    expect((await finish(b, code)).body).toMatchObject({ since: said.since, back, cast: 'none' });
    const seen = (await see(b, id, stories)).body;
    expect(seen).toMatchObject({ agent: said.since, mine: { lamp: 'yes' }, terms: true });
    expect(seen.files.find((f) => f.id === 'lamp')!.votes).toMatchObject({ yes: 1, no: 0 });
    expect(await kept(b.num)).toEqual({ agent: expect.objectContaining({ since: said.since }) });
  });
  it('a cancel, a refused code and a late one leave nothing, and the page knows where it was', async () => {
    const { id, stories } = await build(), back = { id, folder: stories, file: 'lamp' };
    await press(b, back);
    expect((await finish(b, 'no')).body).toEqual({ since: null, back, cast: 'none' });
    await press(b, back);
    expect((await finish(b, 'not-of-the-portal')).body).toMatchObject({ error: 'CLOSED', why: 'refused' });
    expect(await kept(b.num)).toEqual({});
    await press(b, back);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 601_000);
    expect((await finish(b, CODE())).body).toMatchObject({ error: 'CLOSED', why: 'late' });
  });
  it('opens for the session that asked, and for no other session or member', async () => {
    const { id, stories } = await build(), code = CODE();
    await press(b, { id, folder: stories, file: '' });
    expect((await finish(a, code)).body).toMatchObject({ error: 'CLOSED', why: 'late' });
    const asked = (await kept(b.num))['agent-ask'] as { session: string };
    expect(await from(() => personAt(env, b.num).agentCame(b.num, 'another-session', code)).catch((e: { why?: string }) => e.why)).toBe('late');
    expect(await from(() => personAt(env, b.num).agentCame(b.num, asked.session, code))).toEqual({ proof: expect.any(String) });
  });
  it('a sign-out between the press and the return ends it, and what was made over there is ended', async () => {
    const { id, stories } = await build(), code = CODE(), me = personAt(env, b.num);
    await press(b, { id, folder: stories, file: '' });
    const { session } = (await kept(b.num))['agent-ask'] as { session: string }, { proof } = await from(() => me.agentCame(b.num, session, code)) as { proof: string };
    const made = await env.PORTAL!.finish(code, proof) as { handle: string };
    await from(() => me.endSession(b.num, session));
    expect(await from(() => me.agentKeep(b.num, session, code, made.handle)).catch((e: { why?: string }) => e.why)).toBe('late');
    await quietly(b.num);
    expect(await stands(made.handle)).toBe(false);
    expect(await kept(b.num)).toEqual({});
  });
  it('a Worker that stopped in the middle leaves no connection: the object undoes it a minute later', async () => {
    const { id, stories } = await build(), code = CODE(), me = personAt(env, b.num);
    await press(b, { id, folder: stories, file: '' });
    const { session } = (await kept(b.num))['agent-ask'] as { session: string }, { proof } = await from(() => me.agentCame(b.num, session, code)) as { proof: string };
    const made = await env.PORTAL!.finish(code, proof) as { handle: string };
    expect(await stands(made.handle)).toBe(true);
    await ringUntil(b.num, async () => !Object.keys(await kept(b.num)).length);
    expect(await stands(made.handle)).toBe(false);
  });
  it('a second agent ends the first one, and the same one again does not', async () => {
    const { id, stories } = await build(), back = { id, folder: stories, file: '' }, first = await connect(b, back), second = await connect(b, back);
    expect(second).not.toBe(first);
    await quietly(b.num);
    expect([await stands(first), await stands(second)]).toEqual([false, true]);
    const { session } = (await kept(b.num))['agent'] as { session: string };
    await from(() => personAt(env, b.num).agentKeep(b.num, session, 'practice-again', second));
    expect((await kept(b.num))['agent-ending']).toBeUndefined();
  });
  it('no page, no list and no copy of the account ever holds the key', async () => {
    const { id, stories } = await build(), handle = await connect(b, { id, folder: stories, file: 'lamp', mark: 'yes' });
    const all = await Promise.all([see(b, id, stories), b.ask('GET /api/agent'), b.ask('GET /api/desk'), b.ask('GET /api/hello'), b.ask('GET /api/sessions')]);
    for (const { body } of all) expect(JSON.stringify(body)).not.toContain(handle);
    const page = await inside(b.num, async (_, person) => (person as unknown as { parts(): Record<string, (next: null) => Promise<{ rows: unknown[] }>> }).parts()['account']!(null));
    expect(page.rows).toContainEqual({ kind: 'agent', value: { agent: expect.any(Number) } });
    expect(JSON.stringify(page)).not.toContain(handle);
  });
});

describe('the end of a connection', () => {
  it('« Disconnect » ends it here at once and over there as soon as the portal answers', async () => {
    const { id, stories } = await build(), handle = await connect(b, { id, folder: stories, file: '' });
    await plays('broken');
    expect((await b.ask('POST /api/agent/disconnect')).body).toEqual({ since: null });
    expect((await b.ask('GET /api/agent')).body).toEqual({ since: null });
    expect((await kept(b.num))['agent-ending']).toEqual([handle]);
    await plays('closed');
    await quietly(b.num);
    await plays('usual');
    expect(await stands(handle)).toBe(false);
  });
  it('over there: the next read or the next vote drops the key, and a fault drops nothing', async () => {
    const { id, stories } = await build();
    await connect(b, { id, folder: stories, file: '' });
    for (const way of ['closed', 'broken'] as const) {
      await plays(way);
      expect((await see(b, id, stories)).status, way).toBeGreaterThanOrEqual(400);
      expect((await markIt(b, id, stories, 'lamp', 'yes')).status, way).toBeGreaterThanOrEqual(400);
      expect((await kept(b.num))['agent'], way).toBeDefined();
    }
    await plays('gone');
    expect((await see(b, id, stories)).body).toMatchObject({ agent: null, mine: null });
    expect(await kept(b.num)).toEqual({});
    await plays('usual');
    await connect(b, { id, folder: stories, file: '' });
    await plays('gone');
    expect((await markIt(b, id, stories, 'lamp', 'yes')).body).toMatchObject({ error: 'CLOSED', why: 'agent' });
    expect(await kept(b.num)).toEqual({});
  });
  it('a key that was replaced meanwhile is not lost by the « gone » of the one before', async () => {
    const { id, stories } = await build(), first = await connect(b, { id, folder: stories, file: '' }), second = await connect(b, { id, folder: stories, file: '' });
    await from(() => personAt(env, b.num).agentLeave(b.num, first));
    expect((await kept(b.num))['agent']).toMatchObject({ handle: second });
  });
  it('the end of the account waits for the portal, and keeps the key until it has answered', async () => {
    const { id, stories } = await build(), handle = await connect(b, { id, folder: stories, file: '' });
    await plays('broken');
    const { status, body: { number } } = await b.ask('POST /api/leave', {}, { sure: b.name });
    expect(status).toBe(200);
    for (let i = 0; i < 6; i++) await ringUntil(b.num, () => Promise.resolve(i > 0), 1).catch(() => undefined);
    expect((await kept(b.num))['agent-ending']).toEqual([handle]);
    await plays('usual');
    expect(await stands(handle)).toBe(true);
    await gone(b, number);
    expect(await stands(handle)).toBe(false);
    expect(await kept(b.num)).toEqual({});
  });
  it('the end of the account goes to its end when the board has no portal any more, and the log says what it could not ask', async () => {
    const { id, stories } = await build(), handle = await connect(b, { id, folder: stories, file: '' }), said: unknown[] = [];
    await inside(b.num, (_, person) => { const it = person as unknown as { env: object }; it.env = { ...it.env, PORTAL: undefined }; });
    vi.spyOn(console, 'error').mockImplementation((line) => { said.push(line); });
    const { body: { number } } = await b.ask('POST /api/leave', {}, { sure: b.name });
    await gone(b, number);
    expect(await kept(b.num)).toEqual({});
    expect(said).toContainEqual(expect.objectContaining({ code: 'OWED_REFUSED', kind: 'agent', count: 1 }));
    expect(JSON.stringify(said)).not.toContain(handle);
  });
  it('an account that ends while a code is on its way leaves no connection', async () => {
    const { id, stories } = await build(), code = CODE(), me = personAt(env, b.num);
    await press(b, { id, folder: stories, file: '' });
    const { session } = (await kept(b.num))['agent-ask'] as { session: string }, { proof } = await from(() => me.agentCame(b.num, session, code)) as { proof: string };
    const made = await env.PORTAL!.finish(code, proof) as { handle: string };
    await leaves(b);
    expect(await stands(made.handle)).toBe(false);
  });
});

describe('the three folders', () => {
  it('name a reward by the thing that its description begins with, and leave no field out', async () => {
    const { id, rewards } = await build(), { files: [cup] } = (await see(b, id, rewards)).body;
    expect(cup).toEqual({ id: 'reward-cup', name: 'White enamel cup', by: '', place: '', year: '', text: 'A white enamel cup stands on a table. Nobody made it.', pictures: [], sources: [], at: null,
      votes: { ups: 3 }, film: null });
    for (const [words, name] of [['Two brushed steel tags with rounded corners hang from a chain.', 'Two brushed steel tags'], ['A long, rectangular 25-liter bag in canvas.', 'Long, rectangular 25-liter bag'],
      ['An open case', 'Open case'], ['The K-12 is a radio.', 'K-12'], ['', ''], [`A ${'very '.repeat(30)}big hat`, `V${'very '.repeat(14).slice(1).trim()}…`]] as const) expect(nameFrom(words)).toBe(name);
  });
  it('show every approved idea to every member who reads the BBS, with an agent or without', async () => {
    const { id, stories, ideas, rewards } = await build(), files = async (who: Member, folder: string) => (await see(who, id, folder)).body.files;
    expect((await files(b, ideas)).map((f) => f.id)).toEqual(Array.from({ length: 50 }, (_, i) => `idea-${String(i + 1).padStart(2, '0')}`));
    expect((await files(b, rewards)).map((f) => [f.name, f.votes])).toEqual([['White enamel cup', { ups: 3 }], ['Yellow rain coat', { ups: 1 }]]);
    const [story] = await files(b, stories);
    expect(story).toMatchObject({ name: 'The Lamp of the Harbour', place: 'Harbour, Nowhere', year: '1900', by: '', votes: { yes: 0, no: 0 }, film: { parts: [{ label: 'The place' }, {}, {}] } });
    const before = await files(b, ideas);
    // The portal writes « An agent » for one who has no name yet.
    expect(before.map((f) => f.by).join('')).toBe('');
    await connect(b, { id, folder: ideas, file: '' });
    expect(await files(b, ideas)).toEqual(before);
  });
  it('stop after 42 pages of the portal, and the log says it only when more were left', async () => {
    const said: unknown[] = [], read = async (pages: number): Promise<number> => {
      held.clear();
      let page = 0;
      const PORTAL = { ideas: async () => ({ ok: true, items: [{ id: `idea-${++page}`, by: '', ups: 0, words: '', pictures: [] }], next: page < pages ? `idea-${page}` : null }) };
      return (await shownIn({ ...env, PORTAL } as never, 'ideas')).files.length;
    };
    vi.spyOn(console, 'error').mockImplementation((line) => { said.push(line); });
    expect([await read(42), said]).toEqual([42, []]);
    expect(await read(43)).toBe(42);
    expect(said).toEqual([expect.objectContaining({ code: 'COUNT_REACHED', kind: 'ideas', count: 42 })]);
    held.clear();
  });
  it('are closed to a visitor, to a stranger of the BBS, and in a folder of messages', async () => {
    // Only its members read a BBS with a door, so its maker is the operator who placed the folders.
    const { id, stories, plain } = await build('ask', op);
    expect((await see(visitor, id, stories)).status).toBe(401);
    expect((await see(b, id, stories)).status).toBe(404);
    expect((await see(op, id, plain)).status).toBe(404);
    for (const who of [visitor, b]) expect((await who.fetch(`/files/portal/${id}/${stories}/i/0000000000000010.jpg`)).status).toBe(who === b ? 404 : 401);
    const file = await op.fetch(`/files/portal/${id}/${stories}/i/0000000000000010.jpg`);
    expect([file.status, file.headers.get('content-type'), file.headers.get('x-robots-tag')]).toEqual([200, 'image/png', 'noindex, nofollow']);
    expect(file.headers.get('content-security-policy')).toContain('sandbox');
    expect((await op.fetch(`/files/portal/${id}/${stories}/idea/${'0'.repeat(32)}`)).headers.get('cache-control')).toContain('no-store');
    expect((await press(b, { id, folder: stories, file: '' })).status).toBe(404);
  });
  it('give the pictures, the sounds and the room of the projector by their exact names, and nothing beside them', async () => {
    const { id, stories } = await build(), at = `/files/portal/${id}/${stories}/`;
    for (const name of ['rp-0000000000/plates/rp-world/plates.json', 'rp-0000000000/audio/sfx/hit.mp3', 'a/mark.webp', 'a/land.txt']) {
      const file = await b.fetch(at + name);
      expect([file.status, file.headers.get('cache-control')], name).toEqual([200, 'private, max-age=86400, no-transform']);
    }
    for (const name of ['rp-0000000000/plates/rp-world/deep/x.json', 'rp-0000000000/plates.json', 'media/a/mark.webp', 'a/%2e%2e%2fmark.webp', 'a/', '']) expect((await b.fetch(at + name)).status, name).toBeGreaterThanOrEqual(400);
  });
  it('are placed by an operator, and by nobody who runs a BBS', async () => {
    const { id, plain, stories } = await build();
    expect((await a.ask('PUT /api/homes/:id/folders', { id }, { id: plain, shelf: 'stories' })).body).toMatchObject({ error: 'CLOSED', why: 'shelf' });
    expect((await a.ask('PUT /api/homes/:id/folders', { id }, { name: 'New', shelf: 'ideas' })).status).toBe(403);
    // Its name and its place stay theirs, and what it shows does not move.
    const { body } = await a.ask('PUT /api/homes/:id/folders', { id }, { id: stories, name: 'Official Stories' });
    expect((body as ConferenceView).home!.folders.find((f) => f.id === stories)).toMatchObject({ name: 'Official Stories', shelf: 'stories' });
    expect((await op.ask('PUT /api/homes/:id/folders', { id }, { id: stories, shelf: 'none' })).body.home!.folders.find((f) => f.id === stories)).not.toHaveProperty('shelf');
  });
  it('one of events shows the calendar of its BBS: everybody reads it, and only who runs the BBS writes', async () => {
    const { id, stories, ideas, rewards, plain } = await build(), at = Date.now(), day = { from: at, to: at + 86_400_000, conference: id };
    expect((await a.ask('PUT /api/homes/:id/folders', { id }, { id: plain, shelf: 'events' })).body).toMatchObject({ error: 'CLOSED', why: 'shelf' });
    expect((await op.ask('PUT /api/homes/:id/folders', { id }, { id: plain, shelf: 'events' })).body.home!.folders.find((f) => f.id === plain)).toMatchObject({ shelf: 'events' });
    expect((await see(b, id, plain)).body).toMatchObject({ error: 'NOT_FOUND' });
    const event = { title: 'First night', place: '', note: '', starts: at + 3_600_000, ends: at + 7_200_000, day: null, zone: 'America/Toronto', colour: 0, invite: [], conference: id };
    expect((await b.ask('PUT /api/dates/:id', { id: 'theirs' }, { ...event, id: 'theirs' })).status).toBe(403);
    expect((await a.ask('PUT /api/dates/:id', { id: 'night' }, { ...event, id: 'night' })).status).toBe(200);
    expect((await b.ask('GET /api/dates', {}, day)).body.rows.map((d) => [d.title, d.mine])).toEqual([['First night', false]]);
    // It is no part of the portal: alone, it puts no icon on the background of anybody.
    for (const folder of [stories, ideas, rewards]) await op.ask('PUT /api/homes/:id/folders', { id }, { id: folder, shelf: 'none' });
    await settle(id);
    expect(tree.get(id)?.home).not.toHaveProperty('portal');
  });
  it('put the icon of their BBS on the background of every member, and of no other BBS', async () => {
    const card = (id: string) => tree.get(id)?.home, { id, stories, ideas, rewards } = await build();
    expect(card(id)).toMatchObject({ entry: 'open', portal: true });
    for (const folder of [stories, ideas, rewards]) await op.ask('PUT /api/homes/:id/folders', { id }, { id: folder, shelf: 'none' });
    await settle(id);
    expect(card(id)).not.toHaveProperty('portal');
  });
  it('what was taken back over there leaves within a minute', async () => {
    const { id, ideas } = await build();
    expect((await see(b, id, ideas)).body.files).toHaveLength(50);
    expect(await hand.portal({ way: 'closed' })).toBe('closed');
    expect((await see(b, id, ideas)).status).toBe(200);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 60_001);
    expect((await see(b, id, ideas)).body).toMatchObject({ error: 'CLOSED', why: 'portal' });
  });
});

describe('a vote', () => {
  it('is one for each agent, and changes when the member changes their mind', async () => {
    const { id, stories, ideas } = await build();
    expect((await markIt(b, id, stories, 'bells', 'yes')).body).toMatchObject({ error: 'CLOSED', why: 'agent' });
    await connect(b, { id, folder: stories, file: '' });
    const one = crypto.randomUUID();
    for (const nonce of [one, one, crypto.randomUUID()]) expect((await markIt(b, id, stories, 'bells', 'yes', nonce)).body).toEqual({ votes: { yes: 1, no: 0 }, mine: 'yes' });
    const counted = async (): Promise<unknown> => (await see(b, id, stories)).body.files.find((f) => f.id === 'bells')!.votes;
    expect(await counted()).toEqual({ yes: 1, no: 0 });
    expect((await markIt(b, id, stories, 'bells', 'no')).body).toEqual({ votes: { yes: 0, no: 1 }, mine: 'no' });
    expect(await counted()).toEqual({ yes: 0, no: 1 });
    expect((await markIt(b, id, ideas, 'idea-01', 'up')).body).toEqual({ votes: { ups: 51 }, mine: 'up' });
    expect((await markIt(b, id, ideas, 'idea-01', 'down')).body).toEqual({ votes: { ups: 50 }, mine: null });
  });
  it('takes only what this folder shows', async () => {
    const { id, stories, ideas, plain } = await build();
    await connect(b, { id, folder: stories, file: '' });
    expect((await markIt(b, id, stories, 'bells', 'up')).status).toBe(400);
    expect((await markIt(b, id, ideas, 'idea-01', 'yes')).status).toBe(400);
    expect((await markIt(b, id, ideas, 'idea-99', 'up')).body).toMatchObject({ error: 'NOT_FOUND' });
    expect((await markIt(b, id, plain, 'bells', 'yes')).status).toBe(404);
  });
  it('whose answer is lost may be counted, and the page then reads what the portal has', async () => {
    const { id, stories } = await build();
    await connect(b, { id, folder: stories, file: '' });
    await plays('late');
    expect((await markIt(b, id, stories, 'pond', 'yes')).body.error).toBe('TRY_AGAIN');
    await plays('usual');
    expect((await see(b, id, stories)).body.mine).toEqual({ pond: 'yes' });
  });
  it('that was pressed before the agent was there is tried again with the same code, and says when it is not sure', async () => {
    const { id, stories } = await build(), code = CODE(), me = personAt(env, b.num);
    await press(b, { id, folder: stories, file: 'pond', mark: 'no' });
    const { session } = (await kept(b.num))['agent-ask'] as { session: string }, { proof } = await from(() => me.agentCame(b.num, session, code)) as { proof: string };
    const { handle } = await env.PORTAL!.finish(code, proof) as { handle: string };
    await from(() => me.agentKeep(b.num, session, code, handle));
    await plays('late');
    expect((await finish(b, code)).body.cast).toBe('unsure');
    await plays('usual');
    expect((await kept(b.num))['agent-vote']).toMatchObject({ file: 'pond', mark: 'no' });
    expect((await finish(b, code)).body.cast).toBe('done');
    expect((await see(b, id, stories)).body.mine).toEqual({ pond: 'no' });
    await plays('terms');
    await press(b, { id, folder: stories, file: 'pond', mark: 'yes' });
    expect((await finish(b, CODE())).body.cast).toBe('terms');
    expect((await see(b, id, stories)).body as PortalView).toMatchObject({ terms: false, mine: {} });
  });
  it('that waited ten minutes for its answer is forgotten, and the agent stays', async () => {
    const { id, stories } = await build(), code = CODE(), me = personAt(env, b.num);
    await press(b, { id, folder: stories, file: 'pond', mark: 'no' });
    const { session } = (await kept(b.num))['agent-ask'] as { session: string }, { proof } = await from(() => me.agentCame(b.num, session, code)) as { proof: string };
    await from(async () => me.agentKeep(b.num, session, code, (await env.PORTAL!.finish(code, proof) as { handle: string }).handle));
    await ringUntil(b.num, async () => (await kept(b.num))['agent-vote'] === undefined);
    expect(Object.keys(await kept(b.num))).toEqual(['agent']);
  });
});
