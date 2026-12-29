// follows: proof, owner, need
// A report about words that have left their place. The place of the item says so, the report still closes, and nobody reads that something came back.
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { conferenceAt, deskAt, personAt, roomAt } from '../../workers/bbs/src/ask';
import { Conference } from '../../workers/bbs/src/index';
import { saidOf, type CaseRow } from '../../workers/bbs/src/ops/cases';
import { ownItem } from '../../workers/bbs/src/ops/words';
import type { ReportSlip } from '../../workers/bbs/src/shapes/ops';
import { plant, talk } from '../chat/kit';
import { DAY, env, type Member } from '../kit';
import { caseOf, conference, inDesk, joined, judge, letter, logOf, mailbox, operator, post, reported, settle, word } from './help';

vi.setConfig({ testTimeout: 120_000 });
afterEach(() => { vi.restoreAllMocks(); });
type Works = { jobs(): Record<string, { run(): unknown }> };
/** The last day of a text is played: its row says that it is over, and its object does the work of that day. */
const over = (at: object, sql: string, n: number, job: string) => runInDurableObject(at as DurableObjectStub, async (object, { storage }) => {
  expect(storage.sql.exec(sql, n).rowsWritten).toBeGreaterThan(0);
  await (object as unknown as Works).jobs()[job]!.run();
});
const postLeaves = (where: string, n: number) => over(conferenceAt(env, where), 'UPDATE posts SET ends = 1 WHERE n = ?', n, 'ends');
const lineLeaves = (room: string, n: number) => over(roomAt(env, room), 'UPDATE lines SET at = 1 WHERE n = ?', n, 'old');
/** The words of a case leave it, as they do 180 days after its decision. */
const ages = (one: string) => inDesk(async (desk, { storage }) => {
  storage.sql.exec('UPDATE cases SET judged = ? WHERE id = ?', Date.now() - 181 * DAY, one);
  await (desk as unknown as Works).jobs()['words']!.run();
});
const opened = async (op: Member, one: string) => (await op.ask('GET /api/ops/cases/:id', { id: one })).body;
/** What the board wrote to somebody, whole. */
const fromTheBoard = async (who: Member) => {
  const rows = (await mailbox(who)).filter((row) => row.who === env.BOARD && row.id !== 'welcome');
  return Promise.all(rows.map(async ({ id }) => (await who.ask('GET /api/mail/:id', { id })).body));
};
const again = async (who: Member) => (await fromTheBoard(who)).filter((one) => one.subject === 'One of your items is open again');
const answerOf = async (who: Member, { number }: ReportSlip) => (await who.ask('GET /api/reports')).body.rows.find((row) => row.number === number)!.answer;
const OLD = { status: 409, body: { error: 'CHANGED', why: 'old' } }, GONE = 'We read this report. This item is no longer on the board.';

