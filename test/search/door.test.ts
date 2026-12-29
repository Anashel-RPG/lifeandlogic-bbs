// follows: proof, door
import { refuse } from '#hub-core/door/refusal';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wordsAt } from '../../workers/bbs/src/ask';
import { Board } from '../../workers/bbs/src/board/board';
import { forgetCopies } from '../../workers/bbs/src/board/copies';
import type { Place } from '../../workers/bbs/src/inside';
import { Conference } from '../../workers/bbs/src/leave/conference';
import { Person } from '../../workers/bbs/src/leave/person';
import type { FileRef, Role } from '../../workers/bbs/src/shapes/base';
import type { Branch, Post } from '../../workers/bbs/src/shapes/conf';
import type { Hit } from '../../workers/bbs/src/shapes/search';
import { env, member, visitor, type Member } from '../kit';
import { tells } from './told';

const DAY = Date.UTC(2026, 0, 5), OUTER = 'c-outer', INNER = 'c-inner', PUBLIC = 'c-public', HIDDEN = 'c-hidden', GONE = 'c-nowhere';
const branch = (id: string, name: string, parent: string | null, open: boolean): Branch => ({ id, name, parent, about: '', icon: 'conference', kind: 'talk', open, last: 9, at: DAY, order: 0 });
const place = (conference: string, name: string, role: Role, parent: string | null = null): Place => ({ conference, name, parent, last: 1, hidden: true, role });
const file = (name: string, about = ''): FileRef => ({ id: `f-${name.replace(/\W/g, '')}`, name, size: 10, type: 'image/png', path: '/files/x', print: null, about }) as unknown as FileRef;

/** What the conferences hold, and who may read each one. `null` is a visitor. */
let held: Map<string, Post>, readers: Record<string, (who: string | null) => boolean>, places: Record<string, Place[]>, mail: Record<string, Hit[]>, version = 1;
let ada: Member, bo: Member, cy: Member;

async function put(conference: string, n: number, body: string, over: Partial<Omit<Post, 'files'>> & { files?: FileRef[]; known?: boolean } = {}): Promise<void> {
  const { files = [], known = true, ...more } = over;
  held.set(`${conference} ${n}`, { n, from: { id: '900', name: 'Dora' }, subject: `Post ${n}`, at: DAY + n, size: 1, state: 'live', body, attached: files, ...more } as Post);
  if (known) await wordsAt(env).learn('words-1', { conference, n, from: '900', subject: `Post ${n}`, body, at: DAY + n, files: files.map((f) => `${f.name} ${f.about ?? ''}`).join('\n') });
}
const find = async (who: Member, q: string, where: 'all' | 'mail' | 'conferences' | 'files' | 'here' = 'all', conference?: string) => who.ask('GET /api/search', {},
  { q, where, ...(conference ? { conference } : {}) });
const letter = (id: string, subject: string, at = DAY): Hit => ({ target: { kind: 'letter', id }, who: 'Bo', subject, place: 'MailBox', at, piece: subject });

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });
beforeEach(async () => {
  held = new Map(); places = {}; mail = {};
  readers = { [OUTER]: (w) => w !== null, [INNER]: (w) => w !== null, [PUBLIC]: () => true, [HIDDEN]: (w) => w === ada.num };
  await forgetCopies();
  const v = ++version;
  vi.spyOn(Board.prototype, 'face').mockImplementation(() => ({ v }) as never);
  vi.spyOn(Board.prototype, 'tree').mockImplementation(() => ({ v, rooms: [], conferences: [branch(OUTER, 'Harbour', null, false), branch(INNER, 'Buoys', OUTER, false), branch(PUBLIC, 'News',
    OUTER, true)] }));
  vi.spyOn(Person.prototype, 'places').mockImplementation((num) => places[num] ?? []);
  vi.spyOn(Person.prototype, 'search').mockImplementation(((num: string) => mail[num] ?? []) as never);
  vi.spyOn(Conference.prototype, 'read').mockImplementation((id, who, n) => { const post = held.get(`${id} ${n}`); return post && readers[id]?.(who) ? post : refuse('NOT_FOUND'); });
  tells(() => refuse('TRY_AGAIN'));
  [ada, bo, cy] = await Promise.all([member('Ada'), member('Bo'), member('Cy')]);
  places[ada.num] = [place(HIDDEN, 'Two only', 'moderator', INNER)];
});
afterEach(() => { vi.restoreAllMocks(); });

