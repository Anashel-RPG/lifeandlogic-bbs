// follows: proof
// The announcements of a conference: who reads them, who writes them, what stays unread, and what is left when an account or the conference ends.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt, from, personAt } from '../../workers/bbs/src/ask';
import { NOTICES } from '../../workers/bbs/src/conf/notices';
import type { Part } from '../../workers/bbs/src/inside';
import type { Notices } from '../../workers/bbs/src/shapes/conf';
import { env, member, visitor, type Member } from '../kit';
import { give, listen, log, make, operators, play } from './kit';

vi.mock('../../workers/bbs/src/ops/gate', async (real) => ({ ...(await real<object>()), operator: (request: Request) => Promise.resolve(operators.has(request.headers.get('cookie') ?? '')) }));
let operator: Member, controller: Member, reader: Member, outsider: Member, id: string;
beforeEach(async () => {
  play();
  [operator, controller, reader, outsider] = await Promise.all([member('Ada Lark'), member('Di Swan'), member('Cy Wren'), member('Zoé Finch')]);
  ({ id } = await make(controller, 'Radio', {}));
  operators.add(operator.cookie);
  expect((await operator.ask('PUT /api/conferences/:id', { id }, { visitors: 'reader' })).status).toBe(200);
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const announce = (who: Member, subject: string, body = 'At nine.', at = id) => who.ask('POST /api/conferences/:id/announcements', { id: at }, { subject, body });
async function list(who: Member, at = id): Promise<Notices['rows']> {
  const { status, body } = await who.ask('GET /api/conferences/:id/announcements', { id: at });
  expect(status).toBe(200);
  return body.rows;
}
const subjects = async (who: Member): Promise<readonly string[]> => (await list(who)).map((r) => r.subject);

describe('who reads and who writes', () => {
  it('shows an announcement to a member and to a visitor of a public conference, the newest first', async () => {
    expect(await list(reader)).toEqual([]);
    expect((await announce(operator, 'The line closes on Friday', 'From nine to ten.')).status).toBe(200);
    expect((await announce(operator, 'The line is back')).status).toBe(200);
    for (const who of [reader, visitor]) expect(await subjects(who)).toEqual(['The line is back', 'The line closes on Friday']);
    expect((await list(reader))[1]).toMatchObject({ body: 'From nine to ten.', from: { id: operator.num, name: 'Ada Lark' }, unread: true });
    expect((await list(visitor)).map((r) => r.unread)).toEqual([false, false]);
  });
  it('lets the operators of the board write, and nobody else, its controller included', async () => {
    const { body } = await announce(operator, 'One'), n = body.rows[0]!.n;
    for (const who of [controller, reader]) {
      expect((await announce(who, 'Mine')).status).toBe(403);
      expect((await who.ask('DELETE /api/conferences/:id/announcements/:n', { id, n: String(n) })).status).toBe(403);
    }
    expect((await announce(visitor, 'Mine')).status).toBe(401);
    expect(await subjects(reader)).toEqual(['One']);
  });
  it('says nothing of a hidden conference to somebody who has no place in it', async () => {
    const hidden = (await make(controller, 'Cellar', { hidden: true })).id;
    // An operator with no place in a private conference does not find it either.
    expect((await announce(operator, 'For you all', 'Here.', hidden)).status).toBe(404);
    expect((await give(controller, hidden, operator.num, 'reader')).status).toBe(200);
    expect((await announce(operator, 'For you all', 'Here.', hidden)).status).toBe(200);
    expect(await list(controller, hidden)).toHaveLength(1);
    for (const who of [outsider, visitor]) expect((await who.ask('GET /api/conferences/:id/announcements', { id: hidden })).status).toBe(404);
    expect((await announce(outsider, 'Let me in', 'Please.', hidden)).status).toBe(404);
    expect((await outsider.ask('POST /api/conferences/:id/announcements/read', { id: hidden }, { n: [1] })).status).toBe(404);
  });
  it('gives none to a member who may see the titles and open no message', async () => {
    await announce(operator, 'For the readers');
    expect((await give(controller, id, outsider.num, 'browser')).status).toBe(200);
    expect(await list(outsider)).toEqual([]);
    expect(await subjects(reader)).toEqual(['For the readers']);
  });
  it('lets whoever runs a BBS write in it, and nobody else who is there', async () => {
    const home = (await controller.ask('POST /api/homes', {}, { name: 'Signal Loft', about: '', entry: 'open', theme: 'forest', art: 'icon' })).body.id;
    expect((await reader.ask('POST /api/homes/:id/join', { id: home })).body.state).toBe('in');
    expect((await announce(reader, 'Mine', '', home)).status).toBe(403);
    expect((await give(controller, home, reader.num, 'moderator')).status).toBe(200);
    expect((await announce(reader, 'Mine', '', home)).status).toBe(403);
    const { status, body } = await announce(controller, 'Hello', 'All.', home);
    expect([status, body.rows.map((r) => [r.subject, r.from.name])]).toEqual([200, [['Hello', 'Di Swan']]]);
    expect((await reader.ask('DELETE /api/conferences/:id/announcements/:n', { id: home, n: String(body.rows[0]!.n) })).status).toBe(403);
    expect((await list(reader, home)).map((r) => [r.subject, r.unread])).toEqual([['Hello', true]]);
    // It is still not theirs to announce in a conference of the board.
    expect((await announce(controller, 'Mine')).status).toBe(403);
    expect((await controller.ask('DELETE /api/conferences/:id/announcements/:n', { id: home, n: String(body.rows[0]!.n) })).body.rows).toEqual([]);
  });
});

describe('what is written', () => {
  it('keeps twenty, and the oldest leaves', async () => {
    for (let i = 1; i <= NOTICES + 2; i++) expect((await announce(operator, `Number ${i}`)).status).toBe(200);
    const now = await subjects(reader);
    expect(now).toHaveLength(NOTICES);
    expect([now[0], now.at(-1)]).toEqual([`Number ${NOTICES + 2}`, 'Number 3']);
  });
  it('writes once what a page sends twice, and shortens what is too long', async () => {
    const by = { id: operator.num, name: 'Ada Lark' };
    for (let i = 0; i < 2; i++) await from(() => conferenceAt(env, id).announce(id, by, 'same-press', { subject: 'Once', body: '' }, true));
    expect(await subjects(reader)).toEqual(['Once']);
    expect((await announce(operator, 'S'.repeat(300), 'b'.repeat(9000))).status).toBe(200);
    const [long] = await list(reader);
    expect([long!.subject.length, long!.body.length]).toEqual([120, 4000]);
    expect((await announce(operator, '   ')).body).toMatchObject({ error: 'BAD_REQUEST', why: 'empty' });
  });
  it('takes one away, and a second press is no fault', async () => {
    await announce(operator, 'Stays');
    const n = (await announce(operator, 'Leaves')).body.rows[0]!.n;
    for (let i = 0; i < 2; i++) expect((await operator.ask('DELETE /api/conferences/:id/announcements/:n', { id, n: String(n) })).body.rows.map((r) => r.subject)).toEqual(['Stays']);
    expect(await subjects(visitor)).toEqual(['Stays']);
    await vi.waitFor(() => { expect(log.filter((l) => l.act.startsWith('announcement')).map((l) => [l.act, l.who, l.why])).toEqual([
      ['announcement written', operator.num, 'Stays'], ['announcement written', operator.num, 'Leaves'], ['announcement removed', operator.num, 'Leaves']]); });
  });
  it('tells the open windows, and moves no message', async () => {
    const line = await listen(reader, id);
    await announce(operator, 'Now');
    await vi.waitFor(() => { expect(line.words()).toEqual([{ say: 'announced', v: expect.any(Number) as number }]); });
    expect((await reader.ask('GET /api/conferences/:id/posts', { id }, {})).body).toMatchObject({ last: 0, rows: [] });
  });
});

describe('what is read', () => {
  it('stays read on every device of the member, and for them alone', async () => {
    const [one, two] = [(await announce(operator, 'One')).body.rows[0]!.n, (await announce(operator, 'Two')).body.rows[0]!.n];
    expect((await reader.ask('POST /api/conferences/:id/announcements/read', { id }, { n: [one] })).status).toBe(200);
    expect((await list(reader)).map((r) => [r.n, r.unread])).toEqual([[two, true], [one, false]]);
    expect((await list(outsider)).every((r) => r.unread)).toBe(true);
    // Whoever wrote them has read them.
    expect((await list(operator)).some((r) => r.unread)).toBe(false);
    expect((await reader.ask('POST /api/conferences/:id/announcements/read', { id }, { n: [two] })).status).toBe(200);
    expect((await list(reader)).some((r) => r.unread)).toBe(false);
    const copy = await runInDurableObject(personAt(env, reader.num), (object) => (object as unknown as { parts(): Record<string, (next: string | null) => Promise<Part>> }).parts()['desk']!(null));
    expect(copy.rows).toContainEqual({ kind: 'announcements read', value: { conference: id, n: [two, one] } });
  });
  it('keeps no number that is not there, and a new announcement is never read already', async () => {
    const n = (await announce(operator, 'One')).body.rows[0]!.n;
    await reader.ask('POST /api/conferences/:id/announcements/read', { id }, { n: [n, n + 1, n + 2] });
    expect(await from(() => personAt(env, reader.num).noticesRead(reader.num, id))).toEqual([n]);
    await operator.ask('DELETE /api/conferences/:id/announcements/:n', { id, n: String(n) });
    expect((await announce(operator, 'Two')).body.rows[0]!.n).toBeGreaterThan(n);
    expect((await list(reader)).map((r) => r.unread)).toEqual([true]);
  });
});

describe('what leaves', () => {
  it('keeps the announcement of somebody whose account ended, under no name', async () => {
    await announce(operator, 'One');
    expect(await from(() => conferenceAt(env, id).forget(id, operator.num))).toMatchObject({ more: false });
    expect((await list(reader)).map((r) => [r.subject, r.from])).toEqual([['One', { id: null, name: 'Former member' }]]);
    expect(await from(() => conferenceAt(env, id).announce(id, { id: operator.num, name: 'Ada Lark' }, 'late', { subject: 'Late', body: '' }, true)).catch((e: unknown) => String(e))).toContain('NOT_FOUND');
  });
  it('in a BBS it is the word of its author: it goes in their copy, and it leaves with their account', async () => {
    const home = (await controller.ask('POST /api/homes', {}, { name: 'Signal Loft', about: '', entry: 'open', theme: 'forest', art: 'icon' })).body.id, at = conferenceAt(env, home);
    expect((await give(controller, home, reader.num, 'controller')).status).toBe(200);
    await announce(controller, 'One', 'At nine.', home);
    await announce(reader, 'Two', 'At ten.', home);
    const copy = (await at.copyFor(home, controller.num, null)) as unknown as Part;
    expect(copy.rows).toMatchObject([{ kind: 'announcement', value: { name: 'Signal Loft', subject: 'One', body: 'At nine.' } }]);
    expect(await from(() => at.forget(home, controller.num))).toMatchObject({ more: false });
    expect((await list(reader, home)).map((r) => r.subject)).toEqual(['Two']);
    await announce(operator, 'Of the board');
    expect(((await conferenceAt(env, id).copyFor(id, operator.num, null)) as unknown as Part).rows).toEqual([]);
  });
  it('empties the table when the conference ends', async () => {
    const other = (await make(controller, 'Short', {})).id;
    await announce(operator, 'One', '', other);
    expect((await controller.ask('DELETE /api/conferences/:id', { id: other }, { sure: true })).status).toBe(200);
    expect(await runInDurableObject(conferenceAt(env, other), (_, { storage }) => storage.sql.exec('SELECT COUNT(*) AS n FROM notices').one().n)).toBe(0);
  });
});