describe('an item whose words have left their place', () => {
  it('a post stays away whatever was decided since its removal, and its report closes without a word to its author', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], one = await post(c, await conference(a), 'Too late', word());
    const slip = await reported(b, one), { id } = await caseOf(a, slip);
    await judge(a, id, { verdict: 'remove', why: 'Rude' });
    expect(await opened(a, id)).not.toHaveProperty('left');
    await postLeaves(one.conference, one.n);
    // The second decision of the case is of today, and the text left all the same.
    expect((await judge(a, id, { verdict: 'remove', why: 'Rude, and said twice' })).body).toMatchObject({ removed: true, left: true });
    expect(await opened(a, id)).toMatchObject({ removed: true, left: true, item: { title: 'Too late', around: [] } });
    expect(await judge(a, id, { verdict: 'restore', why: 'Read again' })).toMatchObject(OLD);
    expect((await judge(a, id, { verdict: 'nothing', why: 'Dealt with' })).body).toMatchObject({ state: 'closed', removed: true, left: true, decided: { verdict: 'nothing' } });
    await settle(b, c);
    expect([await again(c), await answerOf(b, slip)]).toEqual([[], `${GONE} Dealt with`]);
    expect((await fromTheBoard(b)).filter(({ body }) => body.includes(`${GONE} Dealt with`))).toHaveLength(1);
  });
  it('a line that three members reported, and that left its room, closes with no sanction and no letter to its author', async () => {
    const [a, c] = [await operator(), await joined('Cleo')], many = [await joined('Basil', 8), await joined('Dana', 9), await joined('Emil', 10)], room = await plant();
    const { n } = (await talk(c, room, word())).body, slips: ReportSlip[] = [];
    for (const who of many) slips.push(await reported(who, { kind: 'line', room, n }));
    const found = await caseOf(a, slips[0]!);
    expect([found.state, found.folded]).toEqual(['open', true]);
    // It was said long before its report, so it leaves its room while the report is young.
    await lineLeaves(room, n);
    expect(await judge(a, found.id, { verdict: 'restore', why: 'A joke' })).toMatchObject(OLD);
    expect((await judge(a, found.id, { verdict: 'nothing', why: 'A joke' })).body).toMatchObject({ state: 'closed', folded: true, left: true });
    await settle(c, ...many);
    for (const [i, who] of many.entries()) expect(await answerOf(who, slips[i]!)).toBe(`${GONE} A joke`);
    expect(await fromTheBoard(c)).toEqual([]);
  });
  it('a post of a conference that has ended and a profile that was removed cannot be shown again', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], one = await post(c, await conference(a), 'Folded', word());
    await personAt(env, c.num).change(c.num, { name: c.name, location: '', about: word() });
    const first = (await caseOf(a, await reported(b, one))).id, second = (await caseOf(a, await reported(b, { kind: 'profile', person: c.num }))).id;
    await judge(a, first, { verdict: 'fold', why: 'Off the subject' }); await judge(a, second, { verdict: 'remove', why: 'Rude' });
    expect((await a.ask('DELETE /api/conferences/:id', { id: one.conference }, { sure: true })).body).toMatchObject({ done: true });
    for (const id of [first, second]) {
      expect(await opened(a, id)).toMatchObject({ left: true });
      expect(await judge(a, id, { verdict: 'restore', why: 'Read again' })).toMatchObject(OLD);
      expect((await judge(a, id, { verdict: 'nothing', why: 'Dealt with' })).status).toBe(200);
    }
    await settle(c);
    expect(await again(c)).toEqual([]);
  });
  it('nothing is shown again while its place is silent, and the item comes back once its place answers', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], one = await post(c, await conference(a), 'Folded', word());
    const slip = await reported(b, one), { id } = await caseOf(a, slip);
    await judge(a, id, { verdict: 'fold', why: 'Off the subject' });
    const silent = vi.spyOn(Conference.prototype, 'postFor').mockImplementation(() => { throw new Error('silent'); });
    expect((await a.ask('POST /api/ops/cases/:id', { id }, { verdict: 'nothing', why: 'It is fine' })).status).toBe(503);
    expect((await caseOf(a, slip)).decided).toMatchObject({ verdict: 'fold', why: 'Off the subject' });
    // A decision that shows nothing asks nothing before, and its answer comes although nobody can say what is there now.
    expect((await judge(a, id, { verdict: 'remove', why: 'Rude' })).body).toMatchObject({ removed: true });
    silent.mockRestore();
    expect((await judge(a, id, { verdict: 'nothing', why: 'It is fine' })).body).not.toHaveProperty('left');
    await settle(b, c);
    expect((await b.ask('GET /api/conferences/:id/posts/:n', { id: one.conference, n: String(one.n) })).body.state).toBe('live');
    expect([(await again(c)).length, await answerOf(b, slip)]).toEqual([1, 'We read this item and left it in place. It is fine']);
  });
  it('what another operator decided while its place answered is not undone', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], slip = await reported(b, await post(c, await conference(a), 'Folded', word())), { id } = await caseOf(a, slip);
    await judge(a, id, { verdict: 'fold', why: 'Off the subject' });
    const real = Conference.prototype.postFor;
    vi.spyOn(Conference.prototype, 'postFor').mockImplementationOnce(async function (this: Conference, ...given: Parameters<typeof real>) {
      await deskAt(env).decide('desk', a.num, id, { verdict: 'remove', why: 'Rude' });
      return real.apply(this, given);
    } as never);
    expect(await judge(a, id, { verdict: 'nothing', why: 'It is fine' })).toMatchObject({ status: 409, body: { error: 'CHANGED', why: 'newer' } });
    expect(await caseOf(a, slip)).toMatchObject({ removed: true, decided: { verdict: 'remove', why: 'Rude' } });
  });
  it('what nobody closed is never opened again', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], slip = await reported(b, await letter(c, b, 'Rude', word())), { id } = await caseOf(a, slip);
    expect(await judge(a, id, { verdict: 'restore', why: 'Read again' })).toMatchObject({ status: 400, body: { error: 'BAD_REQUEST', why: 'verdict' } });
    await settle(c);
    expect([(await caseOf(a, slip)).state, await answerOf(b, slip), await again(c), (await logOf(a)).filter((line) => line.on === slip.number)]).toEqual(['open', null, [], []]);
  });
});

