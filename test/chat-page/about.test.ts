// follows: proof, view
// A room says what people talk about in it. The list of rooms has one line for that sentence, and the window of the room has the whole of it.
import { moment } from '../kit/screen';
import { front, opened, windowNow } from '../kit/open';
import { beforeAll, expect, it } from 'vitest';
import type { RoomView } from '../../workers/bbs/src/shapes/chat';
import { open } from '../../workers/bbs/app/shell';

const about = 'The old lamps, the new ones, and everything that a person has to know before they climb the hundred and ninety-nine steps of the tower on a night of wind.';
const room = (id: string, words: string): RoomView => ({ id, name: `Room ${id}`, about: words, hidden: false, here: [], mine: false, lines: [], more: false, last: 0 });
beforeAll(async () => { await opened({ doors: { 'GET /api/rooms/r-1': () => room('r-1', about), 'GET /api/rooms/r-2': () => room('r-2', '') } }); });
const notes = (): (string | null)[] => [...windowNow().querySelectorAll('.form > .note')].map((one) => one.textContent);

it('the window of a room has its whole sentence, over the talk', async () => {
  open('room', { id: 'r-1' }); await moment(20);
  expect([front(), notes()]).toEqual(['room', [about]]);
  expect(windowNow().querySelector('.note + .chatlog') !== null).toBe(true);
});
it('a room without a sentence has no empty line', async () => {
  open('room', { id: 'r-2' }); await moment(20);
  expect([front(), notes(), windowNow().querySelectorAll('.chatlog').length]).toEqual(['room', [], 1]);
});
