// follows: proof, view, ceiling
// One room with a million lines of talk by 5,000 people, 499 of whom are there. A room keeps its last 200,000 lines, so this one holds five times what a room can.
import { afterEach, describe, it, vi } from 'vitest';
import { isRefusal } from '#hub-core/door/refusal';
import { roomAt } from '../../workers/bbs/src/ask';
import { Board, type Room } from '../../workers/bbs/src/index';
import { DAY, env } from '../kit';
import { dice, fill, jobOf, measured, nightly, rows, small, wordAt, wordy } from './kit';

const ID = 'r-load0room', LINES = 1_000_000, FIRST = 200_000, PEOPLE = 5_000, HERE = 499, MONTH = 30 * DAY, start = Date.now() - MONTH + 60_000, roll = dice(67);
const who = (i: number): string => `p_${String(i).padStart(16, '0')}`, name = (i: number): string => `${wordAt(200 + (i % 97))} ${wordAt(3_000 + i)}`;
const text = (): string => Array.from({ length: 4 + roll(14) }, () => wordy(roll, 20_000)).join(' '), TALKER = 7;
/** Each line has a number of its own by chance, so each block changes nearly every page of their index. Large blocks write those pages less often. */
const BLOCK = 20_000;
/** One line of the store. One in a hundred is by the same person, and one in ten says that somebody came or left. */
function lineAt(n: number): (string | number | null)[] {
  const i = n % 100 === 0 ? TALKER : roll(PEOPLE), kind = n % 20 === 3 ? 'came' : n % 20 === 13 ? 'left' : 'said';
  return [n, kind === 'said' ? crypto.randomUUID() : `${kind}:${n}`, who(i), name(i), kind === 'said' ? text() : '', start + Math.floor((n / LINES) * (MONTH - 120_000)), kind];
}

afterEach(() => { vi.restoreAllMocks(); });

describe('a room', () => {
  it('with a million lines', async () => {
    vi.spyOn(Board.prototype, 'room').mockReturnValue(true);
    const room = roomAt(env, ID) as unknown as DurableObjectStub<Room>, me = { id: who(1), name: name(1) };
    await room.open(ID, { id: null, name: 'Life and Logic BBS' }, { name: 'Quiet corner', about: 'For the evening.', hidden: false });
    const put = (sql: SqlStorage, from: number, to: number): void => {
      rows(sql, 'INTO lines (n, id, who, name, text, at, kind)', Array.from({ length: to - from }, (_, i) => lineAt(from + i + 1)));
    };
    // The copy of the night is measured with 200,000 lines, the most that a room keeps.
    await fill(room, FIRST, BLOCK, put);
    await measured('Room', room, async (bench) => { await nightly(bench, env.COPIES); await nightly(bench, env.COPIES, 100); });
    await fill(room, LINES - FIRST, BLOCK, (sql, from, to) => { put(sql, FIRST + from, FIRST + to); });
    await fill(room, HERE, HERE, (sql, from, to) => { rows(sql, 'INTO here (who, name, since)', Array.from({ length: to - from }, (_, i) => [who(i), name(i), start + i])); });

    const figures = await measured('Room', room, async ({ ask, object, state }) => {
      state.storage.kv.put('last', LINES);
      await ask('the room opens: its last 100 lines, and who is there', (o) => o.view(ID, me.id, {}));
      await ask('the 100 lines before the 500,000th', (o) => o.view(ID, me.id, { before: 500_000 }));
      await ask('what a page missed: 200 lines', (o) => o.view(ID, me.id, { after: LINES - 200 }));
      await ask('whether somebody may read it', (o) => o.may(ID, me.id));
      await ask('a line of talk', (o) => o.say(ID, me, { id: crypto.randomUUID(), text: 'The fog is back.' }));
      await ask('a line that somebody reports, with those around it', (o) => o.lineFor(ID, 500_001, me.id));
      await ask('the copy of an account: the lines of one person, first page', (o) => o.copyFor(ID, who(TALKER), null));
      await ask('somebody who said 10,000 lines leaves the board: the first page', (o) => o.forget(ID, who(TALKER)));
      await ask('all the others', () => { for (let pages = 1; ; pages++) { const said = object.forget(ID, who(TALKER)); if (isRefusal(said) || !said.more) return { said, pages }; } });
      state.storage.sql.exec('UPDATE lines SET at = at - ? WHERE n <= 1000', 2 * 60_000).toArray();
      await ask('the lines of 30 days ago leave: one turn of 500', (o) => jobOf(o, 'old')());
      await ask('the count of the night', (o) => jobOf(o, 'ceiling')());
    });
    // The people who are there are read each time.
    for (const one of ['the room opens: its last 100 lines, and who is there', 'the 100 lines before the 500,000th', 'a line of talk']) small(figures.find((f) => f.ask === one), 2_000);
  });
});
