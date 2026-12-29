// follows: proof
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { personAt } from '../../workers/bbs/src/ask';
import { Person } from '../../workers/bbs/src/index';
import { DAY as D } from '../../workers/bbs/src/dates/clock';
import { DAY, env, member, ring, visitor, type Member } from '../kit';
import { at, box, date, inside, list, play, put, rows, settle, titles } from './kit';

const FEB = ['2027-02-01T05:00:00Z', '2027-03-01T05:00:00Z'] as const;
const letters = (m: Member) => box.get(m.num) ?? [];
let a: Member, b: Member, c: Member;
beforeEach(async () => { play(); [a, b, c] = await Promise.all([member('Ada Lark'), member('Bo Finch', { zone: 'Asia/Seoul', lang: 'fr' }), member('Cy Wren')]); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
/** A invites B to a date, and the invitation has arrived. */
async function invite(id = 'tea-time', more = {}): Promise<string> { expect((await put(a, id, { invite: [b.num], ...more })).status).toBe(200); await settle(a, b); return `${id}.${a.num}`; }
const answer = async (m: Member, id: string, say: 'yes' | 'no' | 'maybe') => { const r = await m.ask('POST /api/dates/:id/answer', { id }, { answer: say }); await settle(m, a); return r; };

describe('an invitation', () => {
  it('waits in the MailBox of the guest, on their clock and in their language, and in no calendar until yes', async () => {
    const id = await invite();
    expect(letters(b)).toHaveLength(1);
    expect(letters(b)[0]).toMatchObject({ from: { id: a.num, name: 'Ada Lark' }, subject: 'Invitation : Tea and modems', invitation: { kind: 'date', id }, to: [{ id: b.num }] });
    const body = letters(b)[0]!.body.replace(/\s/g, ' ');
    expect(body).toContain('jeudi 11 février 2027, 0 h 00');
    expect(body).toContain('À l’heure de la personne qui vous invite : mercredi 10 février 2027, 10 h 00');
    expect(body).not.toContain('Ada Lark');
    expect(await titles(b, ...FEB)).toEqual([]);
    expect((await b.ask('GET /api/dates/:id', { id })).body).toMatchObject({ answer: 'waiting', mine: false, zone: 'America/Toronto', guests: [{ who: { id: b.num }, answer: 'waiting' }] });
    const said = () => inside(b.num, (p) => (p as unknown as { answerTo(of: object): string | null }).answerTo({ kind: 'date', id }));
    expect(await said()).toBe(null);
    await answer(b, id, 'maybe');
    expect([await said(), await titles(b, ...FEB)]).toEqual(['maybe', []]);
    expect((await answer(b, id, 'yes')).body.answer).toBe('yes');
    const [mine] = await list(a, ...FEB), [theirs] = await list(b, ...FEB);
    expect([theirs?.starts, theirs?.ends]).toEqual([mine?.starts, mine?.ends]);
    expect(mine?.guests).toEqual([{ who: { id: b.num, name: 'Bo Finch' }, answer: 'yes' }]);
  });
  it('shows in the day, the week and the month of each one, at their own hour', async () => {
    await answer(b, await invite(), 'yes');
    // The 10th in Toronto is the 11th in Seoul.
    expect(await titles(a, '2027-02-10T05:00:00Z', '2027-02-11T05:00:00Z')).toHaveLength(1);
    expect(await titles(a, '2027-02-11T05:00:00Z', '2027-02-12T05:00:00Z')).toHaveLength(0);
    expect(await titles(b, '2027-02-10T15:00:00Z', '2027-02-11T15:00:00Z')).toHaveLength(1);
    expect(await titles(b, '2027-02-09T15:00:00Z', '2027-02-10T15:00:00Z')).toHaveLength(0);
    expect(await titles(b, '2027-02-07T15:00:00Z', '2027-02-14T15:00:00Z')).toHaveLength(1);
    expect(await titles(b, '2027-01-31T15:00:00Z', '2027-02-28T15:00:00Z')).toHaveLength(1);
  });
  it('a decline shows for the author, leaves the calendar of the guest empty, and other guests learn nothing', async () => {
    await put(a, 'tea-time', { invite: [b.num, c.num] });
    await settle(a, b, c);
    const id = `tea-time.${a.num}`;
    await answer(b, id, 'no');
    expect((await a.ask('GET /api/dates/:id', { id: 'tea-time' })).body.guests).toEqual([{ who: { id: b.num, name: 'Bo Finch' }, answer: 'no' }, { who: { id: c.num, name: 'Cy Wren' }, answer: 'waiting' }]);
    expect(await titles(b, ...FEB)).toEqual([]);
    expect(JSON.stringify((await c.ask('GET /api/dates/:id', { id })).body)).not.toContain('Bo Finch');
    await answer(b, id, 'yes');
    expect(await titles(b, ...FEB)).toEqual(['Tea and modems']);
  });
  it('the same date sent twice, and the same news heard twice, are one letter', async () => {
    const id = await invite();
    await put(a, 'tea-time', { invite: [b.num] });
    await settle(a, b);
    const row = { ...(await b.ask('GET /api/dates/:id', { id })).body, by: { id: a.num, name: 'Ada Lark' } };
    await personAt(env, b.num).invited(b.num, id, row);
    expect(letters(b)).toHaveLength(1);
    expect(await list(a, ...FEB)).toHaveLength(1);
  });
  it('when the letter is not kept, nothing is, and it comes again', async () => {
    const mail = vi.spyOn(Person.prototype, 'receive').mockReturnValueOnce({ refused: 'TRY_AGAIN' }), id = await inside(a.num, () => `tea-time.${a.num}`);
    await put(a, 'tea-time', { invite: [b.num] });
    await ring(personAt(env, a.num));
    expect(mail).toHaveBeenCalledTimes(1);
    expect((await b.ask('GET /api/dates/:id', { id })).status).toBe(404);
    expect(await rows(a.num, "SELECT target FROM owed WHERE kind = 'dates:tell'")).toEqual([{ target: `tea-time/${b.num}` }]);
  });
  it('two authors with the same id do not touch each other at the guest', async () => {
    await invite();
    await put(c, 'tea-time', { title: 'Another tea', invite: [b.num] });
    await settle(c, b);
    expect((await rows(b.num, 'SELECT title FROM dates ORDER BY title')).map((r) => r.title)).toEqual(['Another tea', 'Tea and modems']);
  });
});

describe('a change', () => {
  it('tells the guests and keeps their answer', async () => {
    const id = await invite();
    await answer(b, id, 'yes');
    await put(a, 'tea-time', { invite: [b.num], place: 'Room 9' });
    await settle(a, b);
    expect(letters(b).map((l) => l.subject)).toEqual(['Invitation : Tea and modems', 'Rendez-vous modifié : Tea and modems']);
    expect((await list(b, ...FEB))[0]).toMatchObject({ place: 'Room 9', answer: 'yes' });
    await put(a, 'tea-time', { invite: [b.num], place: 'Room 9', colour: 4 });
    await settle(a, b);
    expect(letters(b)).toHaveLength(2);
  });
  it('a cancelled date leaves the calendar of the guest, with a letter', async () => {
    const id = await invite();
    await answer(b, id, 'yes');
    expect((await a.ask('DELETE /api/dates/:id', { id: 'tea-time' })).status).toBe(200);
    await settle(a, b);
    expect(letters(b).at(-1)).toMatchObject({ subject: 'Rendez-vous annulé : Tea and modems' });
    expect(letters(b).at(-1)).not.toHaveProperty('invitation');
    expect([await titles(b, ...FEB), await titles(a, ...FEB)]).toEqual([[], []]);
    expect((await b.ask('POST /api/dates/:id/answer', { id }, { answer: 'yes' })).status).toBe(404);
  });
  it('a guest taken off the list hears it, and the others keep the date', async () => {
    const id = await invite();
    await put(a, 'tea-time', { invite: [c.num] });
    await settle(a, b, c);
    expect((await b.ask('GET /api/dates/:id', { id })).status).toBe(404);
    expect((await c.ask('GET /api/dates/:id', { id })).status).toBe(200);
    expect(letters(b)).toHaveLength(2);
    // An answer that was on its way from B changes nothing.
    await personAt(env, a.num).answered(a.num, 'tea-time', { id: b.num, name: 'Bo Finch' }, 'yes');
    expect((await a.ask('GET /api/dates/:id', { id: 'tea-time' })).body.guests).toHaveLength(1);
  });
});

describe('the clock', () => {
  it('a date across the change of the hour keeps its two moments and its length, and each guest reads their own', async () => {
    // Toronto, Saturday 23:30 to Sunday 04:30: five hours on the wall, four in truth.
    const night = { starts: at('2027-03-14T04:30:00Z'), ends: at('2027-03-14T08:30:00Z') }, id = await invite('night', night);
    await answer(b, id, 'yes');
    for (const m of [a, b]) expect((await list(m, '2027-03-14T05:00:00Z', '2027-03-15T04:00:00Z'))[0]).toMatchObject({ ...night, zone: 'America/Toronto' });
    const body = letters(b)[0]!.body.replace(/\s/g, ' ');
    expect(body).toContain('dimanche 14 mars 2027, 13 h 30');
    expect(body).toContain('samedi 13 mars 2027, 23 h 30 HNE à dimanche 14 mars 2027, 4 h 30 HAE');
  });
  it('counts the dates of today on the clock of the member, on the day of 23 hours too', async () => {
    const today = (m: Member) => inside(m.num, (p) => (p as unknown as { glance(): { today: number } }).glance().today);
    await put(a, 'late', { starts: at('2027-03-15T03:30:00Z'), ends: at('2027-03-15T03:45:00Z') }); // Sunday 23:30 in Toronto
    await put(a, 'next', { starts: at('2027-03-15T04:15:00Z'), ends: at('2027-03-15T04:30:00Z') }); // Monday 00:15
    await put(a, 'whole', { day: '2027-03-14', starts: at('2027-03-14T05:00:00Z'), ends: at('2027-03-15T04:00:00Z') });
    vi.useFakeTimers({ now: at('2027-03-14T16:00:00Z'), toFake: ['Date'] });
    expect(await today(a)).toBe(2);
    vi.setSystemTime(at('2027-03-15T16:00:00Z'));
    expect(await today(a)).toBe(1);
  });
  it('a whole day is counted in days, whatever the hours of the day', async () => {
    const { body } = await put(a, 'whole', { day: '2027-03-14', starts: at('2027-03-14T05:00:00Z'), ends: at('2027-03-15T04:00:00Z') });
    expect(body).toMatchObject({ day: '2027-03-14', starts: at('2027-03-14T00:00:00Z'), ends: at('2027-03-15T00:00:00Z') });
    // The reader in Honolulu asks for the 14th there, which begins at ten in the morning of universal time.
    expect(await titles(a, '2027-03-14T10:00:00Z', '2027-03-15T10:00:00Z')).toHaveLength(1);
  });
});

describe('who may', () => {
  it('a visitor, a stranger and a guest change nothing', async () => {
    const id = await invite();
    expect((await visitor.ask('GET /api/dates', {}, { from: 0, to: 1 })).status).toBe(401);
    for (const wrong of ['tea-time', id, `tea-time.${c.num}`, 'nothing-here']) expect([wrong, (await c.ask('GET /api/dates/:id', { id: wrong })).body]).toEqual([wrong, { error: 'NOT_FOUND' }]);
    expect((await c.ask('PUT /api/dates/:id', { id }, date())).status).toBe(404);
    expect((await c.ask('DELETE /api/dates/:id', { id })).status).toBe(404);
    expect((await b.ask('PUT /api/dates/:id', { id }, date({ title: 'Mine now' }))).body).toEqual({ error: 'CLOSED', why: 'who' });
    expect((await b.ask('DELETE /api/dates/:id', { id })).body).toEqual({ error: 'CLOSED', why: 'who' });
    expect((await a.ask('POST /api/dates/:id/answer', { id: 'tea-time' }, { answer: 'no' })).body).toEqual({ error: 'CLOSED', why: 'who' });
    expect((await a.ask('GET /api/dates/:id', { id: 'tea-time' })).body.title).toBe('Tea and modems');
  });
  it('says which field is wrong, and keeps text that looks like code as text', async () => {
    const wrong = async (more: object) => (await put(a, 'wrong', more)).body.why;
    expect([await wrong({ title: ' ' }), await wrong({ zone: 'Mars/Base' }), await wrong({ ends: 1 }), await wrong({ ends: at('2027-02-10T15:00:00Z') + 101 * D }), await wrong({ colour: 9 }), await wrong({ invite: [`p_${'z'.repeat(32)}`] })])
      .toEqual(['title', 'zone', 'ends', 'ends', 'colour', 'who']);
    expect((await a.ask('GET /api/dates', {}, { from: 0, to: 401 * D })).body.why).toBe('to');
    expect((await put(a, 'code', { title: '<script>alert(1)</script>', note: '{by} {when}' })).body).toMatchObject({ title: '<script>alert(1)</script>', note: '{by} {when}' });
  });
  it('a blocked author reaches nobody, and hears nothing of it', async () => {
    vi.spyOn(Person.prototype as unknown as { blocks(who: string): boolean }, 'blocks').mockImplementation(function (this: unknown, who) { return who === a.num && (this as { num: string }).num === b.num; });
    await invite();
    expect([letters(b), await rows(b.num, 'SELECT id FROM dates')]).toEqual([[], []]);
    expect((await a.ask('GET /api/dates/:id', { id: 'tea-time' })).body.guests).toEqual([{ who: { id: b.num, name: 'Bo Finch' }, answer: 'waiting' }]);
    expect(await rows(a.num, 'SELECT kind FROM owed')).toEqual([]);
    expect(await rows(b.num, "SELECT id FROM traces WHERE place = 'person'")).toEqual([{ id: a.num }]);
  });
  it('a new member invites ten new people, then the next one hears later, by itself', async () => {
    const n = await member('Nia Reed', { joined: Date.now() - 2 * DAY }), many = await Promise.all(Array.from({ length: 11 }, (_, i) => member(`Guest ${i}`)));
    await put(n, 'party', { invite: many.map((m) => m.num) });
    await settle(n);
    expect(many.filter((m) => letters(m).length)).toHaveLength(10);
    const [late] = await rows(n.num, 'SELECT who, leaves FROM guests WHERE leaves IS NOT NULL');
    expect(late?.leaves).toBeGreaterThan(Date.now() + 8000_000);
    vi.useFakeTimers({ now: Number(late?.leaves) + 1000, toFake: ['Date'] });
    await settle(n);
    expect(many.filter((m) => letters(m).length)).toHaveLength(11);
  });
});

describe('a long list, the copy and the end of an account', () => {
  it('gives 500 rows a page, each one once, in order', async () => {
    await inside(a.num, (_, state) => void state.storage.sql.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1100)
      INSERT INTO dates SELECT 'many-' || i, ?, '', 'yes', 'T' || i, '', '', ? + (i % 7) * 1000, ? + 9000, NULL, 'UTC', 0 FROM n`, a.num, date().starts, date().starts));
    const seen: string[] = [];
    let next: string | null = null, pages = 0;
    do {
      const { body }: { body: { rows: readonly { id: string }[]; next: string | null } } = await a.ask('GET /api/dates', {}, { from: at(FEB[0]), to: at(FEB[1]), ...(next ? { next } : {}) });
      seen.push(...body.rows.map((r) => r.id)); next = body.next; pages++;
    } while (next && pages < 9);
    expect([pages, seen.length, new Set(seen).size]).toEqual([3, 1100, 1100]);
  });
  it('one calendar has its ceiling, and says that it is full', async () => {
    await inside(a.num, (_, state) => void state.storage.sql.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 5000)
      INSERT INTO dates SELECT 'many-' || i, ?, '', 'yes', 'T', '', '', 1, 2, NULL, 'UTC', 0 FROM n`, a.num));
    expect((await put(a, 'one-more')).body).toEqual({ error: 'CLOSED', why: 'full' });
    expect((await put(a, 'many-7')).status).toBe(200);
  });
  it('the copy of the account holds each date, and gives the guest nobody else', async () => {
    await put(a, 'tea-time', { invite: [b.num, c.num] });
    await settle(a, b, c);
    const copy = (m: Member) => inside(m.num, (p) => (p as unknown as { parts(): { dates(next: null): Promise<{ rows: { kind: string; value: unknown }[]; next: null }> } }).parts().dates(null));
    expect((await copy(a)).rows).toMatchObject([{ kind: 'date', value: { title: 'Tea and modems', guests: [{ answer: 'waiting' }, { answer: 'waiting' }] } }]);
    expect(JSON.stringify(await copy(b))).not.toContain(c.num);
  });
  it('when somebody leaves, nothing of them stays in the calendars of the others', async () => {
    const id = await invite();
    await answer(b, id, 'yes');
    for (const [one, other] of [[a, b], [b, a]] as const) expect(await rows(one.num, "SELECT id FROM traces WHERE place = 'person'")).toEqual([{ id: other.num }]);
    const drop = (at: Member, who: Member) => runInDurableObject(personAt(env, at.num), (p) => (p as unknown as { drops(who: string): unknown }).drops(who.num));
    const kept = async (m: Member) => JSON.stringify([await rows(m.num, 'SELECT * FROM dates'), await rows(m.num, 'SELECT * FROM guests'), await rows(m.num, 'SELECT * FROM owed')]);
    await put(a, 'tea-time', { invite: [b.num], place: 'Elsewhere' }); // still owed to B
    expect((await drop(a, b) as { gone: number }).gone).toBeGreaterThan(0); // the layers below count theirs too
    expect(await drop(a, b)).toMatchObject({ gone: 0, more: false });
    expect(await kept(a)).not.toContain(b.num);
    expect((await drop(b, a) as { gone: number }).gone).toBeGreaterThan(0);
    expect(await kept(b)).not.toContain(a.num);
  });
});
