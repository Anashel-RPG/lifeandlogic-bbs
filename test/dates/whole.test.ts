// follows: proof
import { describe, expect, it } from 'vitest';
import { member } from '../kit';
import { date, list, put, settle } from './kit';

// Nothing is played here: the mail, the profiles and the conferences are the real ones.
const FEB = ['2027-02-01T05:00:00Z', '2027-03-01T05:00:00Z'] as const;
describe('with the real neighbours', () => {
  it('B finds the invitation in MailBox, says yes, and both calendars show it', async () => {
    const [a, b] = await Promise.all([member('Ada Whole'), member('Bo Whole', { zone: 'Asia/Seoul' })]);
    expect((await put(a, 'tea-time', { invite: [b.num] })).status).toBe(200);
    await settle(a, b);
    const row = (await b.ask('GET /api/mail', {}, {})).body.rows.find((r) => r.subject === 'Invitation: Tea and modems');
    expect(row).toMatchObject({ way: 'in', unread: true });
    const letter = async () => (await b.ask('GET /api/mail/:id', { id: row!.id })).body, { invitation } = await letter();
    expect(invitation).toEqual({ kind: 'date', id: `tea-time.${a.num}`, answered: null });
    expect((await b.ask('POST /api/dates/:id/answer', { id: invitation!.id }, { answer: 'yes' })).status).toBe(200);
    await settle(b, a);
    expect((await letter()).invitation?.answered).toBe('yes');
    expect((await list(a, ...FEB))[0]?.guests).toMatchObject([{ who: { name: 'Bo Whole' }, answer: 'yes' }]);
    expect((await list(b, ...FEB))[0]).toMatchObject({ starts: date().starts, zone: 'America/Toronto' });
    expect(await a.ask('GET /api/mail', {}, {}).then((r) => r.body.rows.filter((one) => one.subject.startsWith('Invitation')))).toEqual([]);
  });
  it('the one who makes a conference writes in its calendar, and a stranger finds nothing', async () => {
    const [a, c] = await Promise.all([member('Ada Maker'), member('Cy Stranger')]);
    const made = await a.ask('POST /api/conferences', {}, { name: 'Closed garden', about: 'Plants.', parent: null, hidden: true, supervised: false });
    expect(made.status).toBe(200);
    expect((await put(a, 'meet', { conference: made.body.id })).body).toMatchObject({ id: `meet.${made.body.id}`, by: { name: 'Ada Maker' } });
    await settle(a);
    expect((await c.ask('GET /api/dates/:id', { id: `meet.${made.body.id}` })).body).toEqual({ error: 'NOT_FOUND' });
    expect((await put(c, 'mine', { conference: made.body.id })).status).toBe(404);
  });
});
