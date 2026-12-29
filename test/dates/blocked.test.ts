// follows: proof, owner
// Somebody that I blocked writes nothing more on my calendar, on a date that I had accepted either. The end of that date still comes.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { member, type Member } from '../kit';
import { box, play, put, settle, titles } from './kit';

const FEB = ['2027-02-01T05:00:00Z', '2027-03-01T05:00:00Z'] as const;
let a: Member, b: Member;
beforeEach(async () => { play(); [a, b] = await Promise.all([member('Ada Lark'), member('Bo Finch')]); });
afterEach(() => { vi.restoreAllMocks(); });

it('a date that I accepted keeps its words after I blocked its author, and leaves when they cancel it', async () => {
  const change = async (title: string): Promise<void> => { expect((await put(a, 'tea-time', { invite: [b.num], title })).status).toBe(200); await settle(a, b); };
  await change('Tea and modems');
  expect((await b.ask('POST /api/dates/:id/answer', { id: `tea-time.${a.num}` }, { answer: 'yes' })).status).toBe(200);
  await settle(b, a);
  expect((await b.ask('POST /api/people/:id/block', { id: a.num })).status).toBe(200);
  await change('I know where you live');
  expect(await titles(b, ...FEB)).toEqual(['Tea and modems']);
  // An unblocked author is heard again.
  await b.ask('DELETE /api/people/:id/block', { id: a.num });
  await change('Coffee and modems');
  expect(await titles(b, ...FEB)).toEqual(['Coffee and modems']);
  await b.ask('POST /api/people/:id/block', { id: a.num });
  const letters = box.get(b.num)?.length;
  expect((await a.ask('DELETE /api/dates/:id', { id: 'tea-time' })).status).toBe(200);
  await settle(a, b);
  expect([await titles(b, ...FEB), box.get(b.num)?.length]).toEqual([[], letters]);
});
