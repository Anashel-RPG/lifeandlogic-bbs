// follows: proof, owner
// The files of a message open for whoever reads the whole of it, in each of its states, and for nobody else.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { conferenceAt } from '../../workers/bbs/src/ask';
import { env, member, type Member } from '../kit';
import { file, give, make, play, post } from './kit';

let a: Member, b: Member, c: Member, d: Member;
beforeEach(async () => { play(); [a, b, c, d] = await Promise.all([member('Ada Lark'), member('Bo Finch'), member('Cy Wren'), member('Di Swift')]); });
afterEach(() => { vi.restoreAllMocks(); });

it('opens a file with the text of its message, for the same people, whatever the state', async () => {
  const { id } = await make(a, 'Radio', { supervised: true }), at = conferenceAt(env, id), one = file('tide.txt'), by = { id: a.num, name: a.name };
  expect((await give(a, id, c.num, 'approver')).status).toBe(200);
  const sent = async (title: string) => (await post(id, b, title, { files: [one] })).n;
  /** The author, a reader, who approves, who decides, a visitor: 1 for each one who opens it. */
  const opens = async (n: number): Promise<{ text: string; file: string }> => {
    const people = [b.num, d.num, c.num, a.num, null], text = await Promise.all(people.map((who) => at.read(id, who, n)));
    const files = await Promise.all(people.map((who) => at.fileOf(id, who, n, one.id, false)));
    return { text: text.map((said) => (isRefusal(said) || !said.attached.length ? 0 : 1)).join(''), file: files.map((said) => (isRefusal(said) ? 0 : 1)).join('') };
  };
  const both = (who: string) => ({ text: who, file: who }), waits = await sent('It waits');
  expect(await opens(waits)).toEqual(both('10110'));
  const live = await sent('It is here');
  await at.decide(id, by, live, true, '');
  expect(await opens(live)).toEqual(both('11110'));
  const refused = await sent('It is refused');
  await at.decide(id, by, refused, false, 'Not here');
  expect(await opens(refused)).toEqual(both('10110'));
  await at.shut(id, live, 'fold', '');
  expect(await opens(live)).toEqual(both('10010'));
  await at.shut(id, live, 'open', '');
  await at.remove(id, by, live, 'Not today');
  expect(await opens(live)).toEqual(both('10010'));
  await at.shut(id, live, 'seal', '');
  expect(await opens(live)).toEqual(both('00000'));
}, 60_000);