describe('GET /api/search', () => {
  it('finds what this member may open, and says where each result lives', async () => {
    await put(INNER, 1, 'The marigold is moored');
    await put(HIDDEN, 1, 'marigold for two');
    await put(INNER, 2, 'marigold waits', { state: 'pending' });
    mail = { [ada.num]: [letter('l-ada', 'marigold to Ada', DAY + 50)], [bo.num]: [letter('l-bo', 'marigold to Bo')] };
    const a = (await find(ada, 'MARIGOLD')).body, b = (await find(bo, 'marigold')).body;
    expect(a.hits.map((h) => [h.target, h.place])).toEqual([
      [{ kind: 'letter', id: 'l-ada' }, 'MailBox'],
      [{ kind: 'post', conference: HIDDEN, n: 1 }, 'Conferences › Harbour › Buoys › Two only'],
      [{ kind: 'post', conference: INNER, n: 1 }, 'Conferences › Harbour › Buoys'],
    ]);
    expect(a.hits[2]!.piece).toBe('The marigold is moored');
    expect(b.hits.map((h) => h.target)).toEqual([{ kind: 'post', conference: INNER, n: 1 }, { kind: 'letter', id: 'l-bo' }]);
    expect(JSON.stringify([b, (await find(cy, 'marigold')).body])).not.toMatch(/Two only|for two|waits|Ada|"more":true/);
  });
  it('a closed conference and one that never existed give the same answer', async () => {
    await put(HIDDEN, 2, 'petunia');
    const [closed, never] = [await find(bo, 'petunia', 'here', HIDDEN), await find(bo, 'petunia', 'here', GONE)];
    expect([closed.status, closed.body]).toEqual([200, { q: 'petunia', hits: [], more: false }]);
    expect(never.body).toEqual(closed.body);
    expect((await find(ada, 'petunia', 'here', HIDDEN)).body.hits).toHaveLength(1);
  });
  it('a post of the board keeps its name, and one of a member who left says so', async () => {
    await put(INNER, 12, 'primrose', { from: { id: null, name: 'The board' } }); await put(INNER, 13, 'primrose', { from: { id: null, name: '' } });
    expect((await find(bo, 'primrose')).body.hits.map((h) => h.who)).toEqual(['Former member', 'The board']);
  });
  it('« here » holds the conference and those inside it', async () => {
    await put(OUTER, 3, 'lobelia'); await put(INNER, 3, 'lobelia'); await put(PUBLIC, 3, 'lobelia');
    expect((await find(bo, 'lobelia', 'here', OUTER)).body.hits).toHaveLength(3);
    expect((await find(bo, 'lobelia', 'here', INNER)).body.hits.map((h) => h.place)).toEqual(['Conferences › Harbour › Buoys']);
  });
  it('a right that was lost since the list was made, a removed post, and a post whose words changed give nothing', async () => {
    places[bo.num] = [place(HIDDEN, 'Two only', 'reader')];
    await put(HIDDEN, 4, 'verbena');
    await put(INNER, 4, 'verbena', { state: 'removed' });
    await put(INNER, 5, 'verbena');
    held.set(`${INNER} 5`, { ...held.get(`${INNER} 5`)!, body: 'something else' });
    expect((await find(bo, 'verbena')).body).toEqual({ q: 'verbena', hits: [], more: false });
  });
  it('who sees only the name of a conference finds nothing in it', async () => {
    await put(INNER, 6, 'zinnia');
    places[bo.num] = [place(INNER, 'Buoys', 'browser', OUTER)]; places[cy.num] = [place(INNER, 'Buoys', 'none', OUTER)];
    for (const who of [bo, cy]) expect((await find(who, 'zinnia')).body.hits).toEqual([]);
  });
  it('a visitor finds in the open conferences, and learns no name of another', async () => {
    await put(PUBLIC, 7, 'camellia', { files: [file('camellia.png')] }); await put(INNER, 7, 'camellia');
    const { status, body } = await find(visitor, 'camellia');
    expect(status).toBe(200);
    expect(body.hits.map((h) => [h.target, h.place])).toEqual([[{ kind: 'post', conference: PUBLIC, n: 7 }, 'Conferences › News']]);
    for (const where of ['files', 'mail'] as const) expect((await find(visitor, 'camellia', where)).body.hits, where).toEqual([]);
  });
  it('nobody finds an address by its pieces, and a member reads it in the post that another word finds', async () => {
    await put(PUBLIC, 14, 'Write to wisteria@hyacinth.example.test about the boats', { files: [file(`${'jonquil@hyacinth.example.test'}.png`)] });
    for (const [who, said] of [[visitor, '[email address]'], [bo, 'wisteria@hyacinth.example.test']] as const) {
      for (const q of ['wisteria', 'hyacinth', 'jonquil', 'wist*']) expect((await find(who, q)).body.hits, q).toEqual([]);
      expect((await find(who, 'boats')).body.hits.map((h) => h.piece)).toEqual([`Write to ${said} about the boats`]);
    }
  });
  it('a member who is suspended finds what a visitor finds', async () => {
    await put(PUBLIC, 8, 'begonia'); await put(INNER, 8, 'begonia');
    const out = await member('Eve', { standing: 'suspended' });
    expect((await find(out, 'begonia')).body.hits.map((h) => h.place)).toEqual(['Conferences › News']);
  });
  it('a file is found by its name and by its description, in posts and letters', async () => {
    await put(INNER, 9, 'See below', { files: [file('dahlia.png'), file('chart.png', 'The dahlia bed'), file('other.png')] });
    await put(HIDDEN, 9, 'See below', { files: [file('dahlia-secret.png')] });
    const inMail: Hit = { ...letter('l-1', 'dahlia.txt'), target: { kind: 'file', file: 'f-9', in: { letter: 'l-1' } } };
    mail = { [bo.num]: [inMail, letter('l-2', 'dahlia')] };
    const { hits } = (await find(bo, 'dahlia', 'files')).body;
    expect(hits.map((h) => h.subject)).toEqual(['dahlia.png', 'chart.png', 'dahlia.txt']);
    expect(hits[1]).toMatchObject({ target: { kind: 'file', in: { conference: INNER, n: 9 } }, piece: 'The dahlia bed', place: 'Conferences › Harbour › Buoys' });
  });
  it('« more » counts what this member may open, and never what was put aside', async () => {
    await Promise.all(Array.from({ length: 45 }, (_, i) => put(INNER, 101 + i, 'fuchsia', i < 5 ? {} : { state: 'removed' })));
    expect((await find(bo, 'fuchsia')).body).toMatchObject({ more: false, hits: { length: 5 } });
    await Promise.all(Array.from({ length: 41 }, (_, i) => put(INNER, 201 + i, 'gardenia')));
    expect((await find(bo, 'gardenia')).body).toMatchObject({ more: true, hits: { length: 40 } });
  });
  it('a conference or a MailBox that is silent is said, and the rest is given', async () => {
    await put(INNER, 11, 'heather'); await put(OUTER, 11, 'heather');
    const real = vi.mocked(Conference.prototype.read).getMockImplementation()!;
    vi.mocked(Conference.prototype.read).mockImplementation((id, who, n) => (id === OUTER ? refuse('TRY_AGAIN') : real(id, who, n)));
    expect((await find(bo, 'heather')).body).toMatchObject({ late: true, hits: [{ place: 'Conferences › Harbour › Buoys' }] });
  });
  it('an empty question and a place that is not one are refused, and a long text is cut', async () => {
    expect(await find(bo, ' ?! ')).toMatchObject({ status: 400, body: { error: 'BAD_REQUEST' } });
    expect((await find(bo, 'word', 'elsewhere' as never)).status).toBe(400);
    expect((await find(bo, 'word', 'here')).status).toBe(400);
    expect((await find(bo, 'w'.repeat(300))).body.q).toHaveLength(200);
  });
});