describe('a decision of long ago', () => {
  it('has the names of today in its reason for the operator, and « a member » for whoever reported', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], slip = await reported(b, await letter(c, b, 'Rude', word())), { id } = await caseOf(a, slip);
    const why = `A quarrel between ${c.name} and ${b.name}.`, heard = 'We read this item and left it in place. A quarrel between a member and a member.';
    await judge(a, id, { verdict: 'nothing', why }); await ages(id);
    expect([(await caseOf(a, slip)).decided?.why, (await opened(a, id)).decided?.why]).toEqual([why, why]);
    expect([await answerOf(b, slip), JSON.stringify(await deskAt(env).copyFor('desk', b.num, null)).includes(heard)]).toEqual([heard, true]);
    const french = saidOf({ verdict: 'nothing', wanted: null, why: `Entre ${c.num} et ${b.num}.` } as CaseRow, 'fr');
    expect(french).toBe('Nous avons lu cet élément et nous l’avons laissé en place. Entre un membre et un membre.');
  });
  it('that is judged again says « one of your chat lines » to its author, with no room and no number', async () => {
    const [a, b, c] = [await operator(), await joined('Basil'), await joined('Cleo')], room = await plant(), { n } = (await talk(c, room, word())).body;
    const { id } = await caseOf(a, await reported(b, { kind: 'line', room, n }));
    await judge(a, id, { verdict: 'nothing', why: 'A joke' }); await ages(id);
    await judge(a, id, { verdict: 'fold', why: 'No joke' }); await settle(c);
    const said = (await fromTheBoard(c)).map(({ body }) => /has folded this item: (.*?) This is the reason given: No joke/.exec(body)?.[1]);
    expect(said).toEqual(['one of your chat lines']);
  });
  it('names an item that has lost its title in both languages', () => {
    const all = (['line', 'post', 'letter', 'file'] as const).flatMap((kind) => [false, true].map((removed) => [ownItem(kind, null, removed, 'fr'), ownItem(kind, null, removed, 'en')]));
    const [line, message] = [['une de vos lignes de clavardage', 'one of your chat lines'], ['un de vos messages', 'one of your messages']];
    expect(all).toEqual([line, line, message, message, message, message, ['un de vos fichiers', 'one of your files'],
      ['le message qui contient un de vos fichiers', 'the message that contains one of your files']]);
    expect(ownItem('line', 'Public Chat', false, 'en')).toBe('one of your chat lines in Public Chat');
  });
});
